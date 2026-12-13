import { fromLocal, lightAt, localDate, seasonAt, seasonLabel, solarElevation, weekOf } from "../sky";

test("seasons turn at the solstices and equinoxes", () => {
  expect(seasonAt(new Date("2026-01-15T12:00:00Z")).season).toBe("winter");
  expect(seasonAt(new Date("2026-03-20T00:00:00Z"))).toEqual({ season: "spring", progress: 0 });
  expect(seasonAt(new Date("2026-07-04T12:00:00Z")).season).toBe("summer");
  expect(seasonAt(new Date("2026-10-31T12:00:00Z")).season).toBe("autumn");
  const christmas = seasonAt(new Date("2026-12-25T12:00:00Z"));
  expect(christmas.season).toBe("winter");
  expect(christmas.progress).toBeGreaterThan(0);
  expect(christmas.progress).toBeLessThan(0.1);
  expect(seasonLabel("winter", christmas.progress)).toBe("Early winter");
});

test("the sun is high at Dallas's midsummer noon and well below the horizon at midnight", () => {
  // Solar noon in Dallas is about 18:27 UTC; 90° − 32.78° + 23.44° ≈ 80.7°.
  expect(solarElevation(new Date("2026-06-21T18:27:00Z"))).toBeCloseTo(80.7, 0);
  expect(solarElevation(new Date("2026-06-21T06:27:00Z"))).toBeLessThan(-30);
  // Winter noon: 90° − 32.78° − 23.44° ≈ 33.8°.
  expect(solarElevation(new Date("2026-12-21T18:20:00Z"))).toBeCloseTo(33.8, 0);
});

test("light moves through the day's phases", () => {
  const noon = lightAt(new Date("2026-06-21T18:27:00Z"));
  expect(noon.night).toBe(0);
  expect(noon.phase).toBe("afternoon");
  const midnight = lightAt(new Date("2026-06-21T05:00:00Z"));
  expect(midnight.night).toBe(1);
  expect(midnight.phase).toBe("night");
  // Sunrise in Dallas around 11:20 UTC in late June.
  const sunrise = lightAt(new Date("2026-06-21T11:25:00Z"));
  expect(sunrise.phase).toBe("dawn");
  expect(sunrise.rising).toBe(true);
  expect(sunrise.golden).toBeGreaterThan(0.5);
});

test("wall-clock times convert across daylight saving", () => {
  expect(fromLocal("2026-07-04", "15:30").toISOString()).toBe("2026-07-04T20:30:00.000Z");
  expect(fromLocal("2026-01-10", "09:00").toISOString()).toBe("2026-01-10T15:00:00.000Z");
  expect(localDate(fromLocal("2026-11-01", "23:59"))).toBe("2026-11-01");
});

test("weeks start on Monday", () => {
  expect(weekOf(new Date("2026-12-13T12:00:00Z"))).toBe("2026-12-07");
  expect(weekOf(new Date("2026-12-07T00:00:00Z"))).toBe("2026-12-07");
});
