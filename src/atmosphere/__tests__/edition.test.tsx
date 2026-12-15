import { render } from "@testing-library/react";
import Print from "../Print";
import { CALM, MOODS } from "../world";
import { compose } from "../compose";
import { lightAt } from "../sky";
import {
  choiceFromSearch, LAYOUTS, makeEdition, nextChoice, PALETTE_NAMES,
  parseReading, tintLights, writeChoice,
} from "../edition";

const week = { ...CALM, week: "2026-12-14", mood: { ...CALM.mood, tension: .76, hope: .57 }, intensity: .83 };
const snapshot = {
  week: week.week, headlineCount: 200,
  themes: Object.fromEntries(MOODS.map(mood => [mood, { hits: 55, top: [["word", 25], ["another", 8]] }])),
};

test("remix visits every layout and palette once before repeating", () => {
  let current = makeEdition(week)!;
  const seen = new Set<string>();
  for (let i = 0; i < LAYOUTS.length * PALETTE_NAMES.length; i++) {
    seen.add(current.layout + current.palette);
    const next = makeEdition(week, nextChoice(current))!;
    expect(next.layout).not.toBe(current.layout);
    expect(next.palette).not.toBe(current.palette);
    current = next;
  }
  expect(seen.size).toBe(36);
  expect(current).toEqual(makeEdition(week));
});

test("the dominant score and intensity select a repeatable automatic composition", () => {
  expect(makeEdition(week)?.layout).toBe("Folds");
  expect(makeEdition({ ...week, intensity: .2 })?.layout).toBe("Eclipse");
  expect(makeEdition({ ...week, mood: { ...week.mood, nature: .92 } })?.layout).toBe("Bloom");
  expect(makeEdition(null, { layout: "Folds" })).toBeNull();
});

test("counts affect the marks, while stale or malformed details fall back to the index", () => {
  const reading = parseReading(snapshot, week.week)!;
  const original = makeEdition(week, {}, reading)!;
  expect(JSON.stringify(reading)).not.toContain("word");
  expect(original.voices[0].rhythm[0]).toBeCloseTo(Math.sqrt(25 / 55));
  expect(original.voices[0].rhythm).not.toEqual(makeEdition(week)!.voices[0].rhythm);
  expect(parseReading(snapshot, "2026-12-21")).toBeNull();
  expect(makeEdition(week, {}, { ...reading, week: "2026-12-07" })).toEqual(makeEdition(week));
  expect(parseReading({ ...snapshot, headlineCount: 10 }, week.week)).toBeNull();
  expect(parseReading({ ...snapshot, themes: {} }, week.week)).toBeNull();
  expect(parseReading(null, week.week)).toBeNull();
});

test("six distinct compositions render the six voices, including with sparse term counts", () => {
  const reading = parseReading(snapshot, week.week);
  const { container, rerender } = render(<Print edition={makeEdition(week)!} />);
  const signatures = new Set<string>();
  for (const layout of LAYOUTS) {
    rerender(<Print edition={makeEdition(week, { layout }, reading)!} />);
    const voices = container.querySelectorAll("[data-voice]");
    expect(voices).toHaveLength(6);
    signatures.add(voices[0].innerHTML);
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/);
  }
  expect(signatures.size).toBe(6);
});

test("art links round-trip without replacing the time or hash; unknown choices fall back to automatic", () => {
  const url = new URL("https://example.org/?at=2026-12-14#about");
  writeChoice(url, { layout: "Bloom", palette: "Iris" });
  expect(choiceFromSearch(url.search)).toEqual({ layout: "Bloom", palette: "Iris" });
  writeChoice(url, {});
  expect(url.search + url.hash).toBe("?at=2026-12-14#about");
  expect(choiceFromSearch("?art=invalid&palette=toString")).toEqual({});
});

test("each palette preserves dark paper and a readable accent", () => {
  const base = compose({ season: "winter", progress: .4, light: lightAt(new Date("2026-12-14T18:00Z")), weather: null, week, history: [week] });
  const luminance = (c: number[]) =>
    c.reduce((sum, v, i) => sum + [.2126, .7152, .0722][i] * (v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), 0);
  for (const palette of PALETTE_NAMES) {
    const art = tintLights(base, palette);
    expect(art.colors.slice(0, 2)).toEqual(base.colors.slice(0, 2));
    expect(art.theme.paper).toEqual(base.theme.paper);
    expect((luminance(art.theme.accent) + .05) / (luminance(art.theme.paper) + .05)).toBeGreaterThan(4.5);
  }
});
