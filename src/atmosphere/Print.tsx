import { memo } from "react";
import type { Edition, Voice } from "./edition";

type Part = Voice & { rank: number; drift: number };
const point = (angle: number, radius: number) =>
  `${(480 + Math.cos(angle) * radius).toFixed(2)} ${(320 + Math.sin(angle) * radius).toFixed(2)}`;

function Eclipse({ rank, score, rhythm, drift }: Part) {
  const radius = 236 - rank * 31;
  return <>
    <circle cx="480" cy="320" r={radius} strokeWidth=".9" opacity=".42" />
    {rhythm.map((level, i) => {
      const a = (i + drift + rank * .19) * Math.PI / 3;
      const b = a + .18 + .83 * level;
      const r = radius + Math.sin(a) * 8;
      return <g key={i}>
        <path d={`M${point(a, r)} A${r} ${r} 0 0 1 ${point(b, r)}`} strokeWidth={2 + level * 31} />
        <path d={`M${point(b, r + 3)} L${point(b, r + score * 46)}`} strokeWidth="1.5" />
      </g>;
    })}
  </>;
}

function Folds({ rank, rhythm, score, drift }: Part) {
  const x = 72 + rank * 106;
  const y = 502 - rank * 16;
  return <g transform={`skewY(${drift * 3})`}>
    {rhythm.map((level, i) => {
      const a = x + i * 27;
      const peak = 198 + 248 * level + score * 68;
      const offset = 76 + i * 12;
      const tip = `${a + offset} ${y - peak}`;
      return <g key={i}>
        <path d={`M${a} ${y + i * 8} L${tip} L${a + 18} ${y - 35} Z`}
          fill="currentColor" fillOpacity={.1 + level * .84} strokeWidth={i === 0 ? 2 : .8} />
        <path d={`M${a + 18} ${y - 35} L${a + 50} ${y + 6} L${tip}`} opacity=".5" />
      </g>;
    })}
  </g>;
}

function Tides({ rank, rhythm, score, drift }: Part) {
  return <>{rhythm.map((level, i) => {
    const y = 96 + rank * 71 + i * 8;
    const swell = 54 + level * 155;
    const offset = 21 * drift + rank * 15;
    const curve = `M-24 ${y + 68} C${170 + offset} ${y - swell}, 270 ${y + swell}, 460 ${y + 7}
      S${724 + offset} ${y - swell}, 982 ${y + 26}`;
    return <g key={i}>
      <path d={curve} strokeWidth={i === 0 ? 4 + score * 5 : 1.2} />
      {i === 0 && <path d={`${curve} l0 68 Q750 ${y - 20} 492 ${y + 66} T-24 ${y + 68} Z`}
        fill="currentColor" stroke="none" opacity=".2" />}
    </g>;
  })}</>;
}

function Fugue({ rank, rhythm, score, drift }: Part) {
  const x = 102 + rank * 128;
  const horizon = 370 + 88 * Math.cos(rank * 1.3 + drift);
  return <g transform={`rotate(-9 ${x} ${horizon})`}>
    <line x1={x} x2={x + 132} y1={horizon} y2={horizon} />
    {rhythm.map((level, i) => {
      const h = 24 + level * 259 + 78 * score;
      const a = x + i * 21;
      return <g key={i}>
        <rect x={a} y={horizon - h} width="14" height={h - 8} fill="currentColor" fillOpacity={.14 + level * .72} />
        <rect x={a + 4} y={horizon + 8} width="5" height={h * .46} opacity=".56" />
        <line x1={a + 7} y1={horizon - h - 9} x2={a + 7} y2={horizon - h - 32} strokeWidth="2" />
      </g>;
    })}
  </g>;
}

function Bloom({ rank, rhythm, score, drift }: Part) {
  return <>{rhythm.map((level, i) => {
    const a = rank * Math.PI / 3 + i * .155 + drift;
    const reach = 100 + score * 62 + level * 161;
    const tip = point(a, reach);
    return <g key={i}>
      <path d={`M480 320 Q${point(a - .57, reach * .7)} ${tip} Q${point(a + .27, reach * .53)} 480 320 Z`}
        strokeWidth={i === 0 ? 2.8 : 1} fill="currentColor" fillOpacity={.08 + .21 * level} />
      <path d={`M${point(a, reach + 10)} L${point(a, reach + 19)}`} strokeWidth="3" />
    </g>;
  })}</>;
}

function Transit({ rank, rhythm, score, drift }: Part) {
  const y = rank * 58 + 166;
  const nodes = rhythm.map((level, i) => ({
    x: 115 + i * 143 + 37 * Math.sin(i + rank * .64),
    y: y + 108 * Math.cos(i * 1.6 + rank * .74 + drift),
    r: 3 + level * 33,
  }));
  return <>
    <polyline points={nodes.map(({ x, y }) => `${x},${y}`).join(" ")} strokeWidth={.7 + 2 * score} opacity=".66" />
    {nodes.map(({ x, y, r }, i) => <g key={i}>
      <circle cx={x} cy={y} r={r} fill="currentColor" fillOpacity={.28 + .58 * score} />
      <circle cx={x} cy={y} r={r + 8} strokeDasharray={i % 2 ? "2 4" : undefined} />
    </g>)}
  </>;
}

const prints = { Eclipse, Folds, Tides, Fugue, Bloom, Transit };

// The same six voices and six-term rhythm are arranged differently in
// each print. SVG stays sharp without a second render loop or a GPU.
export default memo(function Print({ edition }: { edition: Edition }) {
  const Part = prints[edition.layout];
  return <svg viewBox="0 0 960 640" className="weekly-print" aria-hidden="true"
    data-layout={edition.layout} data-palette={edition.palette} fill="none" stroke="currentColor">
    {edition.voices.map((voice, rank) => voice.score > 0 &&
      <g key={voice.mood} color={voice.ink} opacity={.42 + voice.score * .58} data-voice={voice.mood}>
        <Part {...voice} rank={rank} drift={edition.week.momentum + edition.week.focus} />
      </g>)}
  </svg>;
});
