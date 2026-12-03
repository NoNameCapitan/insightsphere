// Open-data records from Overture Maps (1.61).
//
// OpenStreetMap alone is thin outside Kyiv: in most cities volunteers have
// mapped a handful of vets and almost no groomers or vet pharmacies. Overture
// Maps is an open dataset of places (Meta, Microsoft, Foursquare,
// AllThePlaces and others, merged by the Overture Maps Foundation, CDLA-
// Permissive-2.0). Its records are as unchecked as the open map's: "someone
// listed a vet here". So the same rules hold — "unverified", never 24/7,
// open-now or urgent (charter), and the card says where the record came from.
import type { City } from "@/lib/cities";
import type { Place, PlaceCategory } from "@/lib/types";
import { isPetPharmacyName, osmCategory } from "./osm";

export const OVERTURE_ATTRIBUTION = "Overture Maps Foundation (CDLA-Permissive-2.0)";
export const OVERTURE_SOURCES_NOTE = "дані Meta, Microsoft, Foursquare, AllThePlaces та інших джерел";
/** Overture's own estimate that the place exists; below it a listing is too often closed or a duplicate. */
export const OVERTURE_MIN_CONFIDENCE = 0.5;

/** One Overture place as a snapshot keeps it: already in the app's terms, nothing more. */
export interface OvertureRecord {
  id: string;
  lat: number;
  lon: number;
  name: string;
  category: PlaceCategory;
  phone?: string;
  website?: string;
  address?: string;
}

/** Overture's taxonomy read as the open map's tags, so both sources share one set of category rules. */
const AS_OSM_TAGS: Record<string, Record<string, string>> = {
  veterinarian: { amenity: "veterinary" },
  animal_hospital: { amenity: "veterinary" },
  // A listing's own "emergency" label is not proof of night intake: it is a vet like any other here.
  emergency_pet_hospital: { amenity: "veterinary" },
  pet_groomer: { shop: "pet_grooming" },
  pet_store: { shop: "pet" },
  aquatic_pet_store: { shop: "pet" },
  reptile_store: { shop: "pet" },
  pharmacy: { amenity: "pharmacy" },
  drugstore: { amenity: "pharmacy" },
  animal_shelter: { amenity: "animal_shelter" },
  animal_rescue_service: { amenity: "animal_shelter" },
  pet_adoption: { amenity: "animal_shelter" },
  pet_boarding: { amenity: "animal_boarding" },
  pet_sitting: { amenity: "animal_boarding" },
};

/** Breeders list themselves as shelters and boarding as often as not; they are neither. */
const BREEDER = /розплідник|питомник|kennel|cattery|breeder|заводчик/i;

/**
 * Categories taken from Overture. Its shelters and boarding were checked on a
 * sample (December 2026) and turned out to be breeders, catteries and even a
 * tool shop: those two stay with the open map only.
 */
export const OVERTURE_CATEGORIES: readonly PlaceCategory[] = ["veterinary_clinic", "vet_pharmacy", "grooming", "pet_store"];
const CATEGORIES = new Set<PlaceCategory>(OVERTURE_CATEGORIES);

/** The app's category for an Overture place, or null when it is not one of ours (a pharmacy for people, a breeder). */
export function overtureCategory(taxonomy: string, name: string): PlaceCategory | null {
  const tags = AS_OSM_TAGS[taxonomy];
  if (!tags || BREEDER.test(name)) return null;
  if (tags.amenity === "pharmacy" && !isPetPharmacyName(name)) return null;
  const category = osmCategory({ ...tags, name });
  return category && CATEGORIES.has(category) ? category : null;
}

/**
 * The street line of a listing, or nothing: pictograms go, and a line that
 * lists several branches ("📍Мазепи, 3 📍Соборна, 364") cannot say which one
 * this pin is, so it is dropped rather than send someone to the wrong door.
 */
export function overtureAddress(freeform: string | null | undefined): string | undefined {
  if (!freeform) return undefined;
  if ((freeform.match(/\p{Extended_Pictographic}/gu) ?? []).length > 1) return undefined;
  const line = freeform.replace(/\p{Extended_Pictographic}|\uFE0F/gu, " ").replace(/\s+/g, " ").trim();
  return line.length >= 3 && line.length <= 120 ? line : undefined;
}
const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** Public records from a snapshot's Overture part. A record outside the expected shape is left out. */
export function normalizeOverture(records: OvertureRecord[], city: City, at: string): Place[] {
  const out: Place[] = [];
  for (const r of records) {
    const name = typeof r.name === "string" ? r.name.trim() : "";
    if (!name || !CATEGORIES.has(r.category) || !Number.isFinite(r.lat) || !Number.isFinite(r.lon) || !/^[0-9a-f-]{16,40}$/i.test(r.id)) continue;
    const id = `ov-${r.id}`;
    out.push({
      id, slug: id, name, category: r.category,
      description: "",
      address: r.address?.trim() ?? "",
      city: city.id,
      latitude: round(r.lat), longitude: round(r.lon),
      phone: r.phone && /^\+380\d{9}$/.test(r.phone) ? r.phone : undefined,
      website: r.website && /^https?:\/\/[^\s]+$/i.test(r.website) ? r.website : undefined,
      workingHours: [],
      isOpen24_7: false,
      services: [], animalTypes: [], tags: [],
      hasSurgery: false, hasUltrasound: false, hasXray: false, hasPharmacy: r.category === "vet_pharmacy",
      emergencyAvailable: false, appointmentRequired: false, deliveryAvailable: false, pickupAvailable: false,
      verified: false, claimed: false, status: "approved", rating: 0,
      createdAt: at, updatedAt: at,
      dataSource: "overture_external",
      verificationStatus: "unverified",
      lastVerifiedAt: null,
      sourceLabel: "Overture Maps",
      dataWarning: `Запис із відкритого набору Overture Maps (${OVERTURE_SOURCES_NOTE}). Ми ще не перевіряли цей заклад: зателефонуйте перед виїздом.`,
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "uk"));
}
