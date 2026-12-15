import WorldArt from "./WorldArt";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Weather } from "../../api/weather";
import ArtCanvas from "./ArtCanvas";
import WeatherLayer from "./WeatherLayer";
import { compose, type RGB } from "./compose";
import { AtmosphereContext, momentFromSearch, type AtmosphereState } from "./context";
import { fromLocal, lightAt, localDate, localParts, seasonAt } from "./sky";
import { choiceFromSearch, makeEdition, parseReading, tintLights, writeChoice, type ArtChoice, type Reading } from "./edition";
import { loadWorld, weeksUntil, type WorldWeek } from "./world";

const MINUTE = 60_000;
const rgb = (color: RGB) => color.map(value => Math.round(Math.min(1, Math.max(0, value)) * 255)).join(" ");

function initialMoment() {
  const moment = momentFromSearch(window.location.search);
  if (!moment) return null;
  const date = fromLocal(moment.day, moment.time ?? localParts(new Date()).hour + ":00");
  return Number.isNaN(date.getTime()) || date.getTime() > Date.now() ? null : date;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

export default function AtmosphereProvider({ children }: { children: ReactNode }) {
  const [pinned, setPinned] = useState<Date | null>(initialMoment);
  const [now, setNow] = useState(() => new Date());
  const [weeks, setWeeks] = useState<WorldWeek[]>([]);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [choice, setChoice] = useState<ArtChoice>(() => choiceFromSearch(window.location.search));
  const [reading, setReading] = useState<Reading | null>(null);
  const still = useReducedMotion();
  const at = pinned ?? now;
  const live = pinned === null;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), MINUTE);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadWorld(controller.signal).then(setWeeks, () => {});
    return () => controller.abort();
  }, []);

  // Weather for the hour shown: refreshed every 15 minutes when live.
  const hour = Math.floor((live ? Math.floor(now.getTime() / (15 * MINUTE)) * 15 * MINUTE : at.getTime()) / 3_600_000);
  const atParam = live ? "" : `?at=${new Date(Math.round(at.getTime() / 3_600_000) * 3_600_000).toISOString()}`;
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/weather${atParam}`, { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then((data: Weather | null) => setWeather(data && typeof data.condition === "string" ? data : null))
      .catch(error => { if (error.name !== "AbortError") setWeather(null); });
    return () => controller.abort();
  }, [atParam, hour]);

  const day = localDate(at);
  const history = useMemo(() => weeksUntil(weeks, day), [weeks, day]);
  const week = history.at(-1) ?? null;
  // Load just the selected week's local counts. The compact index alone is
  // sufficient for a complete artwork if the detail file is missing or late.
  const weekId = week?.week;
  useEffect(() => {
    if (!weekId) return;
    const controller = new AbortController();
    fetch(`/world/${weekId}.json`, { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!controller.signal.aborted) setReading(parseReading(data, weekId));
      })
      .catch(() => { if (!controller.signal.aborted) setReading(null); });
    return () => controller.abort();
  }, [weekId]);

  const edition = useMemo(() => makeEdition(week, choice, reading), [week, choice, reading]);
  const { season, progress } = seasonAt(at);
  const light = lightAt(at);
  // Light changes slowly; recomposing every ten minutes is plenty.
  const lightStep = Math.round(at.getTime() / (10 * MINUTE));
  const atmosphere = useMemo(
    () => tintLights(compose({ season, progress, light, weather, week, history }), edition?.palette),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- light and season follow lightStep
    [lightStep, weather, week, history, edition?.palette],
  );

  useEffect(() => {
    const root = document.documentElement;
    const { theme, colors } = atmosphere;
    root.style.setProperty("--ink", rgb(theme.ink));
    root.style.setProperty("--ink-soft", rgb(theme.inkSoft));
    root.style.setProperty("--paper", rgb(theme.paper));
    root.style.setProperty("--accent", rgb(theme.accent));
    root.style.setProperty("--glow", rgb(theme.glow));
    colors.forEach((color, i) => root.style.setProperty(`--sky-${i}`, rgb(color)));
    root.dataset.theme = theme.dark ? "dark" : "light";
    root.style.colorScheme = theme.dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", `rgb(${rgb(colors[0]).replaceAll(" ", ",")})`);
  }, [atmosphere]);

  const state: AtmosphereState = {
    atmosphere, at, live, season, seasonProgress: progress, light, weather, week, weeks,
    edition, choice,
    choose: next => {
      setChoice(next);
      const url = new URL(window.location.href);
      writeChoice(url, next);
      window.history.replaceState(window.history.state, "", url);
    },
    visit: next => {
      setPinned(next);
      const url = new URL(window.location.href);
      if (next) {
        const parts = localParts(next);
        url.searchParams.set("at", `${localDate(next)}T${parts.hour}:${parts.minute}`);
      } else {
        url.searchParams.delete("at");
      }
      window.history.replaceState(window.history.state, "", url);
    },
  };

  return (
    <AtmosphereContext.Provider value={state}>
      <ArtCanvas atmosphere={atmosphere} still={still} />
      <WorldArt edition={edition} still={still} />
      {!still && <WeatherLayer atmosphere={atmosphere} />}
      {children}
    </AtmosphereContext.Provider>
  );
}
