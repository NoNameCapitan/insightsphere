// Recently viewed places: a short trail in this browser, like the "recent"
// list in map apps. Stored as small snapshots so the home page can show it
// without loading the whole catalogue. Local data is untrusted: anything that
// does not look like a snapshot is dropped on read.

import type { PlaceCategory } from "@/lib/types";

export const RECENT_PLACES_KEY = "vetnear:recent-places";
export const RECENT_PLACES_LIMIT = 6;
const CHANGE_EVENT = "vetnear:recent-places-changed";

export interface RecentPlace {
  id: string;
  slug: string;
  name: string;
  category: PlaceCategory;
  address: string;
  viewedAt: string;
}

function isRecentPlace(value: unknown): value is RecentPlace {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return ["id", "slug", "name", "category", "address", "viewedAt"].every((key) => typeof v[key] === "string")
    && (v.id as string).length > 0 && (v.id as string).length <= 200 && (v.name as string).length <= 300;
}

/** Pure: newest first, no duplicates, capped. */
export function withRecent(list: RecentPlace[], entry: RecentPlace, limit = RECENT_PLACES_LIMIT): RecentPlace[] {
  return [entry, ...list.filter((item) => item.id !== entry.id)].slice(0, limit);
}

export function parseRecentPlaces(raw: string | null): RecentPlace[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isRecentPlace).slice(0, RECENT_PLACES_LIMIT) : [];
  } catch {
    return [];
  }
}

export function getRecentPlaces(): RecentPlace[] {
  if (typeof window === "undefined") return [];
  try { return parseRecentPlaces(localStorage.getItem(RECENT_PLACES_KEY)); }
  catch { return []; }
}

function persist(list: RecentPlace[]): void {
  try {
    localStorage.setItem(RECENT_PLACES_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch { /* storage full or disabled: the trail is a convenience, never an error */ }
}

export function recordRecentPlace(place: Omit<RecentPlace, "viewedAt">, now = new Date()): void {
  if (typeof window === "undefined" || !place.id) return;
  persist(withRecent(getRecentPlaces(), { ...place, viewedAt: now.toISOString() }));
}

export function clearRecentPlaces(): void {
  if (typeof window === "undefined") return;
  persist([]);
}

export function onRecentPlacesChange(listener: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => { window.removeEventListener(CHANGE_EVENT, listener); window.removeEventListener("storage", listener); };
}
