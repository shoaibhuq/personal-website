import { useEffect, useRef } from "react";
import { AudioLines, Flower2, FoldVertical, Orbit, Shuffle, Waypoints, Waves, X } from "lucide-react";
import { Artwork } from "./WorldArt";
import { useAtmosphere } from "./context";
import { LAYOUTS, nextChoice, PALETTE_NAMES, PALETTES, type Edition } from "./edition";

const icons = { Eclipse: Orbit, Folds: FoldVertical, Tides: Waves, Fugue: AudioLines, Bloom: Flower2, Transit: Waypoints };
const marks = {
  Eclipse: "the length of each arc",
  Folds: "the height of each fold",
  Tides: "the swell of each contour",
  Fugue: "the height of each column",
  Bloom: "the reach of each petal",
  Transit: "the size of each node",
};

export default function ArtStudio({ edition, onClose }: { edition: Edition; onClose: () => void }) {
  const { choice, choose } = useAtmosphere();
  const viewer = useRef<HTMLDialogElement>(null);
  const { voices, layout, palette, week, reading, studies } = edition;
  const automatic = !choice.layout && !choice.palette;
  const date = new Date(week.week + "T12:00:00Z").toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
  });
  useEffect(() => {
    viewer.current?.showModal();
  }, []);

  return (
    <dialog className="art-studio" ref={viewer} aria-label="World art studio" onClose={onClose}>
      <header>
        <div><strong>World studies</strong><span>Week of {date}</span></div>
        <button type="button" aria-label="Close artwork" onClick={() => viewer.current?.close()}>
          <X size={21} aria-hidden />
        </button>
      </header>
      <div className="studio-layout">
        <figure>
          <Artwork edition={edition} />
          <figcaption>
            <span>{studies.map(study => study.mood).join(" + ")}</span>
            <span aria-live="polite">{layout} / {palette}</span>
          </figcaption>
        </figure>
        <div className="studio-controls">
          <div className="studio-actions">
            <button type="button" aria-pressed={automatic} onClick={() => choose({})}>Follow the week</button>
            <button type="button" onClick={() => choose(nextChoice(edition))}>
              <Shuffle size={15} aria-hidden /> Remix
            </button>
          </div>
          <fieldset>
            <legend>Composition</legend>
            <div className="layout-options">
              {LAYOUTS.map(name => {
                const Icon = icons[name];
                return <button type="button" key={name} aria-pressed={layout === name}
                  onClick={() => choose({ ...choice, layout: name })}>
                  <Icon size={17} aria-hidden /> {name}
                </button>;
              })}
            </div>
          </fieldset>
          <fieldset>
            <legend>Palette <span>{palette}</span></legend>
            <div className="palette-options">
              {PALETTE_NAMES.map(name =>
                <button type="button" key={name} title={name} aria-label={name} aria-pressed={palette === name}
                  onClick={() => choose({ ...choice, palette: name })}>
                  {PALETTES[name].map(ink => <i key={ink} style={{ background: ink }} />)}
                </button>)}
            </div>
          </fieldset>
          <section aria-label="Reading this artwork">
            <h2>{reading ? `${reading.headlineCount} headlines` : "Weekly signals"}</h2>
            <p>Each color represents one theme. The strongest two add the overlaid shapes.
              {reading && ` How often a theme’s top words appeared sets ${marks[layout]}.`}</p>
            <dl>
              {voices.map(({ mood, hits, ink }) =>
                <div key={mood}>
                  <dt><i style={{ background: ink }} />{mood}</dt>
                  {hits !== undefined && <dd>{hits}</dd>}
                </div>)}
            </dl>
            {reading && <p>Counts overlap. Themes are ranked by normalized scores, not raw totals.</p>}
          </section>
        </div>
      </div>
    </dialog>
  );
}
