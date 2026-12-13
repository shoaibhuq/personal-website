import { loadWorld, parseWorldIndex, weeksUntil } from "../world";

const mood = { tension: 0.5, grief: 0.4, strain: 0.3, hope: 0.2, unrest: 0.1, nature: 0 };

test("a malformed index yields no weeks rather than an error", () => {
  expect(parseWorldIndex(null)).toEqual([]);
  expect(parseWorldIndex({ weeks: "soon" })).toEqual([]);
  expect(parseWorldIndex({ weeks: [{ week: "yesterday", mood }, { week: "2026-01-05" }, 7] })).toEqual([]);
});

test("scores are clamped and weeks sorted", () => {
  const weeks = parseWorldIndex({
    version: 1,
    weeks: [
      { week: "2026-02-02", mood: { ...mood, tension: 4, hope: "x" }, focus: -1, intensity: 0.5, momentum: 9 },
      { week: "2026-01-26", mood, focus: 0.5, intensity: 0.5, momentum: -0.25 },
    ],
  });
  expect(weeks.map(week => week.week)).toEqual(["2026-01-26", "2026-02-02"]);
  expect(weeks[1].mood.tension).toBe(1);
  expect(weeks[1].mood.hope).toBe(0);
  expect(weeks[1].focus).toBe(0);
  expect(weeks[1].momentum).toBe(1);
  expect(weeksUntil(weeks, "2026-01-31").map(week => week.week)).toEqual(["2026-01-26"]);
  expect(weeksUntil(weeks, "2025-12-31")).toEqual([]);
});

test("loads the index from the site", async () => {
  const fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ version: 1, weeks: [{ week: "2026-01-26", mood, focus: 0, intensity: 0, momentum: 0 }] }),
  });
  Object.assign(globalThis, { fetch });
  await expect(loadWorld()).resolves.toHaveLength(1);
  expect(fetch).toHaveBeenCalledWith("/world/index.json", { signal: undefined });
  fetch.mockResolvedValue({ ok: false, status: 404 });
  await expect(loadWorld()).rejects.toThrow("404");
});
