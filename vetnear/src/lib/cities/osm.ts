// Open-map records for cities outside the checked Kyiv set (1.60).
//
// OpenStreetMap is a public map edited by volunteers. A record from it says
// that someone mapped a vet or a pet shop at this point; it does not say the
// place is open, answers its phone or will take an urgent patient. So every
// record built here is "unverified", carries its OpenStreetMap link, and is
// never eligible for a 24/7, open-now or urgent-intake badge (charter).
//
// Pure functions: the API route, the cards and the tests share them.
import type { City } from "@/lib/cities";
import type { Place, PlaceCategory } from "@/lib/types";

export const OSM_ATTRIBUTION = "© учасники OpenStreetMap (ODbL)";
export const OSM_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

export interface OsmElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/** One Overpass query for everything a pet owner looks for, within the city's radius. */
export function overpassQuery(city: City): string {
  const around = `(around:${Math.round(city.radiusKm * 1000)},${city.center.latitude},${city.center.longitude})`;
  return [
    "[out:json][timeout:25];",
    "(",
    `nwr["amenity"="veterinary"]${around};`,
    `nwr["shop"="pet"]${around};`,
    `nwr["shop"="pet_grooming"]${around};`,
    `nwr["amenity"="animal_shelter"]${around};`,
    `nwr["amenity"="animal_boarding"]${around};`,
    `nwr["amenity"="pharmacy"]["name"~"вет|зоо|vet",i]${around};`,
    ");",
    "out center tags;",
  ].join("");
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

function website(tags: Record<string, string>): string | undefined {
  const url = (tags.website ?? tags["contact:website"] ?? "").split(";")[0].trim();
  return /^https?:\/\/[^\s]+$/i.test(url) ? url : undefined;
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

/** True for a record that came from the open map and was not checked by us. */
export function isOpenMapRecord(place: Pick<Place, "dataSource">): boolean {
  return place.dataSource === "osm_external";
}
