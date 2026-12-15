import type { Weather } from "../../../api/weather";
import { compose, describeWeather, type RGB } from "../compose";
import { lightAt, SEASONS } from "../sky";
import { CALM, type WorldWeek } from "../world";

const DAY = lightAt(new Date("2026-06-21T18:27:00Z"));
const NIGHT = lightAt(new Date("2026-06-21T05:00:00Z"));
const weather = (condition: Weather["condition"], extra: Partial<Weather> = {}): Weather => ({
  at: "2026-06-21T18:00:00.000Z", condition, code: 0, temperature: 20, humidity: 50,
  precipitation: 0, cloudCover: 30, windSpeed: 10, ...extra,
});
const week = (date: string, mood: Partial<WorldWeek["mood"]>): WorldWeek =>
  ({ ...CALM, week: date, mood: { ...CALM.mood, ...mood }, intensity: 0.6 });

// WCAG relative luminance and contrast ratio.
const luminance = (color: RGB) => {
  const [r, g, b] = color.map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: RGB, b: RGB) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const base = { season: "spring" as const, progress: 0.5, light: DAY, weather: null, week: null, history: [] };

test("text stays readable over the paper in every season, day and night, whatever the news", () => {
  const weeks = [null, week("2026-01-05", { tension: 1, grief: 1, strain: 1 }), week("2026-01-12", { hope: 1 })];
  const skies = [null, weather("storm", { precipitation: 8 }), weather("snow", { temperature: -5 }), weather("clear", { temperature: 40 })];
  for (const season of SEASONS) for (const light of [DAY, NIGHT]) for (const news of weeks) for (const sky of skies) {
    for (const progress of [0, 0.5, 0.99]) {
      const { theme, colors } = compose({ season, progress, light, weather: sky, week: news, history: news ? [news] : [] });
      expect(contrast(theme.ink, theme.paper)).toBeGreaterThan(7);
      expect(contrast(theme.inkSoft, theme.paper)).toBeGreaterThan(4.5);
      expect(contrast(theme.accent, theme.paper)).toBeGreaterThan(4.5);
      expect(contrast(theme.inkSoft, colors[0])).toBeGreaterThan(4.5);
      expect(luminance(colors[0])).toBeLessThan(0.025);
      expect(theme.dark).toBe(true);
      for (const color of colors) for (const value of color) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  }
});

test("night deepens the dark palette and brings out the stars", () => {
  const day = compose(base);
  const night = compose({ ...base, light: NIGHT });
  expect(luminance(day.colors[0])).toBeGreaterThan(luminance(night.colors[0]));
  expect(night.theme.dark).toBe(true);
  expect(night.particles.kind).toBe("stars");
  expect(compose({ ...base, season: "summer", light: NIGHT }).particles.kind).toBe("fireflies");
  expect(day.particles.kind).toBe("petals");
});

test("the weather picks the particles and veils the colour", () => {
  const rain = compose({ ...base, weather: weather("rain", { precipitation: 3, cloudCover: 100 }) });
  expect(rain.particles.kind).toBe("rain");
  expect(rain.params.haze).toBeGreaterThan(compose(base).params.haze);
  expect(compose({ ...base, weather: weather("snow") }).particles.kind).toBe("snow");
  expect(compose({ ...base, weather: weather("fog") }).particles.kind).toBe("fog");
});

test("the news bends the painting without naming anything", () => {
  const calm = compose(base);
  const conflict = compose({ ...base, week: week("2026-01-05", { tension: 0.9, unrest: 0.7 }) });
  const mourning = compose({ ...base, week: week("2026-01-05", { grief: 0.9 }) });
  const strained = compose({ ...base, week: week("2026-01-05", { strain: 0.9 }) });
  expect(conflict.params.fracture).toBeGreaterThan(calm.params.fracture);
  expect(conflict.params.turbulence).toBeGreaterThan(calm.params.turbulence);
  expect(mourning.particles.ash).toBeGreaterThan(0);
  expect(calm.particles.ash).toBe(0);
  expect(strained.params.strata).toBeGreaterThan(0.7);
});

test("each recorded week leaves one echo, newest first", () => {
  const history = Array.from({ length: 14 }, (_, i) =>
    week(`2026-${String(1 + Math.floor(i / 4)).padStart(2, "0")}-0${1 + (i % 4)}`, { hope: i / 14 }));
  const { echoes } = compose({ ...base, history, week: history.at(-1)! });
  expect(echoes).toHaveLength(10);
  expect(echoes[0].radius).toBeGreaterThan(echoes[9].radius);
  expect(compose({ ...base, history, week: history.at(-1)! }).echoes).toEqual(echoes);
});

test("describes the weather in words", () => {
  expect(describeWeather(null, 0)).toBeNull();
  expect(describeWeather(weather("cloudy", { temperature: 12 }), 0)).toBe("Overcast, 54°F");
  expect(describeWeather(weather("clear"), 1)).toBe("Clear night, 68°F");
});
