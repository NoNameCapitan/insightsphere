// Google Places (1.62): what we may ask Google, and what we may keep.
//
// Google's terms let us keep a place ID for as long as we like; everything
// else Google says about a place (its name, address, phone, position) is shown
// live, straight from Google, with Google Maps named as the source. None of it
// is written to our database, our files or a cache, and it is never drawn on
// our own maps (/map, the list's map view): Google's places sit on a Google
// map or in a plain list. A Google result is a lead, never a check, never a
// promise of care, never proof of night intake (docs/PRODUCT_CHARTER_UK.md).
//
// Pure helpers only: the route (src/app/api/google-places/route.ts) holds the
// key, the importer (scripts/import-google-places.mts) keeps place IDs.
import { distanceKm } from "@/lib/cities";
import type { Coordinates, PlaceCategory } from "@/lib/types";

export const GOOGLE_TEXT_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";

/** Shown wherever Google's content is: the name of the source, never translated or restyled. */
export const GOOGLE_ATTRIBUTION = "Google Maps";

export type GoogleCategory = "veterinary_clinic" | "vet_pharmacy" | "pet_store" | "grooming" | "pet_boarding" | "shelter";

/**
 * What we ask Google, in our own words. There is no "24/7" or "urgent" query:
 * urgent care is settled by a phone call, so an urgent search asks for plain
 * veterinary clinics and says so.
 */
export const GOOGLE_QUERIES: Record<GoogleCategory, { text: string; type?: string; label: string }> = {
  veterinary_clinic: { text: "ветеринарна клініка", type: "veterinary_care", label: "ветклініки" },
  vet_pharmacy: { text: "ветаптека", label: "ветаптеки" },
  pet_store: { text: "зоомагазин", type: "pet_store", label: "зоомагазини" },
  grooming: { text: "грумінг для тварин", label: "грумінг" },
  pet_boarding: { text: "перетримка тварин", label: "перетримка" },
  shelter: { text: "притулок для тварин", label: "притулки" },
};

export const GOOGLE_CATEGORIES = Object.keys(GOOGLE_QUERIES) as GoogleCategory[];

/** The Google search behind one of our categories; "all" and "urgent" look for clinics. */
export function googleCategoryFor(category: PlaceCategory | "all" | null | undefined): GoogleCategory {
  if (category && category in GOOGLE_QUERIES) return category as GoogleCategory;
  return "veterinary_clinic";
}

/**
 * The fields we ask for. Each field has a price, so the list is short: no
 * opening hours (a source's hours are not intake, and we would not show them),
 * no rating, no reviews, no photos. The phone is asked only when the owner
 * turns it on (GOOGLE_PLACES_WITH_PHONE=1), because it is the costlier tier.
 */
export function googleFieldMask(withPhone: boolean): string {
  return [
    "places.id",
    "places.displayName",
    "places.shortFormattedAddress",
    "places.location",
    "places.googleMapsUri",
    "places.businessStatus",
    ...(withPhone ? ["places.internationalPhoneNumber"] : []),
  ].join(",");
}

/** Ukraine with a margin: anything outside is not a question for this service. */
export function inUkraine(point: Coordinates): boolean {
  return point.latitude >= 44 && point.latitude <= 52.6 && point.longitude >= 22 && point.longitude <= 40.4;
}

/**
 * The point we send Google: about a kilometre coarse. The reader's own
 * position never leaves the device more exactly than that; distances are
 * counted on the device from the exact point.
 */
export function coarsePoint(point: Coordinates): Coordinates {
  return { latitude: Math.round(point.latitude * 100) / 100, longitude: Math.round(point.longitude * 100) / 100 };
}

/** The body of one Text Search request: our words, a box around the point, Ukrainian. */
export function textSearchBody(opts: { category: GoogleCategory; query?: string; center: Coordinates; radiusKm: number }) {
  const spec = GOOGLE_QUERIES[opts.category];
  const radius = Math.min(25, Math.max(1, opts.radiusKm));
  const dLat = radius / 111.32;
  const dLng = radius / (111.32 * Math.max(0.2, Math.cos((opts.center.latitude * Math.PI) / 180)));
  const round = (n: number) => Math.round(n * 1e4) / 1e4;
  const text = opts.query?.trim() ? opts.query.trim() : spec.text;
  return {
    textQuery: text,
    languageCode: "uk",
    regionCode: "UA",
    ...(spec.type ? { includedType: spec.type } : {}),
    locationRestriction: {
      rectangle: {
        low: { latitude: round(opts.center.latitude - dLat), longitude: round(opts.center.longitude - dLng) },
        high: { latitude: round(opts.center.latitude + dLat), longitude: round(opts.center.longitude + dLng) },
      },
    },
  };
}

/** One Google place as the reader sees it: live, never stored. */
export interface GoogleLivePlace {
  placeId: string;
  name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  /** Google's own page of the place. */
  mapsUrl: string;
  phone: string | null;
}

const PLACE_ID = /^[A-Za-z0-9_-]{10,300}$/;

/** A link to Google's page of a place, from its ID alone (Maps URLs: a query plus the place ID). */
export function mapsUrlForPlaceId(placeId: string, query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}&query_place_id=${encodeURIComponent(placeId)}`;
}

function googleUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    const google = host === "google.com" || host.endsWith(".google.com") || host === "goo.gl" || host.endsWith(".goo.gl");
    return url.protocol === "https:" && google ? url.toString() : null;
  } catch {
    return null;
  }
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/**
 * Google's answer, read defensively: places that are closed (for good or for
 * now) are left out, so are places without a name or a position, and no field
 * is trusted to be what it claims until checked.
 */
export function readTextSearch(json: unknown, limit = 20): GoogleLivePlace[] {
  const list = (json as { places?: unknown } | null)?.places;
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const places: GoogleLivePlace[] = [];
  for (const raw of list) {
    const p = raw as Record<string, unknown>;
    const id = typeof p.id === "string" && PLACE_ID.test(p.id) ? p.id : null;
    const name = typeof (p.displayName as { text?: unknown })?.text === "string" ? ((p.displayName as { text: string }).text).trim() : "";
    const location = p.location as { latitude?: unknown; longitude?: unknown } | undefined;
    const latitude = Number(location?.latitude);
    const longitude = Number(location?.longitude);
    if (!id || !name || seen.has(id) || !Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
    if (p.businessStatus === "CLOSED_PERMANENTLY" || p.businessStatus === "CLOSED_TEMPORARILY") continue;
    const address = typeof p.shortFormattedAddress === "string" && p.shortFormattedAddress.trim() ? clip(p.shortFormattedAddress.trim(), 160) : null;
    const phoneRaw = typeof p.internationalPhoneNumber === "string" ? p.internationalPhoneNumber.trim() : "";
    seen.add(id);
    places.push({
      placeId: id,
      name: clip(name, 120),
      address,
      latitude,
      longitude,
      mapsUrl: googleUrl(p.googleMapsUri) ?? mapsUrlForPlaceId(id, name),
      phone: /^\+[\d\s()-]{8,24}$/.test(phoneRaw) ? phoneRaw : null,
    });
    if (places.length >= limit) break;
  }
  return places;
}

const nameKey = (name: string) => name.toLocaleLowerCase("uk").replace(/[’ʼ'`"«»]/g, "").replace(/[^\p{L}\p{N}]+/gu, "");

/** One place in two sources: the same spot (within 60 m), or the same name within 400 m. */
export function samePlace(a: Coordinates & { name: string }, b: Coordinates & { name: string }): boolean {
  if (![a.latitude, a.longitude, b.latitude, b.longitude].every(Number.isFinite)) return false;
  const km = distanceKm(a, b);
  return km <= 0.06 || (km <= 0.4 && nameKey(a.name) !== "" && nameKey(a.name) === nameKey(b.name));
}

/** Google places we do not already list. Ours always wins; a Google lead never stands in for a record we have. */
export function newToUs<T extends Coordinates & { name: string }>(google: GoogleLivePlace[], ours: readonly T[]): GoogleLivePlace[] {
  return google.filter((g) => !ours.some((o) => samePlace(g, o)));
}

/** Nearest first, with the distance from the reader's exact point (counted on the device). */
export function byDistance(places: GoogleLivePlace[], from: Coordinates): (GoogleLivePlace & { km: number })[] {
  return places.map((p) => ({ ...p, km: distanceKm(from, p) })).sort((a, b) => a.km - b.km || a.name.localeCompare(b.name, "uk"));
}
