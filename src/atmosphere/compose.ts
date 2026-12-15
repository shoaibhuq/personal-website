import type { Condition, Weather } from "../../api/weather";
import { type Light, type Season, SEASONS } from "./sky";
import { CALM, type MoodName, type WorldWeek } from "./world";

export type RGB = [number, number, number];
type HSL = [number, number, number];

export type Particles =
  | "rain" | "drizzle" | "storm" | "snow" | "fog"
  | "petals" | "pollen" | "leaves" | "frost" | "stars" | "fireflies";

export type Echo = { x: number; y: number; radius: number; strength: number; color: RGB };

export type Atmosphere = {
  /** Five colours for the exposure, 0–1 RGB. */
  colors: RGB[];
  params: {
    turbulence: number; flow: number; fracture: number; strata: number;
    bloom: number; haze: number; grain: number; night: number;
  };
  /** One refracted ring per recent week of news, newest first. */
  echoes: Echo[];
  particles: { kind: Particles; amount: number; wind: number; ash: number };
  theme: { dark: boolean; ink: RGB; inkSoft: RGB; paper: RGB; accent: RGB; glow: RGB };
};

// [hue, saturation %, lightness %]. Each exposure has a near-black base,
// a shadow, a main light, a warm edge and a reflected light.
const PALETTES: Record<Season, HSL[]> = {
  winter: [[220, 54, 5], [219, 75, 18], [209, 98, 54], [33, 100, 60], [185, 93, 49]],
  spring: [[173, 50, 5], [165, 77, 13], [166, 95, 39], [72, 97, 56], [200, 97, 48]],
  summer: [[237, 55, 6], [250, 68, 19], [241, 100, 65], [27, 100, 56], [337, 95, 54]],
  autumn: [[344, 49, 5], [351, 72, 15], [359, 99, 48], [19, 100, 60], [32, 99, 51]],
};

// The colour each kind of news leans toward, mixed into that week's echo.
const MOOD_HUES: Record<MoodName, HSL> = {
  tension: [348, 90, 54],
  grief: [252, 68, 60],
  strain: [40, 91, 52],
  hope: [150, 85, 46],
  unrest: [18, 94, 50],
  nature: [195, 93, 48],
};

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function hslToRgb([h, s, l]: HSL): RGB {
  const sat = clamp(s / 100), light = clamp(l / 100);
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) => light - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0), f(8), f(4)];
}

/** Turns hue h a fraction of the way toward `target` the short way round. */
const turn = (h: number, target: number, amount: number) => {
  const delta = ((target - h + 540) % 360) - 180;
  return (h + delta * clamp(amount) + 360) % 360;
};

const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t) as RGB;

function hash(text: string) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return ((value >>> 0) % 10_000) / 10_000;
}

/** The colour a week of news leans toward, blended from its mood scores. */
export function weekColor(week: WorldWeek): RGB {
  const names = Object.keys(MOOD_HUES) as MoodName[];
  const weights = names.map(name => week.mood[name] ** 1.5);
  let total = 0.08;
  return names.reduce<RGB>((sum, name, i) => {
    total += weights[i];
    return mix(sum, hslToRgb(MOOD_HUES[name]), weights[i] / total);
  }, hslToRgb([215, 56, 52]));
}

const WET: Condition[] = ["drizzle", "rain", "storm"];

export function compose({ season, progress, light, weather, week, history }: {
  season: Season;
  progress: number;
  light: Light;
  weather: Weather | null;
  week: WorldWeek | null;
  history: WorldWeek[];
}): Atmosphere {
  const world = week ?? CALM;
  const { tension, grief, strain, hope, unrest } = world.mood;
  const condition = weather?.condition ?? "partly";
  const cloud = (weather?.cloudCover ?? 35) / 100;
  const wind = clamp((weather?.windSpeed ?? 10) / 45);
  const wet = WET.includes(condition) ? clamp(0.4 + (weather?.precipitation ?? 0) / 6) : 0;
  const fog = condition === "fog" ? 1 : 0;
  const snow = condition === "snow" ? 1 : 0;
  const storm = condition === "storm" ? 1 : 0;
  // −1 freezing … +1 hot, around a mild 15 °C.
  const warmth = clamp(((weather?.temperature ?? 15) - 15) / 18, -1, 1);

  const adjust = ([h, s, l]: HSL, i: number): HSL => {
    h = warmth > 0 ? turn(h, 30, warmth * 0.16) : turn(h, 212, -warmth * 0.16);
    h = turn(h, 212, wet * 0.12);
    h = turn(h, 48, strain * 0.1);
    if (i === 4) { h = turn(h, 345, tension * 0.55); l -= tension * 9; }
    if (i === 2) { h = turn(h, 42, strain * 0.45); s *= 1 - strain * 0.25; }
    if (i === 0 || i === 3) h = turn(h, 24, light.golden * 0.3);
    // Weather and sorrow mute the colour, but never all the way to grey.
    s *= Math.max(0.55, 1 - cloud * 0.2 - grief * 0.22 - fog * 0.22 - snow * 0.2 - storm * 0.18);
    s *= 1 + hope * 0.18 + warmth * 0.08;
    // Vary the exposure rather than ever switching back to white paper.
    if (i === 0) l += 2 * (1 - light.night) - storm;
    else l += snow * 3 + hope * 3 - storm * 5 - grief * 2 - light.night * 3;
    return [h, s, l];
  };

  // Blend into the neighbouring season near the turn of each season.
  const index = SEASONS.indexOf(season);
  const previous = SEASONS[(index + 3) % 4], next = SEASONS[(index + 1) % 4];
  const towardPrevious = 0.5 * (1 - smoothstep(0, 0.3, progress));
  const towardNext = 0.5 * smoothstep(0.7, 1, progress);
  const colors = PALETTES[season].map((color, i) => {
    let rgb = hslToRgb(adjust(color, i));
    rgb = mix(rgb, hslToRgb(adjust(PALETTES[previous][i], i)), towardPrevious);
    return mix(rgb, hslToRgb(adjust(PALETTES[next][i], i)), towardNext);
  });

  const night = clamp(light.night + storm * 0.15 + cloud * light.night * 0.1);
  const params = {
    turbulence: clamp(0.18 + tension * 0.42 + unrest * 0.22 + wind * 0.35 + storm * 0.3),
    flow: clamp(0.22 + wind * 0.55 + unrest * 0.25 + world.momentum * 0.15 - grief * 0.15),
    fracture: clamp(tension * 0.75 + world.focus * 0.25),
    strata: clamp(strain * 0.85),
    bloom: clamp(hope * 0.75 + light.golden * 0.35 + (condition === "clear" ? 0.12 : 0)),
    haze: clamp(cloud * 0.35 + fog * 0.6 + grief * 0.28 + wet * 0.2 + snow * 0.2),
    grain: clamp(0.18 + wet * 0.4 + world.intensity * 0.25),
    night,
  };

  const echoes = history.slice(-10).reverse().map((past, age): Echo => {
    const color = weekColor(past);
    const angle = hash(past.week) * Math.PI * 2 + age * 2.4;
    const distance = 0.1 + age * 0.045;
    return {
      x: 0.16 + Math.cos(angle) * distance,
      y: 0.04 + Math.sin(angle) * distance * 0.8,
      radius: Math.max(0.08, 0.3 - age * 0.022),
      strength: clamp((0.55 - age * 0.045) * (0.5 + past.intensity * 0.5)),
      color,
    };
  });

  const kind: Particles =
    condition === "storm" ? "storm" :
    condition === "rain" ? "rain" :
    condition === "drizzle" ? "drizzle" :
    condition === "snow" ? "snow" :
    condition === "fog" ? "fog" :
    night > 0.6 ? (season === "summer" ? "fireflies" : "stars") :
    ({ spring: "petals", summer: "pollen", autumn: "leaves", winter: "frost" } as const)[season];
  const amount = WET.includes(condition) || condition === "snow"
    ? clamp(0.3 + (weather?.precipitation ?? 0.5) / 4)
    : clamp(1 - cloud * 0.7);

  const theme = {
    dark: true,
    ink: mix(colors[0], [1, 0.99, 0.96], 0.97),
    inkSoft: mix(colors[0], [0.96, 0.97, 1], 0.8),
    paper: mix(colors[0], [0.025, 0.026, 0.035], 0.65),
    // Maintain a bright, legible highlight even through heavy cloud cover.
    accent: mix(colors[3], [1, 0.92, 0.65], 0.32),
    glow: colors[2],
  };

  return {
    colors,
    params,
    echoes,
    particles: { kind, amount, wind, ash: grief > 0.35 ? clamp((grief - 0.35) * 1.6) : 0 },
    theme,
  };
}

export function describeWeather(weather: Weather | null, night: number) {
  if (!weather) return null;
  const words: Record<Condition, string> = {
    clear: night > 0.6 ? "Clear night" : "Clear",
    partly: "Partly cloudy",
    cloudy: "Overcast",
    fog: "Fog",
    drizzle: "Drizzle",
    rain: "Rain",
    snow: "Snow",
    storm: "Thunderstorms",
  };
  return `${words[weather.condition]}, ${Math.round(weather.temperature * 1.8 + 32)}°F`;
}
