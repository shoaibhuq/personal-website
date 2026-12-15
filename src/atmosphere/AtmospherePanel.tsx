import { useEffect, useId, useRef, useState } from "react";
import { Clock3, Link2, Palette, X } from "lucide-react";
import { describeWeather, weekColor } from "./compose";
import { STUDIES } from "./artStudies";
import ArtStudio from "./ArtStudio";
import { writeChoice } from "./edition";
import { useAtmosphere } from "./context";
import { fromLocal, localDate, localParts, LOCATION, seasonLabel } from "./sky";

const PHASES = { night: "night", dawn: "dawn", morning: "morning", afternoon: "afternoon", dusk: "dusk", evening: "evening" };
const css = (color: number[]) => `rgb(${color.map(value => Math.round(value * 255)).join(" ")})`;
const formatWeek = (week: string) =>
  new Date(week + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** Shows what the painting is reading and lets visitors revisit any moment. */
export default function AtmospherePanel() {
  const { at, live, season, seasonProgress, light, weather, week, weeks, visit, atmosphere, edition, choice } = useAtmosphere();
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const explore = () => { setOpen(false); setViewing(true); };
  const [copied, setCopied] = useState(false);
  const panel = useId();
  const root = useRef<HTMLDivElement>(null);
  const parts = localParts(at);
  const [day, setDay] = useState(localDate(at));
  const [time, setTime] = useState(`${parts.hour}:${parts.minute}`);
  const today = localDate(new Date());

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent | PointerEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !root.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", close);
    window.addEventListener("pointerdown", close);
    return () => {
      window.removeEventListener("keydown", close);
      window.removeEventListener("pointerdown", close);
    };
  }, [open]);

  const studies = edition?.studies ?? [];
  const conditions = describeWeather(weather, light.night);
  const moment = at.toLocaleString("en-US", {
    timeZone: LOCATION.timeZone, month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
  });

  function go(event: React.FormEvent) {
    event.preventDefault();
    if (!day) return;
    const next = fromLocal(day, time || "12:00");
    visit(next.getTime() > Date.now() ? null : next);
  }

  return (
    <div className="atmosphere" ref={root}>
      {edition && <button type="button" className="art-launch" ref={launcher}
        aria-label="Explore artwork" aria-haspopup="dialog" onClick={explore}>
        <Palette aria-hidden size={16} /> <span>Art</span>
      </button>}
      {viewing && edition && <ArtStudio edition={edition} onClose={() => {
        setViewing(false);
        launcher.current?.focus();
      }} />}
      <button type="button" className="atmosphere-toggle" aria-label={`Atmosphere: ${live ? conditions ?? seasonLabel(season, seasonProgress) : moment}`}
        aria-expanded={open} aria-controls={panel}
        onClick={() => {
          setDay(localDate(at));
          setTime(`${parts.hour}:${parts.minute}`);
          setOpen(!open);
        }}>
        <span className="atmosphere-swatch" aria-hidden="true">
          {atmosphere.colors.slice(2).map((color, i) => <i key={i} style={{ background: css(color) }} />)}
        </span>
        {!live && <Clock3 size={14} aria-hidden="true" />}
        <span className="atmosphere-label">{live ? conditions ?? seasonLabel(season, seasonProgress) : moment}</span>
      </button>
      {open && (
        <div id={panel} className="atmosphere-panel" role="region" aria-label="Atmosphere">
          <div className="atmosphere-head">
            <p className="eyebrow">{live ? "Right now in " + LOCATION.name : "Revisiting " + moment}</p>
            <button type="button" aria-label="Close" onClick={() => setOpen(false)}><X size={16} /></button>
          </div>
          <dl>
            <div><dt>Sky</dt><dd>{conditions ?? "Weather unavailable"}</dd></div>
            <div><dt>Season</dt><dd>{seasonLabel(season, seasonProgress)}, {PHASES[light.phase]}</dd></div>
            <div><dt>World</dt><dd>{week ? `Week of ${formatWeek(week.week)}` : "No reading yet"}</dd></div>
          </dl>
          <p className="atmosphere-note">
            The light trails follow {LOCATION.name}’s weather, season and time of day.
            {edition ? "The week’s headline themes shape the print." : "No strong headline signal for this date."}
          </p>

          {studies.length > 0 && (
            <div className="atmosphere-art-reference">
              <p className="eyebrow">Art studies</p>
              <button type="button" className="text-link" onClick={explore}>
                {edition?.layout} / {edition?.palette} · Change artwork
              </button>
              <ul>{studies.map(({ mood }) => {
                const { title, reference, form } = STUDIES[mood];
                return <li key={mood}><strong>{title}</strong> <span>· {form}</span>
                  <a href={reference.url} target="_blank" rel="noreferrer">{reference.artist}, <cite>{reference.work}</cite></a>
                </li>;
              })}</ul>
            </div>
          )}

          <form className="atmosphere-visit" onSubmit={go}>
            <label>
              <span>Visit another day</span>
              <input type="date" value={day} min="1940-01-01" max={today} required
                onChange={event => setDay(event.target.value)} />
            </label>
            <label>
              <span>Time</span>
              <input type="time" value={time} onChange={event => setTime(event.target.value)} />
            </label>
            <button type="submit" className="primary-action">Go</button>
          </form>

          {weeks.length > 0 && (
            <div className="atmosphere-weeks" role="group" aria-label="Recorded weeks">
              {weeks.map(item => (
                <button key={item.week} type="button" title={`Week of ${formatWeek(item.week)}`}
                  aria-label={`Week of ${formatWeek(item.week)}`} aria-current={item.week === week?.week ? "true" : undefined}
                  style={{ background: css(weekColor(item)) }}
                  onClick={() => {
                    const midweek = new Date(Date.parse(item.week + "T12:00:00Z") + 2 * 86_400_000);
                    const target = fromLocal(localDate(midweek), "13:00");
                    visit(target.getTime() > Date.now() ? null : target);
                  }} />
              ))}
            </div>
          )}

          <div className="atmosphere-actions">
            {!live && <button type="button" className="text-link" onClick={() => visit(null)}>Back to now</button>}
            <button type="button" className="text-link" onClick={() => {
              // Navigating between pages drops the query, so rebuild it from the moment shown.
              const link = new URL(window.location.href);
              writeChoice(link, choice);
              if (live) link.searchParams.delete("at");
              else link.searchParams.set("at", `${localDate(at)}T${parts.hour}:${parts.minute}`);
              navigator.clipboard?.writeText(link.href).then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1800);
              });
            }}>
              <Link2 size={14} /> {copied ? "Copied" : "Copy link to this moment"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
