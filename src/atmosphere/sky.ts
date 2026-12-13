/** Where the site's weather, light and seasons come from. */
export const LOCATION = {
  name: "Dallas",
  region: "Texas",
  latitude: 32.78,
  longitude: -96.8,
  timeZone: "America/Chicago",
} as const;

export type Season = "winter" | "spring" | "summer" | "autumn";
export const SEASONS: Season[] = ["winter", "spring", "summer", "autumn"];

const DAY = 86_400_000;

/**
 * Northern-hemisphere astronomical season, with how far through it we are.
 * Boundaries are the average equinox and solstice dates.
 */
export function seasonAt(date: Date) {
  const year = date.getUTCFullYear();
  const at = (y: number, month: number, day: number) => Date.UTC(y, month, day);
  const starts: [Season, number][] = [
    ["winter", at(year - 1, 11, 21)],
    ["spring", at(year, 2, 20)],
    ["summer", at(year, 5, 21)],
    ["autumn", at(year, 8, 22)],
    ["winter", at(year, 11, 21)],
    ["spring", at(year + 1, 2, 20)],
  ];
  const time = date.getTime();
  const i = starts.findLastIndex(([, start]) => start <= time);
  const [season, start] = starts[i];
  const end = starts[i + 1][1];
  return { season, progress: (time - start) / (end - start) };
}

export function seasonLabel(season: Season, progress: number) {
  const stage = progress < 1 / 3 ? "Early" : progress < 2 / 3 ? "Mid" : "Late";
  return `${stage} ${season}`;
}

/** Solar elevation in degrees (NOAA low-precision formulae, ±0.5°). */
export function solarElevation(date: Date, latitude = LOCATION.latitude, longitude = LOCATION.longitude) {
  const rad = Math.PI / 180;
  const d = date.getTime() / DAY + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) * rad;
  const q = 280.459 + 0.98564736 * d;
  const lambda = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const epsilon = (23.439 - 0.00000036 * d) * rad;
  const rightAscension = Math.atan2(Math.cos(epsilon) * Math.sin(lambda), Math.cos(lambda));
  const declination = Math.asin(Math.sin(epsilon) * Math.sin(lambda));
  const siderealHours = (18.697374558 + 24.06570982441908 * d) % 24;
  const hourAngle = (siderealHours * 15 + longitude) * rad - rightAscension;
  return Math.asin(
    Math.sin(latitude * rad) * Math.sin(declination) +
    Math.cos(latitude * rad) * Math.cos(declination) * Math.cos(hourAngle),
  ) / rad;
}

export type Light = {
  elevation: number;
  /** 0 in full day, 1 in deep night. */
  night: number;
  /** Strength of the low, warm light around sunrise and sunset. */
  golden: number;
  rising: boolean;
  phase: "night" | "dawn" | "morning" | "afternoon" | "dusk" | "evening";
};

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function lightAt(date: Date): Light {
  const elevation = solarElevation(date);
  const rising = solarElevation(new Date(date.getTime() + 600_000)) > elevation;
  const night = 1 - smoothstep(-9, 3, elevation);
  const golden = smoothstep(-6, 1, elevation) * (1 - smoothstep(6, 14, elevation));
  const hour = Number(localParts(date).hour);
  const phase: Light["phase"] =
    elevation < -9 ? (hour >= 12 ? "evening" : "night") :
    elevation < 8 ? (rising ? "dawn" : "dusk") :
    hour < 12 ? "morning" : "afternoon";
  return { elevation, night, golden, rising, phase };
}

/** Wall-clock parts in the site's time zone. */
export function localParts(date: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: LOCATION.timeZone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(date).map(part => [part.type, part.value]));
  return parts as Record<"year" | "month" | "day" | "hour" | "minute", string>;
}

/** YYYY-MM-DD in the site's time zone. */
export function localDate(date: Date) {
  const { year, month, day } = localParts(date);
  return `${year}-${month}-${day}`;
}

/** The instant a wall-clock time in the site's time zone refers to. */
export function fromLocal(day: string, time = "12:00") {
  const [year, month, date] = day.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const wanted = Date.UTC(year, month - 1, date, hour, minute);
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const parts = localParts(new Date(guess));
    const shown = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
    guess += wanted - shown;
  }
  return new Date(guess);
}

/** Monday (UTC) of the week containing the date, as YYYY-MM-DD. */
export function weekOf(date: Date) {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}
