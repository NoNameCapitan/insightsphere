import { describe, expect, it } from "vitest";
import { cityById } from "@/lib/cities";
import { isOpenMapRecord, isPetPharmacyName, normalizeOsm, normalizePhone, osmCategory, type OsmElement } from "@/lib/cities/osm";
import { isPublicEmergencyVisible } from "@/lib/data/verification";
import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { recordEvidence } from "@/lib/data/recordEvidence";
import { getOpenNowStatus } from "@/lib/distance";
import { getRecommendedPlaces } from "@/lib/geo/ranking";
import { placeVerdict } from "@/lib/places/verdict";
import { makeFilters, NOON } from "./fixtures";

const BT = cityById("bila-tserkva")!;
const AT = "2026-12-02T10:00:00.000Z";

// A small, hand-written set of open-map elements, in the shape a snapshot keeps.
const FIXTURE: OsmElement[] = [
  { type: "node", id: 101, lat: 49.79, lon: 30.12, tags: { amenity: "veterinary", name: "Ветклініка Айболить", phone: "+380 4563 5-12-34", "addr:street": "вулиця Ярослава Мудрого", "addr:housenumber": "12", opening_hours: "24/7", website: "https://example.org/vet" } },
  // The same clinic mapped again as a building, with less detail: one record must stay.
  { type: "way", id: 202, center: { lat: 49.7902, lon: 30.1203 }, tags: { amenity: "veterinary", name: "Ветклініка Айболить" } },
  { type: "node", id: 303, lat: 49.8, lon: 30.13, tags: { shop: "pet", name: "Зоомагазин Лапка", "contact:phone": "067 123 45 67" } },
  { type: "node", id: 404, lat: 49.8, lon: 30.14, tags: { shop: "pet", name: "Зооаптека Вет", phone: "12345" } },
  { type: "node", id: 505, lat: 49.81, lon: 30.15, tags: { shop: "pet_grooming", name: "Грумінг Пухнастик" } },
  { type: "node", id: 606, lat: 49.82, lon: 30.16, tags: { amenity: "animal_shelter", name: "Притулок Друг" } },
  { type: "node", id: 707, lat: 49.83, lon: 30.17, tags: { amenity: "veterinary" } }, // no name
  { type: "node", id: 808, lat: 49.84, lon: 30.18, tags: { amenity: "veterinary", name: "Закрита клініка", opening_hours: "closed" } },
  { type: "node", id: 909, tags: { amenity: "veterinary", name: "Без координат" } },
  { type: "node", id: 1001, lat: 49.85, lon: 30.19, tags: { amenity: "veterinary", name: "Ветаптека Здоров'я" } },
];

describe("open-map records (OpenStreetMap)", () => {
  const places = normalizeOsm(FIXTURE, BT, AT);

  it("counts a pharmacy only when its name says it is for animals", () => {
    for (const name of ["Ветаптека", "Ветеринарна аптека", "Вет. аптека \"Чотири лапи\"", "Зооаптека Рижий кіт", "Farmacie veterinara", "VetPharm", "КП «Ветфарм»"]) {
      expect(isPetPharmacyName(name), name).toBe(true);
    }
    for (const name of ["Аптека ветеранів", "Медпрепарати светлова", "Аптека Доброго Дня", "Світанок", "Ветеран"]) {
      expect(isPetPharmacyName(name), name).toBe(false);
    }
  });

  it("maps tags to our categories", () => {
    expect(osmCategory({ amenity: "veterinary", name: "Ветклініка" })).toBe("veterinary_clinic");
    expect(osmCategory({ amenity: "veterinary", name: "Ветаптека" })).toBe("vet_pharmacy");
    expect(osmCategory({ amenity: "pharmacy", name: "Ветаптека" })).toBe("vet_pharmacy");
    expect(osmCategory({ shop: "pet", name: "Зоотовари" })).toBe("pet_store");
    expect(osmCategory({ shop: "pet", name: "Груминг-салон" })).toBe("grooming");
    expect(osmCategory({ shop: "pet_grooming" })).toBe("grooming");
    expect(osmCategory({ amenity: "animal_boarding" })).toBe("pet_boarding");
    expect(osmCategory({ amenity: "animal_shelter" })).toBe("shelter");
    expect(osmCategory({ shop: "bakery" })).toBeNull();
  });

  it("keeps only Ukrainian phone numbers, in one format", () => {
    expect(normalizePhone("+380 44 123-45-67")).toBe("+380441234567");
    expect(normalizePhone("044 123 4567")).toBe("+380441234567");
    expect(normalizePhone("8 067 123 45 67")).toBe("+380671234567");
    expect(normalizePhone("12345; 067 123 45 67")).toBe("+380671234567");
    expect(normalizePhone("+48 22 123 45 67")).toBeUndefined();
    expect(normalizePhone(undefined)).toBeUndefined();
  });

  it("leaves out unnamed, closed and unplaced points and merges a twin", () => {
    expect(places.map((p) => p.name)).toEqual(["Ветаптека Здоров'я", "Ветклініка Айболить", "Грумінг Пухнастик", "Зоомагазин Лапка", "Зооаптека Вет", "Притулок Друг"].sort((a, b) => a.localeCompare(b, "uk")));
    const clinic = places.find((p) => p.name === "Ветклініка Айболить")!;
    expect(clinic.id).toBe("osm-n101"); // the richer twin wins
    expect(clinic.phone).toBe("+380456351234");
    expect(clinic.address).toBe("вулиця Ярослава Мудрого, 12");
    expect(clinic.website).toBe("https://example.org/vet");
    expect(places.find((p) => p.name === "Зооаптека Вет")?.phone).toBeUndefined();
  });

  it("marks every record as unchecked, with its city, source and a warning", () => {
    for (const p of places) {
      expect(isOpenMapRecord(p)).toBe(true);
      expect(p.city).toBe("bila-tserkva");
      expect(p.verificationStatus).toBe("unverified");
      expect(p.verified).toBe(false);
      expect(p.lastVerifiedAt).toBeNull();
      expect(p.sourceUrl).toMatch(/^https:\/\/www\.openstreetmap\.org\/(node|way|relation)\/\d+$/);
      expect(p.dataWarning).toMatch(/зателефонуйте перед виїздом/);
      expect(isSearchablePublicPlace(p)).toBe(true);
    }
  });

  it("never turns an open-map record into proof of urgent, 24/7 or open-now care (charter)", () => {
    const clinic = places.find((p) => p.name === "Ветклініка Айболить")!;
    expect(clinic.openingHoursText).toBe("24/7"); // shown as the map's own words…
    expect(clinic.isOpen24_7).toBe(false); // …never as our claim
    expect(clinic.emergencyAvailable).toBe(false);
    expect(clinic.workingHours).toEqual([]);
    for (const p of places) {
      expect(isPublicEmergencyVisible(p, NOON)).toBe(false);
      expect(getOpenNowStatus(p, NOON)).toBeFalsy();
      expect(recordEvidence(p, NOON).state).not.toBe("verified");
    }
    const urgent = getRecommendedPlaces(places, null, { filters: makeFilters({ emergency: true }), now: NOON });
    expect(urgent.places).toEqual([]);
    const openNow = getRecommendedPlaces(places, null, { filters: makeFilters({ openNow: true }), now: NOON });
    expect(openNow.places).toEqual([]);
  });

  it("quotes a 24/7 tag as the open map's, never as the place's own word", () => {
    const shop = normalizeOsm([{ type: "node", id: 9, lat: 50.52, lon: 30.25, tags: { shop: "pet", name: "Зоомагазин Лапа", opening_hours: "24/7" } }], BT, AT)[0];
    expect(placeVerdict(shop, "normal", false, NOON)).toBe("Графік 24/7 — так позначено на відкритій мапі");
    const clinic = places.find((p) => p.name === "Ветклініка Айболить")!;
    expect(placeVerdict(clinic, "normal", false, NOON)).toBe("Нічний прийом уточніть перед виїздом");
  });

  it("keeps open-map records when an animal is chosen: unknown is not \"no\"", () => {
    const forCats = getRecommendedPlaces(places, null, { filters: makeFilters({ animal: "cat" }), now: NOON });
    expect(forCats.places.length).toBe(places.length);
  });
});
