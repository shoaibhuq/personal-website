import { useEffect, useRef } from "react";
import type { Atmosphere, Particles } from "./compose";

type Mote = { x: number; y: number; vx: number; vy: number; size: number; spin: number; angle: number; phase: number; ash?: boolean };

const COUNTS: Record<Particles, number> = {
  rain: 150, drizzle: 70, storm: 190, snow: 110, fog: 5,
  petals: 22, pollen: 34, leaves: 18, frost: 40, stars: 70, fireflies: 26,
};

const LEAF_COLORS = ["#e8a77f", "#d98c6a", "#e9c27d", "#c9a28a"];
const PETAL_COLORS = ["#f6c6d5", "#f3d7e4", "#fbe3ea"];

function spawn(kind: Particles, width: number, height: number, wind: number, anywhere = true): Mote {
  const random = Math.random;
  const base = {
    x: random() * width, y: anywhere ? random() * height : -20,
    size: 1, spin: (random() - 0.5) * 2, angle: random() * Math.PI * 2, phase: random() * Math.PI * 2,
  };
  switch (kind) {
    case "rain": case "storm":
      return { ...base, vx: 120 + wind * 260, vy: 700 + random() * 350, size: 12 + random() * 14 };
    case "drizzle":
      return { ...base, vx: 60 + wind * 160, vy: 380 + random() * 160, size: 6 + random() * 6 };
    case "snow":
      return { ...base, vx: 10 + wind * 70, vy: 28 + random() * 46, size: 1.2 + random() * 2.6 };
    case "fog":
      return { ...base, vx: 6 + wind * 18, vy: 0, size: 180 + random() * 260 };
    case "petals": case "leaves":
      return { ...base, vx: 18 + wind * 60, vy: 22 + random() * 30, size: 3.5 + random() * 3.5 };
    case "pollen":
      return { ...base, vx: 6 + wind * 20, vy: -4 + random() * 8, size: 1 + random() * 1.8 };
    case "frost":
      return { ...base, vx: 3 + wind * 10, vy: 6 + random() * 8, size: 0.8 + random() * 1.4 };
    case "stars":
      return { ...base, y: random() * height * 0.7, vx: 0, vy: 0, size: 0.5 + random() * 1.2 };
    case "fireflies":
      return { ...base, y: height * (0.35 + random() * 0.65), vx: 0, vy: 0, size: 1.4 + random() * 1.6 };
  }
}

/** A transparent canvas of weather and seasonal motes above the painting. */
export default function WeatherLayer({ atmosphere }: { atmosphere: Atmosphere }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { kind, amount, wind, ash } = atmosphere.particles;
  const dark = atmosphere.theme.dark;

  useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext("2d");
    if (!context) return;
    let width = 0, height = 0;
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      element.width = width * ratio;
      element.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const area = Math.min(1.4, (window.innerWidth * window.innerHeight) / (1440 * 900));
    const motes: Mote[] = Array.from(
      { length: Math.round(COUNTS[kind] * (0.35 + amount * 0.65) * Math.max(0.45, area)) },
      () => spawn(kind, width, height, wind),
    );
    const ashes: Mote[] = Array.from({ length: Math.round(ash * 26 * Math.max(0.5, area)) }, () => ({
      ...spawn("snow", width, height, wind), vy: 10 + Math.random() * 14, size: 0.8 + Math.random() * 1.6, ash: true,
    }));
    const ink = dark ? "255,255,255" : "40,36,60";
    let frame = 0, last = performance.now(), flash = 0, clock = 0;

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (document.hidden) { last = now; return; }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      context.clearRect(0, 0, width, height);

      for (const mote of [...motes, ...ashes]) {
        mote.x += mote.vx * dt;
        mote.y += mote.vy * dt;
        mote.angle += mote.spin * dt;
        const kindNow = mote.ash ? "snow" : kind;
        if (kindNow === "petals" || kindNow === "leaves" || kindNow === "snow") mote.x += Math.sin(clock * 0.9 + mote.phase) * 18 * dt;
        if (kindNow === "pollen" || kindNow === "fireflies") {
          mote.x += Math.sin(clock * 0.6 + mote.phase) * 12 * dt;
          mote.y += Math.cos(clock * 0.5 + mote.phase * 1.3) * 10 * dt;
        }
        const margin = kindNow === "fog" ? mote.size : 30;
        if (mote.y > height + margin || mote.x > width + margin || mote.x < -margin || mote.y < -margin * 4) {
          Object.assign(mote, spawn(kindNow, width, height, wind, false), mote.ash ? { vy: 12, ash: true } : {});
          if (kindNow === "fog") mote.x = -mote.size;
          if (kindNow === "pollen") mote.y = Math.random() * height;
          if (kindNow === "pollen" && mote.x > width) mote.x = -10;
        }

        context.save();
        switch (kindNow) {
          case "rain": case "storm": case "drizzle": {
            const length = mote.size;
            const dx = (mote.vx / mote.vy) * length;
            context.strokeStyle = `rgba(${ink},${kind === "drizzle" ? 0.16 : 0.22})`;
            context.lineWidth = 1;
            context.beginPath();
            context.moveTo(mote.x, mote.y);
            context.lineTo(mote.x - dx, mote.y - length);
            context.stroke();
            break;
          }
          case "snow":
            context.fillStyle = mote.ash ? `rgba(${dark ? "200,196,214" : "120,112,130"},0.28)` : "rgba(255,255,255,0.85)";
            context.beginPath();
            context.arc(mote.x, mote.y, mote.size, 0, Math.PI * 2);
            context.fill();
            break;
          case "fog": {
            const gradient = context.createRadialGradient(mote.x, mote.y, 0, mote.x, mote.y, mote.size);
            gradient.addColorStop(0, "rgba(255,255,255,0.16)");
            gradient.addColorStop(1, "rgba(255,255,255,0)");
            context.fillStyle = gradient;
            context.fillRect(mote.x - mote.size, mote.y - mote.size, mote.size * 2, mote.size * 2);
            break;
          }
          case "petals": case "leaves": {
            const palette = kind === "leaves" ? LEAF_COLORS : PETAL_COLORS;
            context.translate(mote.x, mote.y);
            context.rotate(mote.angle);
            context.scale(1, Math.abs(Math.sin(clock * 1.3 + mote.phase)) * 0.6 + 0.4);
            context.fillStyle = palette[Math.floor(mote.phase * 10) % palette.length];
            context.globalAlpha = 0.75;
            context.beginPath();
            context.ellipse(0, 0, mote.size, mote.size * 0.55, 0, 0, Math.PI * 2);
            context.fill();
            break;
          }
          case "pollen": case "fireflies": case "frost": case "stars": {
            const twinkle = 0.5 + 0.5 * Math.sin(clock * (kind === "stars" ? 1.2 : 2.2) + mote.phase * 5);
            const color = kind === "fireflies" ? "255,236,150" : kind === "pollen" ? "255,226,150" : "255,255,255";
            const glow = mote.size * (kind === "fireflies" ? 5 : 3);
            const gradient = context.createRadialGradient(mote.x, mote.y, 0, mote.x, mote.y, glow);
            gradient.addColorStop(0, `rgba(${color},${(kind === "stars" ? 0.75 : 0.65) * twinkle})`);
            gradient.addColorStop(1, `rgba(${color},0)`);
            context.fillStyle = gradient;
            context.fillRect(mote.x - glow, mote.y - glow, glow * 2, glow * 2);
            break;
          }
        }
        context.restore();
      }

      // A soft, slow brightening now and then in a thunderstorm: never a strobe.
      if (kind === "storm") {
        if (flash <= 0 && Math.random() < dt / 9) flash = 1;
        if (flash > 0) {
          context.fillStyle = `rgba(255,255,255,${0.1 * Math.sin(flash * Math.PI)})`;
          context.fillRect(0, 0, width, height);
          flash -= dt / 0.9;
        }
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, [kind, amount, wind, ash, dark]);

  return <canvas ref={canvas} className="weather-canvas" aria-hidden="true" />;
}
