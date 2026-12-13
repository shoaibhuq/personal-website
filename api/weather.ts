// GET /api/weather            → current weather in Dallas
// GET /api/weather?at=<ISO>   → the weather at a past instant (back to 1940)
//
// Proxies Open-Meteo (free, no key) so visitors' browsers only talk to this
// site, and lets the CDN cache answers: a few minutes for now, a month for
// the past, which no longer changes.

const LATITUDE = 32.78;
const LONGITUDE = -96.8;
const FIELDS = "temperature_2m,relative_humidity_2m,precipitation,weather_code,cloud_cover,wind_speed_10m";
const FIRST_DAY = Date.UTC(1940, 0, 1);
const DAY = 86_400_000;

export type Condition = "clear" | "partly" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";

export type Weather = {
  at: string;
  condition: Condition;
  code: number;
  temperature: number;
  humidity: number;
  precipitation: number;
  cloudCover: number;
  windSpeed: number;
};

/** WMO weather interpretation codes, as Open-Meteo reports them. */
export function conditionFor(code: number): Condition {
  if (code <= 1) return "clear";
  if (code === 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "cloudy";
}

type Readings = Record<string, number | string | undefined>;

export function toWeather(readings: Readings, at: string): Weather {
  const number = (key: string) => {
    const value = Number(readings[key]);
    return Number.isFinite(value) ? value : 0;
  };
  const code = number("weather_code");
  return {
    at,
    condition: conditionFor(code),
    code,
    temperature: number("temperature_2m"),
    humidity: number("relative_humidity_2m"),
    precipitation: number("precipitation"),
    cloudCover: number("cloud_cover"),
    windSpeed: number("wind_speed_10m"),
  };
}

/** Picks the hourly reading nearest to `at` from an Open-Meteo hourly block (times in UTC). */
export function nearestHour(hourly: Record<string, (number | string)[]>, at: Date): Readings | null {
  const times = hourly.time ?? [];
  if (!times.length) return null;
  let best = 0;
  times.forEach((time, i) => {
    const distance = Math.abs(Date.parse(time + "Z") - at.getTime());
    if (distance < Math.abs(Date.parse(times[best] + "Z") - at.getTime())) best = i;
  });
  return Object.fromEntries(Object.entries(hourly).map(([key, values]) => [key, values[best]]));
}

export function parseInstant(value: string | null, now = Date.now()): Date | null | "invalid" {
  if (value === null || value === "") return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/.test(value)) return "invalid";
  const time = Date.parse(value);
  if (!Number.isFinite(time) || time < FIRST_DAY || time > now + DAY) return "invalid";
  // Round to the hour so equivalent requests share a cache entry.
  return new Date(Math.round(time / 3_600_000) * 3_600_000);
}

const json = (body: unknown, status: number, cache: string) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": cache, "X-Content-Type-Options": "nosniff" },
  });

async function openMeteo(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Open-Meteo answered ${response.status}`);
  return response.json() as Promise<{ current?: Readings; hourly?: Record<string, (number | string)[]> }>;
}

export default {
  async fetch(request: Request) {
    if (request.method !== "GET") return json({ error: "Method not allowed" }, 405, "no-store");
    const at = parseInstant(new URL(request.url).searchParams.get("at"));
    if (at === "invalid") {
      return json({ error: "Use ?at= with a UTC time like 2024-05-01T18:00:00Z, from 1940 until now." }, 400, "no-store");
    }
    const base = `latitude=${LATITUDE}&longitude=${LONGITUDE}&timezone=GMT`;
    try {
      if (at === null || Date.now() - at.getTime() < 2 * 3_600_000) {
        const data = await openMeteo(`https://api.open-meteo.com/v1/forecast?${base}&current=${FIELDS}`);
        if (!data.current) throw new Error("No current conditions");
        return json(toWeather(data.current, new Date(String(data.current.time) + "Z").toISOString()), 200,
          "public, max-age=300, s-maxage=900, stale-while-revalidate=3600");
      }
      const day = at.toISOString().slice(0, 10);
      // The archive lags a few days behind; recent days come from the forecast model.
      const host = Date.now() - at.getTime() < 80 * DAY
        ? "https://api.open-meteo.com/v1/forecast"
        : "https://archive-api.open-meteo.com/v1/archive";
      const data = await openMeteo(`${host}?${base}&hourly=${FIELDS}&start_date=${day}&end_date=${day}`);
      const reading = data.hourly && nearestHour(data.hourly, at);
      if (!reading) throw new Error("No hourly readings");
      const settled = Date.now() - at.getTime() > 7 * DAY;
      return json(toWeather(reading, at.toISOString()), 200, settled
        ? "public, max-age=86400, s-maxage=2592000, immutable"
        : "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400");
    } catch (error) {
      console.error("weather lookup failed", error);
      return json({ error: "Weather is unavailable right now." }, 502, "public, max-age=60, s-maxage=60");
    }
  },
};
