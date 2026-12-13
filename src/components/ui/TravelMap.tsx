import { memo, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronLeft, ChevronRight, Earth, Minus, Pause, Play, Plus } from "lucide-react";
import {
  countries, distanceKm, home, MAP_HEIGHT, MAP_WIDTH, places, project, type Point,
} from "../../data/travelLocations";
import {
  arcPath, clampCamera, cluster, easeInOut, fitCamera, interpolateZoom, makeArc, MAX_ZOOM,
  pointOnArc, viewSize, type Arc, type Camera, type Insets,
} from "../../lib/mapCamera";

type Shapes = { land: string; borders: string; visited: Record<string, string> };
type Flight = { arc: Arc; t: number };

const points = places.map(project);
const homePoint = project(home);
const everywhere = [...points, homePoint];
const fromHome = places.map(place => distanceKm(home, place));
const farthest = fromHome.indexOf(Math.max(...fromHome));
const km = (value: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
/** Distance from each place to its nearest neighbour, in map units. */
const spacing = points.map((point, i) => Math.min(
  ...points.filter((_, j) => j !== i).map(other => Math.hypot(point.x - other.x, point.y - other.y)),
));
const graticule = [
  ...Array.from({ length: 24 }, (_, n) => ((n * 15 - 76 + 720) % 360) * 5)
    .filter(x => x <= MAP_WIDTH).map(x => `M${x},-600V1200`),
  ...Array.from({ length: 11 }, (_, n) => (85 - (75 - n * 15)) * 5).map(y => `M-1200,${y}H2400`),
].join("");
const PLANE = "M9 0 3-1.6-1-8.5h-2.4l1.9 6.9-5.3.4L-7-4.4h-1.6l1.3 4.4-1.3 4.4H-7l2.2-2.8 5.3.4-1.9 6.9H-1L3 1.6Z";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const insetsFor = (compact: boolean): Insets => compact ? [0.07, 0.14, 0.06, 0.03] : [0.07, 0.08, 0.25, 0.04];
const overviewFor = (aspect: number, compact: boolean) => fitCamera(everywhere, aspect, insetsFor(compact));

/** The country shapes never change while you pan, so React can skip them. */
const Land = memo(function Land({ shapes, active, onHover }: {
  shapes: Shapes | null;
  active: string | null;
  onHover: (country: string | null) => void;
}) {
  if (!shapes) return null;
  return (
    <g className="land-layer">
      <path className="land" d={shapes.land} />
      <path className="borders" d={shapes.borders} />
      {Object.entries(shapes.visited).map(([country, d]) => (
        <path key={country} className="visited" d={d} data-active={country === active}
          onPointerEnter={() => onHover(country)} onPointerLeave={() => onHover(null)} />
      ))}
    </g>
  );
});

export default function TravelMap() {
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1200, height: 600 });
  const [manualCamera, setManualCamera] = useState<Camera | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const [origin, setOrigin] = useState<number | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [legs, setLegs] = useState<Arc[]>([]);
  const [playing, setPlaying] = useState(() => !reducedMotion());
  const [onscreen, setOnscreen] = useState(false);
  const [pageHidden, setPageHidden] = useState(() => document.hidden);
  const [shapes, setShapes] = useState<Shapes | null>(null);
  const [hoverPin, setHoverPin] = useState<number | null>(null);
  const [hoverCountry, setHoverCountry] = useState<string | null>(null);
  const [focusCountry, setFocusCountry] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [hint, setHint] = useState(false);

  const aspect = size.width / size.height;
  const compact = size.width < 640;
  const overview = overviewFor(aspect, compact);
  const camera = manualCamera ? clampCamera(manualCamera, aspect) : overview;
  const { width: viewWidth, height: viewHeight } = viewSize(camera, aspect);
  const left = camera.x - viewWidth / 2;
  const top = camera.y - viewHeight / 2;
  const unit = viewWidth / size.width; // map units per screen pixel
  const flying = flight !== null;

  // Everything the event handlers and animation frames need, kept current
  // after each render so callbacks registered once still see fresh values.
  const latest = useRef({ camera, aspect, compact, size, index });
  const live = useRef<Camera | null>(null);
  const frame = useRef(0);
  const flightArc = useRef<Arc | null>(null);
  useLayoutEffect(() => {
    latest.current = { camera: live.current ?? camera, aspect, compact, size, index };
  });

  function setCamera(next: Camera | null) {
    const value = next && clampCamera(next, latest.current.aspect);
    live.current = value;
    if (value) latest.current.camera = value;
    setManualCamera(value);
  }

  function landFlight() {
    const arc = flightArc.current;
    if (!arc) return;
    flightArc.current = null;
    setFlight(null);
    setLegs(previous => [...previous.slice(-2), arc]);
  }

  function stopMotion() {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    landFlight();
  }

  /** Glides the camera to a view; with an arc, flies the plane along it. */
  function fly(target: Camera | null, arc?: Arc) {
    stopMotion();
    const { aspect, compact } = latest.current;
    const from = latest.current.camera;
    const to = clampCamera(target ?? overviewFor(aspect, compact), aspect);
    const path = interpolateZoom([from.x, from.y, MAP_WIDTH / from.k], [to.x, to.y, MAP_WIDTH / to.k]);
    const duration = Math.min(2600, Math.max(arc ? 1000 : 450, path.duration * 0.9));
    const step = (t: number) => {
      const [x, y, width] = t >= 1 ? [to.x, to.y, MAP_WIDTH / to.k] : path.at(t);
      setCamera({ x, y, k: MAP_WIDTH / width });
      if (arc) setFlight({ arc, t });
    };
    const done = () => {
      frame.current = 0;
      landFlight();
      if (!target) setCamera(null);
    };
    if (arc) flightArc.current = arc;
    if (reducedMotion()) {
      step(1);
      done();
      return;
    }
    let start = -1;
    const tick = (now: number) => {
      if (start < 0) start = now;
      const t = Math.min(1, (now - start) / duration);
      step(easeInOut(t));
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else done();
    };
    frame.current = requestAnimationFrame(tick);
  }

  function cameraFor(i: number) {
    const { aspect, compact, size } = latest.current;
    const zoom = Math.min(MAX_ZOOM, Math.max(3, 34 / (spacing[i] * (size.width / MAP_WIDTH))));
    return fitCamera([points[i]], aspect, insetsFor(compact), zoom);
  }

  function travelTo(i: number, target = cameraFor(i)) {
    const previous = latest.current.index;
    const from = previous === null ? homePoint : points[previous];
    latest.current.index = i;
    setIndex(i);
    setOrigin(previous);
    fly(target, previous === i ? undefined : makeArc(from, points[i]));
  }

  /** Any direct manipulation hands control to the visitor. */
  function takeControl() {
    stopMotion();
    setPlaying(false);
    setFocusCountry(null);
  }

  function choose(i: number) {
    takeControl();
    travelTo(i);
  }

  function showCountry(country: string) {
    takeControl();
    setFocusCountry(country);
    const members = places.flatMap((place, i) => place[1] === country ? [i] : []);
    const { aspect, compact, index } = latest.current;
    const target = fitCamera(members.map(i => points[i]), aspect, insetsFor(compact), 9);
    travelTo(index !== null && members.includes(index) ? index : members[0], target);
  }

  function openCluster(members: number[]) {
    if (latest.current.camera.k >= MAX_ZOOM * 0.95) return choose(members[0]);
    takeControl();
    const { aspect, compact } = latest.current;
    fly(fitCamera(members.map(i => points[i]), aspect, insetsFor(compact)));
  }

  /** Zooms by `factor`, keeping the map point under (x, y) pixels still. */
  function zoomAt(x: number, y: number, factor: number, animate = false) {
    const { camera, aspect, size } = latest.current;
    const before = viewSize(camera, aspect);
    const mapX = camera.x - before.width / 2 + (x / size.width) * before.width;
    const mapY = camera.y - before.height / 2 + (y / size.height) * before.height;
    const k = Math.min(MAX_ZOOM, camera.k * factor);
    const after = viewSize({ ...camera, k }, aspect);
    const next = {
      k,
      x: mapX - (x / size.width) * after.width + after.width / 2,
      y: mapY - (y / size.height) * after.height + after.height / 2,
    };
    if (animate) fly(next);
    else setCamera(next);
  }

  function panBy(dx: number, dy: number, animate = false) {
    const { camera, aspect, size } = latest.current;
    const scale = viewSize(camera, aspect).width / size.width;
    const next = { ...camera, x: camera.x - dx * scale, y: camera.y - dy * scale };
    if (animate) fly(next);
    else setCamera(next);
  }

  function zoomButton(factor: number) {
    takeControl();
    const { size } = latest.current;
    zoomAt(size.width / 2, size.height / 2, factor, true);
  }

  function showEverything() {
    takeControl();
    fly(null);
  }

  // Handlers registered once (wheel, timers) call through this ref.
  const actions = useRef({ travelTo, zoomAt, takeControl, stopMotion });
  useLayoutEffect(() => {
    actions.current = { travelTo, zoomAt, takeControl, stopMotion };
  });

  useEffect(() => {
    const element = stage.current!;
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ width, height });
    });
    const visibility = new IntersectionObserver(([entry]) => setOnscreen(entry.isIntersecting));
    let cancelled = false;
    const loader = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      loader.disconnect();
      import("../../data/worldMap.json").then(module => { if (!cancelled) setShapes(module.default); });
    }, { rootMargin: "800px 0px" });
    resize.observe(element);
    visibility.observe(element);
    loader.observe(element);

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motionChanged = () => { if (motion.matches) setPlaying(false); };
    const pageChanged = () => setPageHidden(document.hidden);
    motion.addEventListener("change", motionChanged);
    document.addEventListener("visibilitychange", pageChanged);

    let hintTimer = 0;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        setHint(true);
        window.clearTimeout(hintTimer);
        hintTimer = window.setTimeout(() => setHint(false), 1500);
        return;
      }
      event.preventDefault();
      setHint(false);
      actions.current.takeControl();
      const box = element.getBoundingClientRect();
      const delta = event.deltaY * (event.deltaMode === 1 ? 33 : 1);
      actions.current.zoomAt(event.clientX - box.left, event.clientY - box.top, Math.exp(-delta * 0.0022));
    };
    element.addEventListener("wheel", wheel, { passive: false });

    return () => {
      cancelled = true;
      resize.disconnect();
      visibility.disconnect();
      loader.disconnect();
      motion.removeEventListener("change", motionChanged);
      document.removeEventListener("visibilitychange", pageChanged);
      element.removeEventListener("wheel", wheel);
      window.clearTimeout(hintTimer);
      cancelAnimationFrame(frame.current);
    };
  }, []);

  // The tour: fly to the next stop after a pause at each one.
  const touring = playing && onscreen && !pageHidden && !flying;
  useEffect(() => {
    if (!touring) return;
    const timer = window.setTimeout(
      () => actions.current.travelTo(index === null ? 0 : (index + 1) % places.length),
      index === null ? 800 : 2600,
    );
    return () => window.clearTimeout(timer);
  }, [touring, index]);

  // Dragging with one pointer pans; two pointers pinch to zoom.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef({ x: 0, y: 0, moved: false });

  function pointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || (event.target as Element).closest("button, select, a")) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1) drag.current = { x: event.clientX, y: event.clientY, moved: false };
  }

  function pointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const current = { x: event.clientX, y: event.clientY };
    if (!drag.current.moved) {
      if (pointers.current.size === 1 && Math.hypot(current.x - drag.current.x, current.y - drag.current.y) < 5) return;
      drag.current.moved = true;
      stage.current!.setPointerCapture(event.pointerId);
      setDragging(true);
      takeControl();
    }
    pointers.current.set(event.pointerId, current);
    if (pointers.current.size === 1) {
      panBy(current.x - previous.x, current.y - previous.y);
    } else if (pointers.current.size === 2) {
      const other = [...pointers.current.entries()].find(([id]) => id !== event.pointerId)![1];
      const box = stage.current!.getBoundingClientRect();
      const spread = Math.hypot(previous.x - other.x, previous.y - other.y);
      panBy((current.x - previous.x) / 2, (current.y - previous.y) / 2);
      if (spread > 0) {
        zoomAt((current.x + other.x) / 2 - box.left, (current.y + other.y) / 2 - box.top,
          Math.hypot(current.x - other.x, current.y - other.y) / spread);
      }
    }
  }

  function pointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) setDragging(false);
  }

  function keyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    const step = size.width * 0.2;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => panBy(step, 0, true),
      ArrowRight: () => panBy(-step, 0, true),
      ArrowUp: () => panBy(0, step, true),
      ArrowDown: () => panBy(0, -step, true),
      "+": () => zoomAt(size.width / 2, size.height / 2, 1.6, true),
      "=": () => zoomAt(size.width / 2, size.height / 2, 1.6, true),
      "-": () => zoomAt(size.width / 2, size.height / 2, 1 / 1.6, true),
      "0": () => fly(null),
    };
    const action = keys[event.key];
    if (!action) return;
    event.preventDefault();
    takeControl();
    action();
  }

  const screen = (point: Point) => ({
    left: `${((point.x - left) / viewWidth) * 100}%`,
    top: `${((point.y - top) / viewHeight) * 100}%`,
  });
  const groups = cluster(points, 15 * unit, index ?? undefined);
  const activeCountry = hoverCountry ?? focusCountry ?? (index === null ? null : places[index][1]);
  const plane = flight && pointOnArc(flight.arc, flight.t);
  const partial = flight && (() => {
    const { from, control } = flight.arc;
    const t = flight.t;
    const bend = { x: from.x + (control.x - from.x) * t, y: from.y + (control.y - from.y) * t };
    return `M${from.x},${from.y}Q${bend.x},${bend.y} ${plane!.x},${plane!.y}`;
  })();
  const current = index === null ? null : places[index];
  const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

  return (
    <section className="section" aria-labelledby="travel-heading">
      <div className="travel-head">
        <div>
          <h2 id="travel-heading">Places I’ve been</h2>
          <p>
            Every pin is somewhere I’ve been, often with a camera. Press play to fly the
            route from home, pick a pin to jump there, or drag the map to explore.
          </p>
        </div>
        <dl className="travel-stats">
          <div><dt>Places</dt><dd>{places.length}</dd></div>
          <div><dt>Countries</dt><dd>{countries.length}</dd></div>
          <div><dt>Farthest from home</dt><dd>{km(fromHome[farthest])} km</dd></div>
        </dl>
      </div>

      <div className="atlas surface">
        <div ref={stage} className="atlas-stage" tabIndex={0}
          aria-label="Interactive travel map. Arrow keys pan, plus and minus zoom, 0 shows every place."
          aria-describedby="map-help"
          data-zoomed={camera.k > overview.k * 1.05} data-dragging={dragging}
          onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
          onPointerCancel={pointerUp} onKeyDown={keyDown}
          onDoubleClick={event => {
            if ((event.target as Element).closest("button, select, a")) return;
            const box = event.currentTarget.getBoundingClientRect();
            takeControl();
            zoomAt(event.clientX - box.left, event.clientY - box.top, 2, true);
          }}>
          <svg viewBox={`${left} ${top} ${viewWidth} ${viewHeight}`} preserveAspectRatio="xMidYMid slice"
            aria-hidden="true">
            <defs>
              <radialGradient id="ocean" cx="50%" cy="40%" r="70%">
                <stop offset="0" className="ocean-light" />
                <stop offset="1" className="ocean-deep" />
              </radialGradient>
            </defs>
            <rect className="ocean-edge" x={-MAP_WIDTH} y={-MAP_HEIGHT} width={MAP_WIDTH * 3} height={MAP_HEIGHT * 3} />
            <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#ocean)" />
            <path className="graticule" d={graticule} />
            <Land shapes={shapes} active={activeCountry} onHover={setHoverCountry} />

            {legs.map((arc, i) => (
              <path key={i} className="leg" d={arcPath(arc)} style={{ opacity: 0.18 + (0.4 * (i + 1)) / legs.length }} />
            ))}
            {flight && (
              <>
                <path className="route-guide" d={arcPath(flight.arc)} />
                <path className="route" d={partial!} />
              </>
            )}

            <g className="home-marker" transform={`translate(${homePoint.x} ${homePoint.y}) scale(${unit})`}>
              <circle r="9" className="home-ring" />
              <rect x="-4.5" y="-4.5" width="9" height="9" transform="rotate(45)" />
            </g>

            {groups.map(group => group.members.length === 1 ? (
              <g key={group.members[0]} className="pin-group" data-hover={hoverPin === group.members[0]}
                onClick={() => choose(group.members[0])}
                onPointerEnter={() => setHoverPin(group.members[0])} onPointerLeave={() => setHoverPin(null)}>
                <circle className="pin-hit" cx={group.x} cy={group.y} r={13 * unit} />
                <circle className="pin" cx={group.x} cy={group.y} r={4.5 * unit} />
              </g>
            ) : (
              <g key={group.members.join()} className="cluster" onClick={() => openCluster(group.members)}
                onPointerEnter={() => setHoverPin(-1)} onPointerLeave={() => setHoverPin(null)}>
                <circle cx={group.x} cy={group.y} r={(9 + Math.min(group.members.length, 10)) * unit} />
                <text x={group.x} y={group.y} dy=".35em" fontSize={11 * unit}>{group.members.length}</text>
              </g>
            ))}

            {index !== null && (
              <g className="pin-current">
                <circle className="pulse" cx={points[index].x} cy={points[index].y} r={7 * unit} />
                <circle className="pin-selected" cx={points[index].x} cy={points[index].y} r={6 * unit} />
              </g>
            )}

            {plane && (
              <path className="plane" d={PLANE}
                transform={`translate(${plane.x} ${plane.y}) rotate(${plane.angle}) scale(${unit * 1.15})`} />
            )}
          </svg>

          <span className="map-label home" style={screen(homePoint)}>Home</span>
          {hoverPin !== null && hoverPin >= 0 && hoverPin !== index && (
            <span className="map-label" style={screen(points[hoverPin])}>
              {places[hoverPin][0]}<small>{places[hoverPin][1]}</small>
            </span>
          )}
          {current && !flying && (
            <span className="map-label current" style={screen(points[index!])}>{current[0]}</span>
          )}

          <div className="map-card" aria-live={playing ? "off" : "polite"}>
            {current ? (
              <>
                <span className="eyebrow">Stop {index! + 1} of {places.length}</span>
                <strong>{current[0]}</strong>
                <span>{current[1]} · {km(fromHome[index!])} km from Dallas</span>
                <span className="from">
                  {origin === null
                    ? `Flew in from home`
                    : `Flew in from ${places[origin][0]}, ${km(distanceKm(places[origin], current))} km`}
                </span>
              </>
            ) : (
              <>
                <span className="eyebrow">Home base</span>
                <strong>Dallas, Texas</strong>
                <span>{places.length} stops across {countries.length} countries</span>
              </>
            )}
          </div>

          <div className="map-zoom">
            <button type="button" aria-label="Zoom in" onClick={() => zoomButton(1.8)}
              disabled={camera.k >= MAX_ZOOM * 0.99}><Plus size={18} /></button>
            <button type="button" aria-label="Zoom out" onClick={() => zoomButton(1 / 1.8)}
              disabled={camera.k <= overview.k * 1.01 && !manualCamera}><Minus size={18} /></button>
            <button type="button" aria-label="Show every place" onClick={showEverything}><Earth size={18} /></button>
          </div>

          <p className="map-hint" data-show={hint} aria-hidden="true">
            Hold {isMac ? "⌘" : "Ctrl"} and scroll to zoom the map
          </p>
        </div>

        <div className="map-controls">
          <label>
            <select aria-label="Choose a destination" value={index ?? ""}
              onChange={event => choose(Number(event.target.value))}>
              {index === null && <option value="" disabled>Choose a stop</option>}
              {places.map(([city], i) => <option value={i} key={city}>{city}</option>)}
            </select>
            <span>{current ? `${current[1]} · ${km(fromHome[index!])} km from home` : "Starting from Dallas"}</span>
          </label>
          <div className="flex items-center">
            <button type="button" aria-label="Previous place"
              onClick={() => choose(((index ?? 0) - 1 + places.length) % places.length)}>
              <ChevronLeft size={20} />
            </button>
            <button type="button" aria-label={playing ? "Pause tour" : "Play tour"}
              onClick={() => { if (playing) { stopMotion(); setPlaying(false); } else setPlaying(true); }}>
              {playing ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button type="button" aria-label="Next place"
              onClick={() => choose(index === null ? 0 : (index + 1) % places.length)}>
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </div>

      <div className="country-chips" role="group" aria-label="Zoom to a country">
        {countries.map(([country, count]) => (
          <button key={country} type="button" aria-pressed={focusCountry === country}
            data-active={activeCountry === country}
            onClick={() => showCountry(country)}
            onPointerEnter={() => setHoverCountry(country)} onPointerLeave={() => setHoverCountry(null)}>
            {country} <span>{count}</span>
          </button>
        ))}
      </div>
      <p id="map-help" className="map-help">
        Drag to pan. Pinch, double-click or use the buttons to zoom. Numbered circles group nearby
        places; click one to zoom in.
      </p>
    </section>
  );
}
