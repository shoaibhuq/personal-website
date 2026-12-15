export type BlogPost = {
  slug: string;
  category: string;
  title: string;
  summary: string;
  sections: ReadonlyArray<{ heading: string; paragraphs: readonly string[] }>;
};

export const posts: BlogPost[] = [
  {
    slug: "a-website-that-changes-with-the-world",
    category: "Design & engineering",
    title: "A website that changes with the world",
    summary: "Dallas daylight, local weather, and a weekly reading of world news give this site a different atmosphere depending on when you visit.",
    sections: [
      {
        heading: "A background with a clock",
        paragraphs: [
          "The portfolio stays dark, but its background is never quite the same. Dallas daylight sets the exposure, the season sets the underlying palette, and local weather influences how the light moves. A clear night and an overcast afternoon can feel different without moving a single button.",
        ],
      },
      {
        heading: "News as a signal, not a feed",
        paragraphs: [
          "A weekly job reads public news feeds, deduplicates stories, and groups signals into six themes: tension, grief, strain, hope, unrest, and nature. The site gets aggregate scores rather than headlines or article text.",
          "The resulting colors and forms are an interpretation of what the selected feeds covered, not a measurement of how people around the world feel.",
        ],
      },
      {
        heading: "Go back in time",
        paragraphs: [
          "The color swatch in the header opens the atmosphere controls. Pick a past date and time to revisit the sky and the news snapshot available for that moment. Dates before the first recorded week use the calm fallback.",
        ],
      },
    ],
  },
];

export const BELI_PROFILE = "https://beliapp.co/app/sho_";
