// Rough time on the road (1.67). We have no routing service, so this is an
// estimate from the straight-line distance: a city detour factor and an
// average speed for the hour. The interface always prints it with "≈" and
// never uses it to promise anything about the clinic. Pure, server-safe.
import type { TravelMode } from "@/lib/maps";

interface Profile {
  /** Streets are longer than a straight line. */
  detour: number;
  /** Average door-to-door speed, km/h. */
  kmh: number;
  /** Minutes lost before moving: parking, waiting for a stop. */
  overhead: number;
}

const DAY: Record<TravelMode, Profile> = {
  driving: { detour: 1.3, kmh: 22, overhead: 3 },
  transit: { detour: 1.35, kmh: 15, overhead: 8 },
  walking: { detour: 1.25, kmh: 4.8, overhead: 0 },
};

/** Late evening and night: emptier roads, rarer public transport. */
const NIGHT: Record<TravelMode, Profile> = {
  driving: { detour: 1.3, kmh: 32, overhead: 2 },
  transit: { detour: 1.35, kmh: 13, overhead: 15 },
  walking: { detour: 1.25, kmh: 4.5, overhead: 0 },
};

/** 1.70: shelters stand outside the city. Past these road kilometres a car moves at highway pace. */
const CITY_KM = 12;
const HIGHWAY_KMH = 55;
/** Suburban buses run by timetable: past this road distance an average would be fiction. */
const TRANSIT_MAX_KM = 30;

const kyivHour = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Kyiv", hour: "2-digit", hourCycle: "h23" });

/** 22:00–05:59 in Kyiv. */
export function isKyivNight(now: Date): boolean {
  const hour = Number(kyivHour.format(now));
  return hour >= 22 || hour < 6;
}

/** Public transport in Kyiv does not run after midnight; we do not invent a time for it. */
function transitRunning(now: Date): boolean {
  const hour = Number(kyivHour.format(now));
  return !(hour >= 0 && hour < 6);
}

/**
 * Whole minutes, or null when the distance is unknown or a time would be fiction.
 * `now` null means "time not known yet" (server render): the daytime profile.
 */
export function travelMinutes(meters: number | null | undefined, mode: TravelMode, now: Date | null = new Date()): number | null {
  if (meters == null || !Number.isFinite(meters) || meters < 0) return null;
  if (now && mode === "transit" && !transitRunning(now)) return null;
  const p = (now && isKyivNight(now) ? NIGHT : DAY)[mode];
  const km = (meters / 1000) * p.detour;
  if (mode === "transit" && km > TRANSIT_MAX_KM) return null;
  const beyond = mode === "driving" ? Math.max(0, km - CITY_KM) : 0;
  const raw = ((km - beyond) / p.kmh + beyond / HIGHWAY_KMH) * 60 + p.overhead;
  const minutes = Math.max(1, Math.round(raw));
  // Under a quarter of an hour the minute matters; beyond it, pretend precision does not help.
  return minutes < 15 ? minutes : Math.round(minutes / 5) * 5;
}

const MODE_WORD: Record<TravelMode, string> = { driving: "авто", transit: "транспортом", walking: "пішки" };

/** "≈ 12 хв авто", "≈ 1 год 5 хв пішки". */
export function formatTravel(minutes: number | null, mode: TravelMode): string | null {
  if (minutes == null) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const time = hours ? `${hours} год${rest ? ` ${rest} хв` : ""}` : `${minutes} хв`;
  return `≈\u00a0${time} ${MODE_WORD[mode]}`;
}

/** One sentence for a legend, so cards need not repeat it. */
export const TRAVEL_NOTE = "Час у дорозі орієнтовний: рахуємо за відстанню, без заторів і перекриттів.";
