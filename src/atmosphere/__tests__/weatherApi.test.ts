/** @jest-environment node */
// Kept outside api/ so Vercel never mistakes the test for a function.
import handler, { conditionFor, nearestHour, parseInstant } from "../../../api/weather";

const NOW = Date.parse("2026-12-13T18:20:00Z");
const call = (query = "", method = "GET") => handler.fetch(new Request(`https://example.test/api/weather${query}`, { method }));
const reading = { temperature_2m: 12, relative_humidity_2m: 80, precipitation: 1.2, weather_code: 63, cloud_cover: 100, wind_speed_10m: 14 };

let fetch: jest.Mock;
beforeEach(() => {
  jest.useFakeTimers({ now: NOW, doNotFake: ["queueMicrotask", "nextTick", "setImmediate"] });
  fetch = jest.fn();
  global.fetch = fetch;
});
afterEach(() => jest.useRealTimers());

test("maps WMO codes to conditions", () => {
  expect([0, 1, 2, 3, 45, 53, 61, 81, 73, 86, 95, 99].map(conditionFor))
    .toEqual(["clear", "clear", "partly", "cloudy", "fog", "drizzle", "rain", "rain", "snow", "snow", "storm", "storm"]);
});

test("accepts only UTC instants from 1940 until now", () => {
  expect(parseInstant(null, NOW)).toBeNull();
  expect(parseInstant("", NOW)).toBeNull();
  expect(parseInstant("2024-05-01", NOW)).toBe("invalid");
  expect(parseInstant("2024-05-01T18:00:00+02:00", NOW)).toBe("invalid");
  expect(parseInstant("1939-12-31T23:00:00Z", NOW)).toBe("invalid");
  expect(parseInstant("2027-01-01T00:00:00Z", NOW)).toBe("invalid");
  expect(parseInstant("2024-05-01T18:29:59Z", NOW)).toEqual(new Date("2024-05-01T18:00:00Z"));
  expect(parseInstant("2024-05-01T18:31Z", NOW)).toEqual(new Date("2024-05-01T19:00:00Z"));
});

test("picks the closest hourly reading", () => {
  const hourly = { time: ["2024-05-01T17:00", "2024-05-01T18:00", "2024-05-01T19:00"], temperature_2m: [1, 2, 3] };
  expect(nearestHour(hourly, new Date("2024-05-01T18:10:00Z"))).toEqual({ time: "2024-05-01T18:00", temperature_2m: 2 });
  expect(nearestHour({ time: [] }, new Date())).toBeNull();
});

test("serves current conditions with a short cache", async () => {
  fetch.mockResolvedValue(Response.json({ current: { time: "2026-12-13T18:15", ...reading } }));
  const response = await call();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    at: "2026-12-13T18:15:00.000Z", condition: "rain", code: 63, temperature: 12, humidity: 80,
    precipitation: 1.2, cloudCover: 100, windSpeed: 14,
  });
  expect(response.headers.get("cache-control")).toMatch(/max-age=300/);
  expect(fetch.mock.calls[0][0]).toMatch(/^https:\/\/api\.open-meteo\.com\/v1\/forecast\?latitude=32\.78&longitude=-96\.8&timezone=GMT&current=/);
});

test("looks up the past in the archive and caches settled days for good", async () => {
  fetch.mockResolvedValue(Response.json({
    hourly: { time: ["1999-07-04T17:00", "1999-07-04T18:00"], ...Object.fromEntries(Object.entries(reading).map(([key, value]) => [key, [0, value]])) },
  }));
  const response = await call("?at=1999-07-04T18:00:00Z");
  expect(response.status).toBe(200);
  expect((await response.json()).temperature).toBe(12);
  expect(fetch.mock.calls[0][0]).toMatch(/^https:\/\/archive-api\.open-meteo\.com\/v1\/archive\?.*&start_date=1999-07-04&end_date=1999-07-04$/);
  expect(response.headers.get("cache-control")).toMatch(/immutable/);
});

test("recent days come from the forecast model", async () => {
  fetch.mockResolvedValue(Response.json({ hourly: { time: ["2026-12-10T12:00"], weather_code: [0] } }));
  const response = await call("?at=2026-12-10T12:00:00Z");
  expect(fetch.mock.calls[0][0]).toMatch(/^https:\/\/api\.open-meteo\.com\/v1\/forecast\?.*&hourly=/);
  expect(response.headers.get("cache-control")).not.toMatch(/immutable/);
});

test("rejects bad requests and reports upstream failures", async () => {
  expect((await call("", "POST")).status).toBe(405);
  expect((await call("?at=yesterday")).status).toBe(400);
  const error = jest.spyOn(console, "error").mockImplementation(() => {});
  fetch.mockResolvedValue(new Response("busy", { status: 503 }));
  expect((await call()).status).toBe(502);
  expect(error).toHaveBeenCalled();
  error.mockRestore();
  expect(fetch).toHaveBeenCalledTimes(1);
});
