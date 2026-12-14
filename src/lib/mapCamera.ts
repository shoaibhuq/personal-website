import { MAP_HEIGHT, MAP_WIDTH, type Point } from "../data/travelLocations";

/** Centre of the view in map units and zoom factor (1 = whole map width). */
export type Camera = { x: number; y: number; k: number };
/** Fractions of the view kept clear of overlays: top, right, bottom, left. */
export type Insets = [number, number, number, number];

export const MAX_ZOOM = 20;

export function minZoom(aspect: number) {
  return Math.max(1, MAP_WIDTH / aspect / MAP_HEIGHT);
}

export function viewSize(camera: Camera, aspect: number) {
  const width = MAP_WIDTH / camera.k;
  return { width, height: width / aspect };
}

/** Keeps the zoom in range and the view over the map. */
export function clampCamera(camera: Camera, aspect: number): Camera {
  const k = Math.min(MAX_ZOOM, Math.max(minZoom(aspect), camera.k));
  const { width, height } = viewSize({ ...camera, k }, aspect);
  const limit = (value: number, size: number, extent: number) =>
    size >= extent ? extent / 2 : Math.min(extent - size / 2, Math.max(size / 2, value));
  return { k, x: limit(camera.x, width, MAP_WIDTH), y: limit(camera.y, height, MAP_HEIGHT) };
}

/** The camera that frames every point inside the area the insets leave clear. */
export function fitCamera(points: Point[], aspect: number, insets: Insets, maxZoom = MAX_ZOOM): Camera {
  const [top, right, bottom, left] = insets;
  const xs = points.map(point => point.x);
  const ys = points.map(point => point.y);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min(
    maxZoom,
    (MAP_WIDTH * (1 - left - right)) / Math.max(maxX - minX, 1e-6),
    (MAP_WIDTH / aspect) * (1 - top - bottom) / Math.max(maxY - minY, 1e-6),
  );
  const { width, height } = viewSize({ x: 0, y: 0, k }, aspect);
  return clampCamera({
    k,
    x: (minX + maxX) / 2 - (width * (left - right)) / 2,
    y: (minY + maxY) / 2 - (height * (top - bottom)) / 2,
  }, aspect);
}

/**
 * Smooth pan-and-zoom between two views (van Wijk and Nuij, as in
 * d3-interpolate's interpolateZoom): long hops pull back to show where you
 * are going before zooming in again. Views are [centre x, centre y, width].
 */
export function interpolateZoom(from: [number, number, number], to: [number, number, number]) {
  const rho = Math.SQRT2;
  const [x0, y0, w0] = from;
  const [x1, y1, w1] = to;
  const dx = x1 - x0, dy = y1 - y0, d2 = dx * dx + dy * dy;
  if (d2 < 1e-12) {
    const s = Math.log(w1 / w0) / rho;
    return { duration: Math.abs(s) * 1000, at: (t: number) => [x0 + t * dx, y0 + t * dy, w0 * Math.exp(rho * t * s)] };
  }
  const d1 = Math.sqrt(d2);
  const b0 = (w1 * w1 - w0 * w0 + 4 * d2) / (2 * w0 * 2 * d1);
  const b1 = (w1 * w1 - w0 * w0 - 4 * d2) / (2 * w1 * 2 * d1);
  const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0);
  const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
  const s = (r1 - r0) / rho;
  return {
    duration: s * 1000,
    at: (t: number) => {
      const u = (w0 / (2 * d1)) * (Math.cosh(r0) * Math.tanh(rho * t * s + r0) - Math.sinh(r0));
      return [x0 + u * dx, y0 + u * dy, (w0 * Math.cosh(r0)) / Math.cosh(rho * t * s + r0)];
    },
  };
}

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** A flight between two points, bowed toward the pole like a great circle. */
export type Arc = { from: Point; to: Point; control: Point; length: number };

export function makeArc(from: Point, to: Point): Arc {
  const dx = to.x - from.x, dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  let nx = -dy / (length || 1), ny = dx / (length || 1);
  if (ny > 0) [nx, ny] = [-nx, -ny];
  const lift = Math.min(length * 0.28, 140);
  return {
    from, to, length,
    control: { x: (from.x + to.x) / 2 + nx * lift, y: (from.y + to.y) / 2 + ny * lift },
  };
}

export function arcPath({ from, to, control }: Arc) {
  return `M${from.x},${from.y}Q${control.x},${control.y} ${to.x},${to.y}`;
}

/** Position and heading in degrees at t along the arc. */
export function pointOnArc({ from, to, control }: Arc, t: number) {
  const u = 1 - t;
  const x = u * u * from.x + 2 * u * t * control.x + t * t * to.x;
  const y = u * u * from.y + 2 * u * t * control.y + t * t * to.y;
  const tx = 2 * u * (control.x - from.x) + 2 * t * (to.x - control.x);
  const ty = 2 * u * (control.y - from.y) + 2 * t * (to.y - control.y);
  return { x, y, angle: (Math.atan2(ty, tx) * 180) / Math.PI };
}

/** Groups points closer than `radius` map units; each group lists indexes. */
export function cluster(points: Point[], radius: number, skip?: number) {
  const groups: { members: number[]; x: number; y: number }[] = [];
  const taken = new Set(skip === undefined ? [] : [skip]);
  points.forEach((seed, i) => {
    if (taken.has(i)) return;
    const members = points.flatMap((point, j) =>
      !taken.has(j) && Math.hypot(point.x - seed.x, point.y - seed.y) <= radius ? [j] : []);
    members.forEach(j => taken.add(j));
    groups.push({
      members,
      x: members.reduce((sum, j) => sum + points[j].x, 0) / members.length,
      y: members.reduce((sum, j) => sum + points[j].y, 0) / members.length,
    });
  });
  return groups;
}
