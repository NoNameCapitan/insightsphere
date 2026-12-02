// Per-tab, one-shot navigation memory. Only directory controls; never GPS, pet IDs,
// unknown query parameters or the shelter fragment. A user-entered search term
// remains in this tab only, bounded and expired with the rest of the bookmark.
const KEY = "vetnear:atlas-return-v1";
const MAX_AGE = 30 * 60_000;
type Bookmark = { place: string; href: string; y: number; at: number };
const KEYS = ["category", "type", "district", "radius", "animal", "openNow", "verified", "emergency",
  "sort", "q", "intent", "clinics", "area", "view", "place"] as const;

export function directoryHref(location: URL, place: string) {
  const clean = new URLSearchParams();
  for (const key of KEYS) {
    const value = key === "place" ? place : location.searchParams.get(key);
    if (value) clean.set(key, value.slice(0, key === "q" ? 200 : 120));
  }
  return "/nearby?" + clean.toString();
}

export function rememberDirectory(place: string, location: URL, y: number) {
  if (location.pathname !== "/nearby") return;
  const value: Bookmark = { place, href: directoryHref(location, place), y: Math.max(0, y), at: Date.now() };
  try { sessionStorage.setItem(KEY, JSON.stringify(value)); } catch { /* private mode */ }
}

export function directoryBookmark(place: string | null): Bookmark | null {
  if (!place) return null;
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (!v || typeof v.href !== "string" || !/^\/nearby(?:\?|$)/.test(v.href) ||
      !Number.isFinite(v.y) || v.y < 0 || !Number.isFinite(v.at) || Date.now() - v.at > MAX_AGE) {
      clearDirectoryBookmark();
      return null;
    }
    if (v.place !== place) return null;
    return v;
  } catch { return null; }
}

export function clearDirectoryBookmark() {
  try { sessionStorage.removeItem(KEY); } catch { /* private mode */ }
}
