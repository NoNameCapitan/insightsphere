import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { trustStatus } from "@/lib/data/freshness";
import { placeAddressLine } from "@/lib/places/contactCard";
import { BASIS_LABEL, urgentGroups } from "@/lib/urgent/priority";
import type { Place, PlaceWithDistance } from "@/lib/types";

/**
 * 1.67 · «Телефони без мережі» for every city the reader opened: the first
 * 20 numbers of the urgent order, kept on the device for the offline page.
 *
 * Built with no clock (`live: false`): a schedule that is open at the moment
 * of saving would be wrong by the time the list is read, so only reasons that
 * do not depend on the hour can lift a clinic. Public place data only.
 */
export const CITY_BOOK_KEY = "vetnear:offline-cities";
export const CITY_BOOK_SIZE = 20;
const CITIES_KEPT = 3;
const REFRESH_MS = 6 * 60 * 60 * 1000;

export interface CityBookEntry {
  id: string;
  name: string;
  phone: string;
  address: string;
  /** Why it is listed this high, in the card's own words; never "приймає". */
  note: string;
  priority: boolean;
  municipal: boolean;
}

export interface CityBook {
  cityId: string;
  cityName: string;
  savedAt: string;
  entries: CityBookEntry[];
}

export function buildCityBook(city: { id: string; name: string }, places: Place[], now = new Date()): CityBook | null {
  const listed = places
    .filter((place) => isSearchablePublicPlace(place) && !isDemoPlace(place) && place.openSourceCheck?.outcome !== "not_found")
    .map((place): PlaceWithDistance => ({ ...place, distanceMeters: null }));
  const groups = urgentGroups(listed, { now, live: false });
  const entries = [...groups.priority, ...groups.others].slice(0, CITY_BOOK_SIZE).map(({ place, standing }) => ({
    id: place.id,
    name: place.name,
    phone: (place.phone ?? "").trim(),
    address: placeAddressLine(place) ?? "",
    note: standing.basis ? BASIS_LABEL[standing.basis] : trustStatus(place, now).label,
    priority: Boolean(standing.basis),
    municipal: standing.municipal,
  }));
  return entries.length ? { cityId: city.id, cityName: city.name, savedAt: now.toISOString(), entries } : null;
}

function isCityBook(value: unknown): value is CityBook {
  const book = value as CityBook | null;
  return Boolean(book) && typeof book!.cityId === "string" && typeof book!.cityName === "string"
    && typeof book!.savedAt === "string" && Array.isArray(book!.entries);
}

function storage(): Storage | null {
  try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; }
}

/** Most recent first; an unreadable store reads as empty. */
export function readCityBooks(store: Storage | null = storage()): CityBook[] {
  try {
    const parsed: unknown = JSON.parse(store?.getItem(CITY_BOOK_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isCityBook) : [];
  } catch {
    return [];
  }
}

export function storeCityBook(book: CityBook, store: Storage | null = storage()): void {
  try {
    const rest = readCityBooks(store).filter((saved) => saved.cityId !== book.cityId);
    store?.setItem(CITY_BOOK_KEY, JSON.stringify([book, ...rest].slice(0, CITIES_KEPT)));
  } catch {
    /* private mode or a full store: the offline page keeps its built-in Kyiv book */
  }
}

export function cityBookStale(books: CityBook[], cityId: string, now = new Date()): boolean {
  const saved = books.find((book) => book.cityId === cityId);
  return !saved || !(now.getTime() - Date.parse(saved.savedAt) < REFRESH_MS);
}
