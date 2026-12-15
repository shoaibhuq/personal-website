import { createContext, useContext } from "react";
import type { Weather } from "../../api/weather";
import type { Atmosphere } from "./compose";
import type { Light, Season } from "./sky";
import type { ArtChoice, Edition } from "./edition";
import type { WorldWeek } from "./world";

export type AtmosphereState = {
  atmosphere: Atmosphere;
  edition: Edition | null;
  choice: ArtChoice;
  choose: (next: ArtChoice) => void;
  /** The moment being shown; `live` follows the clock. */
  at: Date;
  live: boolean;
  season: Season;
  seasonProgress: number;
  light: Light;
  weather: Weather | null;
  week: WorldWeek | null;
  weeks: WorldWeek[];
  visit: (at: Date | null) => void;
};

export const AtmosphereContext = createContext<AtmosphereState | null>(null);

export function useAtmosphere() {
  const state = useContext(AtmosphereContext);
  if (!state) throw new Error("useAtmosphere needs an AtmosphereProvider");
  return state;
}

/** Reads ?at=YYYY-MM-DD or ?at=YYYY-MM-DDTHH:MM (Dallas time) from a query string. */
export function momentFromSearch(search: string) {
  const at = new URLSearchParams(search).get("at");
  const match = at?.match(/^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?$/);
  return match ? { day: match[1], time: match[2] } : null;
}
