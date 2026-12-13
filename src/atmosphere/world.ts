/**
 * Weekly readings of the world's mood, written by scripts/world-snapshot.mjs
 * into public/world/. Only scores are stored, never headlines.
 */
export const MOODS = ["tension", "grief", "strain", "hope", "unrest", "nature"] as const;
export type MoodName = (typeof MOODS)[number];
export type Mood = Record<MoodName, number>;

export type WorldWeek = {
  week: string;
  mood: Mood;
  focus: number;
  intensity: number;
  momentum: number;
};

export const CALM: WorldWeek = {
  week: "",
  mood: { tension: 0.2, grief: 0.15, strain: 0.2, hope: 0.3, unrest: 0.15, nature: 0.1 },
  focus: 0,
  intensity: 0.25,
  momentum: 0,
};

const unit = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(1, Math.max(0, number)) : 0;
};

/** Validates the index loosely so a malformed file can't break the page. */
export function parseWorldIndex(data: unknown): WorldWeek[] {
  const weeks = (data as { weeks?: unknown })?.weeks;
  if (!Array.isArray(weeks)) return [];
  return weeks
    .filter((week): week is WorldWeek =>
      typeof week?.week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(week.week) && typeof week.mood === "object")
    .map(week => ({
      week: week.week,
      mood: Object.fromEntries(MOODS.map(name => [name, unit(week.mood[name])])) as Mood,
      focus: unit(week.focus),
      intensity: unit(week.intensity),
      momentum: Math.max(-1, Math.min(1, Number(week.momentum) || 0)),
    }))
    .sort((a, b) => a.week.localeCompare(b.week));
}

/** The weeks on or before `day` (YYYY-MM-DD), most recent last. */
export function weeksUntil(weeks: WorldWeek[], day: string) {
  return weeks.filter(week => week.week <= day);
}

export async function loadWorld(signal?: AbortSignal) {
  const response = await fetch("/world/index.json", { signal });
  if (!response.ok) throw new Error(`World index: ${response.status}`);
  return parseWorldIndex(await response.json());
}
