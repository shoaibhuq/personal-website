import { memo, useId } from "react";
import { randomStudy, type ArtStudy } from "./artStudies";
import Print from "./Print";
import type { Edition } from "./edition";
import "./artStudio.css";

const times = <T,>(length: number, render: (index: number) => T) =>
  Array.from({ length }, (_, index) => render(index));

function Study({ study, ink, accent }: { study: ArtStudy; ink: string; accent: string }) {
  const { mood, score, intensity, seed } = study;
  const id = useId();
  const random = randomStudy(seed);
  const offset = (random() - 0.5) * 42;
  const count = Math.round(5 + score * 10);
  let forms;

  switch (mood) {
    case "tension":
      forms = <>
        <circle cx="615" cy="251" r="147" strokeOpacity=".42" strokeDasharray="236 86 142 52" transform="rotate(-32 615 251)" />
        <circle cx="615" cy="251" r="165" strokeOpacity=".24" strokeDasharray="428 608" transform="rotate(16 615 251)" />
        {times(count, i => {
          const x = 235 + i * 32 + random() * 34;
          const y = 533 - i * 18 + random() * 88;
          const kink = 22 + random() * 26;
          return <path key={i} d={`M ${x} ${y} l 129 -155 ${kink} 12 112 -119 m 16 -20 l 36 -45`}
            stroke={i % 4 === 0 ? accent : ink} strokeWidth={i % 4 === 0 ? 3 : 1.25} strokeOpacity={0.42 + random() * 0.45} />;
        })}
        <path d="M442 395 L754 172 L696 306 Z" fill={ink} fillOpacity=".12" strokeOpacity=".35" />
      </>;
      break;
    case "grief":
      forms = times(count, i => {
        const y = 172 + i * 21;
        return <path key={i} d={`M 180 ${y + 120} C 398 ${y + 166}, 437 ${y - 106}, 620 ${y + 9} S 804 ${y + 95}, 934 ${y - 33}`}
          strokeWidth={i % 4 === 0 ? 11 : 1.3} strokeOpacity={i % 4 === 0 ? .15 : .64} />;
      });
      break;
    case "strain":
      forms = times(count + 4, i => {
        const x = 296 + i * 32;
        const y = 114 + i * (22 - score * 11);
        return <rect key={i} x={x} y={y} width={15 + i * 0.52} height={405 - i * 11} transform={`rotate(30 ${x} ${y})`}
          fill={ink} fillOpacity={i % 3 === 0 ? .23 : .04} strokeOpacity={.35 + (i % 3) * .2} />;
      });
      break;
    case "hope":
    case "unrest": {
      const opening = mood === "hope";
      forms = <>
        {opening && <path d="M 272 475 Q 640 30, 903 266" stroke={accent} strokeOpacity=".46" />}
        {times(count * 8, i => {
          const spread = random();
          const t = random();
          const x = opening ? 295 + t * 620 : 500 + Math.cos(i * 2.4) * (155 + spread * 230);
          const y = opening ? 464 - Math.sin(t * Math.PI * .82) * 300 + (spread - .5) * (40 + t * 170)
            : 275 + Math.sin(i * 2.4) * (65 + spread * 176) + Math.sin(x * .021) * 36;
          return <circle key={i} cx={x} cy={y} r={1.2 + random() * (i % 9 === 0 ? 6 : 3)}
            fill={i % 7 === 0 ? accent : ink} opacity={.35 + random() * .65} stroke="none" />;
        })}
      </>;
      break;
    }
    case "nature":
      forms = times(count + 2, i => {
        const y = i * 15;
        return <path key={i} d={`M 151 ${463 + y} C 408 ${491 + y}, 422 ${90 + y}, 685 ${138 + y}
          C 814 ${157 + y}, 808 ${297 + y}, 704 ${288 + y} C 650 ${282 + y}, 659 ${240 + y}, 713 ${243 + y}
          M 718 ${322 + y} Q 832 ${392 + y}, 956 ${269 + y}`}
          stroke={i % 4 === 0 ? accent : ink} strokeWidth={i % 4 === 0 ? 3 : 1.5} strokeOpacity=".68" />;
      });
      break;
  }

  return <svg className="world-art-study" viewBox="0 0 960 640" preserveAspectRatio="xMidYMid meet"
    data-study={mood} aria-hidden="true">
    <defs>
      <radialGradient id={id} cx="66%" cy="44%">
        <stop offset="0" stopColor="white" />
        <stop offset=".65" stopColor="white" stopOpacity=".8" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </radialGradient>
      <mask id={id + "-mask"} maskUnits="userSpaceOnUse" x="0" y="0" width="960" height="640">
        <rect width="960" height="640" fill={`url(#${id})`} />
      </mask>
    </defs>
    <g mask={`url(#${id}-mask)`} opacity={.6 + intensity * .32}>
      <g transform={`translate(${offset} 0)`} fill="none" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
        {forms}
      </g>
    </g>
  </svg>;
}

// The print is shared by the page, the thumbnail and the full-size viewer.
// The two strongest signals supply an additional figurative vocabulary.
export const Artwork = memo(function Artwork({ edition }: { edition: Edition }) {
  return <div className="weekly-artwork" aria-hidden="true">
    <Print edition={edition} />
    {edition.studies.map((study, i) =>
      <Study key={study.seed} study={study} ink={edition.voices[i].ink} accent={edition.voices[i + 2].ink} />)}
  </div>;
});

export default function WorldArt({ edition, still }: { edition: Edition | null; still: boolean }) {
  if (!edition) return null;
  return <div className="world-art" aria-hidden="true" data-still={still || undefined}>
    <div className="world-art-plate" key={edition.week.week + edition.layout + edition.palette}>
      <Artwork edition={edition} />
    </div>
  </div>;
}
