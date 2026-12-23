// Open-map records (1.60; from a snapshot shipped with the site since 1.61).
//
// OpenStreetMap is a public map edited by volunteers. A record from it says
// that someone mapped a vet or a pet shop at this point; it does not say the
// place is open, answers its phone or will take an urgent patient. So every
// record built here is "unverified", carries its OpenStreetMap link, and is
// never eligible for a 24/7, open-now or urgent-intake badge (charter).
//
// Pure functions: the snapshot build, the browser and the tests share them.
import type { City } from "@/lib/cities";
import type { Place, PlaceCategory } from "@/lib/types";

export const OSM_ATTRIBUTION = "© учасники OpenStreetMap (ODbL)";

export interface OsmElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/** The only tags a snapshot keeps: what the category, the card and the twin check read. */
export const OSM_KEPT_TAGS = [
  "amenity", "shop", "name", "name:uk", "opening_hours", "phone", "contact:phone", "website", "contact:website",
  "addr:street", "addr:housenumber", "addr:full", "disused",
] as const;

/**
 * A pharmacy for people is mapped as amenity=pharmacy too: it counts only when
 * its name says it is for animals — «Ветаптека», «Зооаптека», «Farmacie
 * veterinara» — and not «Аптека ветеранів» or «Светлана».
 */
export function isPetPharmacyName(name: string): boolean {
  return /(^|[^\p{L}])(вет(?!еран)|зоо|vet(?!eran)|zoo)/iu.test(name);
}

const PHARMACY = /аптек|аптечк|pharm/i;
const GROOMING = /грумінг|груминг|grooming|стрижк/i;
const CLINIC = /клінік|клиник|лікарн|госпітал|центр|clinic|hospital/i;

export function osmCategory(tags: Record<string, string>): PlaceCategory | null {
  const name = `${tags.name ?? ""} ${tags["name:uk"] ?? ""}`;
  if (tags.amenity === "animal_shelter") return "shelter";
  if (tags.amenity === "animal_boarding") return "pet_boarding";
  if (tags.amenity === "veterinary") return PHARMACY.test(name) && !CLINIC.test(name) ? "vet_pharmacy" : "veterinary_clinic";
  if (tags.amenity === "pharmacy") return "vet_pharmacy";
  if (tags.shop === "pet_grooming") return "grooming";
  if (tags.shop === "pet") return PHARMACY.test(name) ? "vet_pharmacy" : GROOMING.test(name) ? "grooming" : "pet_store";
  return null;
}

/** "+380 44 123-45-67", "044 123 4567", "0671234567" → "+380441234567"; anything else is dropped. */
export function normalizePhone(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  for (const part of raw.split(/[;,]/)) {
    const digits = part.replace(/[^\d+]/g, "");
    const plain = digits.replace(/^\+/, "");
    const full = plain.startsWith("380") ? plain : plain.startsWith("80") ? `3${plain}` : plain.startsWith("0") ? `38${plain}` : plain;
    if (/^380\d{9}$/.test(full)) return `+${full}`;
  }
  return undefined;
}

/**
 * Open-map points we know to be wrong or already hold as our own checked
 * record (1.70). Each names its reason and the day it was found.
 */
export const OSM_LEFT_OUT: Record<string, string> = {
  "node/11165352993": "Центр адопції на ВДНГ, павільйон 16: зачинено, тварин перевезли (новина від 09.07.2026, звірено 23.12.2026)",
  "node/4454916383": "Котоготель «Мир Мяу»: є власний запис із джерелом від 23.12.2026",
};

/** Domains that no longer belong to the place: this one forwards to a stranger's site (23.12.2026). */
const LOST_HOSTS = new Set(["kmlvm.com.ua", "www.kmlvm.com.ua"]);

function ownHost(url: string): boolean {
  try { return !LOST_HOSTS.has(new URL(url).hostname.toLowerCase()); } catch { return false; }
}

function website(tags: Record<string, string>): string | undefined {
  const url = (tags.website ?? tags["contact:website"] ?? "").split(";")[0].trim();
  return /^https?:\/\/[^\s]+$/i.test(url) && ownHost(url) ? url : undefined;
}

function address(tags: Record<string, string>): string {
  const street = tags["addr:street"]?.trim();
  const house = tags["addr:housenumber"]?.trim();
  if (street) return house ? `${street}, ${house}` : street;
  return tags["addr:full"]?.trim() || "";
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** Build public records from Overpass elements. Unnamed, closed and duplicate points are left out. */
export function normalizeOsm(elements: OsmElement[], city: City, fetchedAt: string): Place[] {
  const out: Place[] = [];
  for (const el of elements) {
    const tags = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon;
    const name = (tags["name:uk"] ?? tags.name ?? "").trim();
    const category = osmCategory(tags);
    if (!category || !name || typeof lat !== "number" || typeof lon !== "number") continue;
    if (OSM_LEFT_OUT[`${el.type}/${el.id}`]) continue;
    if (tags.opening_hours?.trim().toLowerCase() === "closed" || tags.disused === "yes") continue;
    const id = `osm-${el.type[0]}${el.id}`;
    const hours = tags.opening_hours?.trim();
    const sourceUrl = `https://www.openstreetmap.org/${el.type}/${el.id}`;
    out.push({
      id, slug: id, name, category,
      description: "",
      address: address(tags),
      city: city.id,
      latitude: round(lat), longitude: round(lon),
      phone: normalizePhone(tags.phone ?? tags["contact:phone"]),
      website: website(tags),
      workingHours: [],
      openingHoursText: hours || undefined,
      isOpen24_7: false,
      reportedHours24: hours === "24/7" || undefined,
      services: [], animalTypes: [], tags: [],
      hasSurgery: false, hasUltrasound: false, hasXray: false, hasPharmacy: category === "vet_pharmacy",
      emergencyAvailable: false, appointmentRequired: false, deliveryAvailable: false, pickupAvailable: false,
      verified: false, claimed: false, status: "approved", rating: 0,
      createdAt: fetchedAt, updatedAt: fetchedAt,
      dataSource: "osm_external",
      verificationStatus: "unverified",
      lastVerifiedAt: null,
      sourceLabel: "OpenStreetMap",
      sourceUrl,
      dataWarning: "Запис із відкритої мапи OpenStreetMap. Ми ще не перевіряли цей заклад: зателефонуйте перед виїздом.",
    });
  }
  // The same shop is often mapped twice (a point and a building): keep the one with more detail.
  const detail = (p: Place) => Number(Boolean(p.phone)) * 2 + Number(Boolean(p.address)) + Number(Boolean(p.openingHoursText));
  const kept: Place[] = [];
  for (const p of out.sort((a, b) => detail(b) - detail(a))) {
    const twin = kept.find((k) => k.category === p.category && k.name.toLowerCase() === p.name.toLowerCase()
      && Math.abs(k.latitude - p.latitude) < 0.0008 && Math.abs(k.longitude - p.longitude) < 0.0012);
    if (!twin) kept.push(p);
  }
  return kept.sort((a, b) => a.name.localeCompare(b.name, "uk"));
}

/**
 * True for a record that came from open data — the open map (OpenStreetMap)
 * or Overture Maps (1.61) — and was not checked by us.
 */
export function isOpenMapRecord(place: Pick<Place, "dataSource">): boolean {
  return place.dataSource === "osm_external" || place.dataSource === "overture_external";
}
