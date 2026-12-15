import { MOODS, type MoodName, type WorldWeek } from "./world";

const kandinsky = { artist: "Vasily Kandinsky", work: "Composition 8", url: "https://www.guggenheim.org/artwork/1924" };
const seurat = { artist: "Georges Seurat", work: "A Sunday on La Grande Jatte", url: "https://archive.artic.edu/seurat/seurat_themes.html" };
const wave = { artist: "Katsushika Hokusai", work: "Under the Wave off Kanagawa", url: "https://www.metmuseum.org/art/collection/search/56353" };
const wheat = { artist: "Vincent van Gogh", work: "Wheat Field with Cypresses", url: "https://www.metmuseum.org/art/collection/search/436535" };

// A local art library: studies reinterpret formal features, not the images or subjects.
export const STUDIES = {
  tension: { title: "Fractured orbit", reference: kandinsky, form: "Interrupted diagonals and off-center circles", hue: 356 },
  grief: { title: "Passing shadow", reference: wheat, form: "Low, curved bands and softened edges", hue: 258 },
  strain: { title: "Compression", reference: kandinsky, form: "Narrowing stacks of parallel lines", hue: 38 },
  hope: { title: "Opening light", reference: seurat, form: "A rising arc of points that opens outward", hue: 157 },
  unrest: { title: "Assembly", reference: seurat, form: "Separate fields of points that crowd together", hue: 21 },
  nature: { title: "Tidal contour", reference: wave, form: "Nested crests and a curling edge", hue: 191 },
} satisfies Record<MoodName, { title: string; reference: typeof wave; form: string; hue: number }>;

export type ArtStudy = { mood: MoodName; score: number; seed: number; intensity: number };

function seedFor(text: string) {
  let seed = 2166136261;
  for (const c of text) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  return seed >>> 0;
}

export function selectStudies(week: WorldWeek | null): ArtStudy[] {
  if (!week?.week) return [];
  // The classifier's six scores select geometry. No headlines are sent to an art service.
  return MOODS.map(mood => ({ mood, score: week.mood[mood], seed: seedFor(week.week + mood), intensity: week.intensity }))
    .filter(entry => Number.isFinite(entry.score) && entry.score >= 0.28)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);
}

export function randomStudy(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
