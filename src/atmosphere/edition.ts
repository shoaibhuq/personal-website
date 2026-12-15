import { selectStudies } from "./artStudies";
import type { Atmosphere, RGB } from "./compose";
import { MOODS, type MoodName, type WorldWeek } from "./world";

export const LAYOUTS = ["Eclipse", "Folds", "Tides", "Fugue", "Bloom", "Transit"] as const;
export type Layout = typeof LAYOUTS[number];

// One ink per theme, in order of that week's scores. The lead ink doubles as
// readable type over the dark seasonal ground; the other five are for drawing.
export const PALETTES = {
  Solar:   ["#ffba49", "#ff526c", "#32cdce", "#9c89ff", "#f36f27", "#9de99c"],
  Reef:    ["#50ead0", "#519aff", "#ffc55d", "#fa587c", "#348097", "#b699ff"],
  Iris:    ["#cda2ff", "#5987ff", "#fa508d", "#61e5d2", "#ffb962", "#8054b3"],
  Cinder:  ["#ff8566", "#ffc250", "#e53d77", "#56c7ca", "#ff5436", "#8b96ec"],
  Lichen:  ["#d1fb61", "#26c090", "#3da2f7", "#e98ae4", "#ffc280", "#6675d6"],
  Glacier: ["#80dcff", "#bca3ff", "#319fe6", "#f6af4e", "#ec5f90", "#27d4c2"],
} as const;
export type Palette = keyof typeof PALETTES;
export const PALETTE_NAMES = Object.keys(PALETTES) as Palette[];
export type ArtChoice = { layout?: Layout; palette?: Palette };
export type ThemeDetail = { hits: number; frequencies: number[] };
export type Reading = { week: string; headlineCount: number; themes: Record<MoodName, ThemeDetail> };

// Read only aggregate counts. No headline text, names, or URLs enter the SVG.
export function parseReading(data: unknown, week: string): Reading | null {
  const raw = data as { week?: string; headlineCount?: number; themes?: Record<string, { hits: number; top: unknown[] }> };
  const total = raw?.headlineCount;
  if (raw?.week !== week || !total || !Number.isSafeInteger(total) || total < 1) return null;
  const themes = {} as Reading["themes"];
  for (const mood of MOODS) {
    const theme = raw.themes?.[mood];
    if (!theme || !Number.isSafeInteger(theme.hits) || theme.hits < 0 || theme.hits > total || !Array.isArray(theme.top)) return null;
    const frequencies = theme.top.slice(0, 6).map(pair => Array.isArray(pair) ? pair[1] : null);
    if (frequencies.some(count => !Number.isSafeInteger(count) || count < 1 || count > theme.hits)) return null;
    themes[mood] = { hits: theme.hits, frequencies };
  }
  return { week, headlineCount: total, themes };
}

export function choiceFromSearch(search: string): ArtChoice {
  const params = new URLSearchParams(search);
  return {
    layout: LAYOUTS.find(name => name.toLowerCase() === params.get("art")),
    palette: PALETTE_NAMES.find(name => name.toLowerCase() === params.get("palette")),
  };
}

export function writeChoice(url: URL, { layout, palette }: ArtChoice) {
  if (layout) url.searchParams.set("art", layout.toLowerCase());
  else url.searchParams.delete("art");
  if (palette) url.searchParams.set("palette", palette.toLowerCase());
  else url.searchParams.delete("palette");
}

// Each predominant signal has a different grammar. The runner-up and the
// change from the previous week choose between two complementary structures.
const directions: Record<MoodName, [Layout, Layout, Palette]> = {
  tension: ["Eclipse", "Folds", "Cinder"],
  grief: ["Tides", "Eclipse", "Iris"],
  strain: ["Fugue", "Folds", "Solar"],
  hope: ["Bloom", "Transit", "Lichen"],
  unrest: ["Transit", "Fugue", "Solar"],
  nature: ["Tides", "Bloom", "Reef"],
};

export function makeEdition(week: WorldWeek | null, choice: ArtChoice = {}, reading: Reading | null = null) {
  const studies = selectStudies(week);
  if (!week || !studies.length) return null;
  const [first, second] = studies;
  const [quiet, active, mainInk] = directions[first.mood];
  const layout = choice.layout ?? (week.momentum > .2 || week.intensity > .75 ? active : quiet);
  const palette = choice.palette ?? (second && first.score - second.score < .15
    ? directions[second.mood][2] : mainInk);
  const inks = PALETTES[palette];
  const detail = reading?.week === week.week ? reading : null;

  // Compare word frequencies *within* each theme. Scores are normalized by
  // the snapshot script and must not be mistaken for percentages of stories.
  const voices = [...MOODS].sort((a, b) => week.mood[b] - week.mood[a]).map((mood, rank) => {
    const theme = detail?.themes[mood];
    const score = week.mood[mood];
    const rhythm = Array.from({ length: 6 }, (_, i) => theme
      ? Math.sqrt((theme.frequencies[i] ?? 0) / Math.max(1, theme.hits))
      : score * (1 - i * .12));
    return { mood, ink: inks[rank], score, rhythm, hits: theme?.hits };
  });
  return { layout, palette, voices, week, studies, reading: detail };
}

export type Edition = NonNullable<ReturnType<typeof makeEdition>>;
export type Voice = Edition["voices"][number];

// Step by seven across a six-by-six grid: both dimensions change and every
// combination is visited exactly once before repeating.
export function nextChoice({ layout, palette }: Edition): ArtChoice {
  const columns = PALETTE_NAMES.length;
  const k = (LAYOUTS.indexOf(layout) * columns + PALETTE_NAMES.indexOf(palette) + 7) % (LAYOUTS.length * columns);
  return { layout: LAYOUTS[Math.floor(k / columns)], palette: PALETTE_NAMES[k % columns] };
}

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB;

// Keep the Dallas sky and weather intact. Tint the three moving lights, not
// the near-black paper, body type, or weather particles.
export function tintLights(atmosphere: Atmosphere, palette?: Palette): Atmosphere {
  if (!palette) return atmosphere;
  const inks = PALETTES[palette].map(rgb);
  const colors = atmosphere.colors.map((color, i) => i < 2 ? color
    : color.map((c, j) => c * .38 + inks[i - 2][j] * .62) as RGB);
  return { ...atmosphere, colors, theme: { ...atmosphere.theme, accent: inks[0] } };
}
