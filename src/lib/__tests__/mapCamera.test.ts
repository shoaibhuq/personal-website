import { MAP_HEIGHT, MAP_WIDTH } from "../../data/travelLocations";
import { clampCamera, cluster, fitCamera, interpolateZoom, makeArc, MAX_ZOOM, minZoom, pointOnArc, viewSize } from "../mapCamera";

test("the camera never zooms out past the map or leaves it", () => {
  expect(clampCamera({ x: -500, y: 9000, k: 0.1 }, 2)).toEqual({ x: 600, y: 300, k: 1 });
  const close = clampCamera({ x: 0, y: 0, k: 100 }, 2);
  expect(close.k).toBe(MAX_ZOOM);
  const { width, height } = viewSize(close, 2);
  expect(close.x - width / 2).toBeCloseTo(0);
  expect(close.y - height / 2).toBeCloseTo(0);
  // A tall phone view must still fill its height with map.
  expect(minZoom(0.5)).toBe(4);
});

test("fitting frames every point inside the clear area", () => {
  const points = [{ x: 300, y: 200 }, { x: 420, y: 260 }];
  const insets: [number, number, number, number] = [0.1, 0.1, 0.25, 0.05];
  const camera = fitCamera(points, 2, insets);
  const { width, height } = viewSize(camera, 2);
  for (const point of points) {
    const fx = (point.x - (camera.x - width / 2)) / width;
    const fy = (point.y - (camera.y - height / 2)) / height;
    expect(fx).toBeGreaterThanOrEqual(insets[3] - 1e-9);
    expect(fx).toBeLessThanOrEqual(1 - insets[1] + 1e-9);
    expect(fy).toBeGreaterThanOrEqual(insets[0] - 1e-9);
    expect(fy).toBeLessThanOrEqual(1 - insets[2] + 1e-9);
  }
  expect(fitCamera([{ x: 10, y: 10 }], 2, insets, 6).k).toBe(6);
});

test("zoom paths start and end on their views", () => {
  const from: [number, number, number] = [100, 100, MAP_WIDTH];
  const to: [number, number, number] = [900, 400, 60];
  const path = interpolateZoom(from, to);
  expect(path.duration).toBeGreaterThan(0);
  path.at(0).forEach((value, i) => expect(value).toBeCloseTo(from[i]));
  path.at(1).forEach((value, i) => expect(value).toBeCloseTo(to[i]));
  // A long hop pulls back wider than either end.
  expect(interpolateZoom([0, 300, 100], [1200, 300, 100]).at(0.5)[2]).toBeGreaterThan(100);
  // Zooming in place.
  interpolateZoom([600, 300, 1200], [600, 300, 120]).at(1).forEach((value, i) => expect(value).toBeCloseTo([600, 300, 120][i]));
});

test("flight arcs bow north and pass through both ends", () => {
  const arc = makeArc({ x: 100, y: 300 }, { x: 500, y: 300 });
  expect(arc.control.y).toBeLessThan(300);
  expect(pointOnArc(arc, 0)).toMatchObject({ x: 100, y: 300 });
  expect(pointOnArc(arc, 1)).toMatchObject({ x: 500, y: 300 });
  expect(makeArc({ x: 500, y: 300 }, { x: 100, y: 300 }).control.y).toBeLessThan(300);
  expect(Math.abs(pointOnArc(arc, 0.5).angle)).toBeLessThan(1);
});

test("nearby pins cluster, apart from the one left out", () => {
  const points = [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 100, y: 0 }, { x: 4, y: 3 }];
  expect(cluster(points, 10).map(group => group.members)).toEqual([[0, 1, 3], [2]]);
  expect(cluster(points, 10, 1).map(group => group.members)).toEqual([[0, 3], [2]]);
  expect(cluster(points, 10)[0]).toMatchObject({ x: 3, y: 1 });
  expect(MAP_HEIGHT).toBe(600);
});
