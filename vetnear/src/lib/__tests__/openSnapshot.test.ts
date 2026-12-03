// The open-data snapshot that ships with the site (1.61): every city has its
// file, every record stays an unchecked one, and the counts the app shows are
// the counts in the files.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CITIES, distanceKm, KYIV_ID } from "@/lib/cities";
import { OPEN_COVERAGE, OPEN_SNAPSHOT_ID, OPEN_SNAPSHOT_SOURCES, openSnapshotUrl } from "@/lib/cities/openSnapshot";
import { isOpenMapRecord, isPetPharmacyName } from "@/lib/cities/osm";
import { normalizeOverture, OVERTURE_CATEGORIES, overtureAddress, overtureCategory } from "@/lib/cities/overture";
import { placesFromSnapshot, type OpenCityFile } from "@/lib/cities/selection";
import { PLACES } from "@/lib/data/places";
import { isPublicEmergencyVisible } from "@/lib/data/verification";
import { getOpenNowStatus } from "@/lib/distance";
import type { Place } from "@/lib/types";

const DIR = path.resolve("public/data/open");
const read = (cityId: string) => JSON.parse(readFileSync(path.join(DIR, OPEN_SNAPSHOT_ID, `${cityId}.json`), "utf8")) as OpenCityFile;
const files = new Map(CITIES.map((c) => [c.id, read(c.id)]));
const places = new Map(CITIES.map((c) => [c.id, placesFromSnapshot(files.get(c.id)!, c)]));

describe("open-data snapshot files", () => {
  it("ships exactly one snapshot, named in the code, with a file for every city", () => {
    expect(readdirSync(DIR)).toEqual([OPEN_SNAPSHOT_ID]);
    expect(readdirSync(path.join(DIR, OPEN_SNAPSHOT_ID)).sort()).toEqual(CITIES.map((c) => `${c.id}.json`).sort());
    for (const c of CITIES) expect(openSnapshotUrl(c.id)).toBe(`/data/open/${OPEN_SNAPSHOT_ID}/${c.id}.json`);
  });

  it("keeps every file small enough for a phone on a weak connection", () => {
    for (const c of CITIES) expect(statSync(path.join(DIR, OPEN_SNAPSHOT_ID, `${c.id}.json`)).size, c.id).toBeLessThan(260_000);
  });

  it("names its sources, licences and dates", () => {
    for (const [id, file] of files) {
      expect(file).toMatchObject({ v: 1, city: id, osm: { license: "ODbL-1.0" }, overture: { license: "CDLA-Permissive-2.0", release: OPEN_SNAPSHOT_SOURCES.overture.release } });
      expect(file.osm.attribution).toMatch(/OpenStreetMap/);
      expect(file.overture.attribution).toMatch(/Overture Maps Foundation/);
      expect(file.osm.at >= OPEN_SNAPSHOT_SOURCES.osm.from && file.osm.at <= OPEN_SNAPSHOT_SOURCES.osm.to).toBe(true);
    }
  });

  it("counts in the code what the files hold", () => {
    for (const c of CITIES) {
      const list = places.get(c.id)!;
      const coverage = OPEN_COVERAGE[c.id];
      expect(coverage.total, c.id).toBe(list.length);
      expect(coverage.osm + coverage.overture, c.id).toBe(list.length);
      const byCategory: Record<string, number> = {};
      for (const p of list) byCategory[p.category] = (byCategory[p.category] ?? 0) + 1;
      expect(coverage.byCategory, c.id).toEqual(byCategory);
    }
  });
});

describe("open-data records stay unchecked (charter)", () => {
  const all = [...places.values()].flat();

  it("never become verified, 24/7, open now or urgent", () => {
    expect(all.length).toBeGreaterThan(1000);
    for (const p of all) {
      expect(isOpenMapRecord(p), p.id).toBe(true);
      expect(p).toMatchObject({ verificationStatus: "unverified", verified: false, isOpen24_7: false, emergencyAvailable: false, lastVerifiedAt: null });
      expect(p.category).not.toBe("emergency_vet");
      expect(isPublicEmergencyVisible(p, new Date("2026-12-03T23:30:00+02:00")), p.id).toBe(false);
      expect(getOpenNowStatus(p, new Date("2026-12-03T12:00:00+02:00")), p.id).toBeFalsy();
      expect(p.dataWarning).toMatch(/Ми ще не перевіряли цей заклад/);
    }
  });

  it("sit inside their city's circle, once each", () => {
    for (const c of CITIES) {
      const list = places.get(c.id)!;
      expect(new Set(list.map((p) => p.id)).size, c.id).toBe(list.length);
      for (const p of list) expect(distanceKm(c.center, p), `${c.id} ${p.id}`).toBeLessThanOrEqual(c.radiusKm + 0.01);
    }
  });

  it("count a pharmacy for people only when its name says it is for animals", () => {
    for (const file of files.values()) {
      for (const el of file.osm.elements) {
        if (el.tags?.amenity === "pharmacy") expect(isPetPharmacyName(`${el.tags.name ?? ""} ${el.tags["name:uk"] ?? ""}`), el.tags.name).toBe(true);
      }
    }
  });

  it("take from Overture only vets, vet pharmacies, groomers and pet shops, with clean phones and addresses", () => {
    for (const file of files.values()) {
      for (const r of file.overture.records) {
        expect(OVERTURE_CATEGORIES).toContain(r.category);
        if (r.phone) expect(r.phone).toMatch(/^\+380\d{9}$/);
        if (r.address) expect(r.address).not.toMatch(/\p{Extended_Pictographic}/u);
      }
    }
  });

  it("do not repeat a checked Kyiv record", () => {
    const checked = PLACES.filter((p) => (p.city ?? KYIV_ID) === KYIV_ID);
    const same = (a: string, b: string) => a.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") === b.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    for (const p of places.get(KYIV_ID)!) {
      const twin = checked.find((c) => same(c.name, p.name) && distanceKm(c, p) * 1000 < 200);
      expect(twin?.id, `${p.id} ${p.name}`).toBeUndefined();
    }
  });

  it("give the larger cities enough vets to choose from", () => {
    for (const id of ["kyiv", "kharkiv", "dnipro", "lviv", "odesa", "zaporizhzhia", "vinnytsia", "poltava"]) {
      expect(OPEN_COVERAGE[id].byCategory.veterinary_clinic ?? 0, id).toBeGreaterThanOrEqual(10);
    }
  });
});

describe("Overture rules", () => {
  it("reads Overture's taxonomy with the open map's name rules", () => {
    expect(overtureCategory("veterinarian", "Ветклініка Айболить")).toBe("veterinary_clinic");
    expect(overtureCategory("veterinarian", "Ветаптека Здоров'я")).toBe("vet_pharmacy");
    // A listing's own "emergency" label is not proof of night intake.
    expect(overtureCategory("emergency_pet_hospital", "Цілодобова ветклініка")).toBe("veterinary_clinic");
    expect(overtureCategory("pet_groomer", "Зоосалон Артемон")).toBe("grooming");
    expect(overtureCategory("pet_store", "Зоомагазин Лапа")).toBe("pet_store");
    expect(overtureCategory("pharmacy", "Ветеринарна аптека Сова")).toBe("vet_pharmacy");
    expect(overtureCategory("pharmacy", "Аптека Доброго Дня")).toBeNull();
    expect(overtureCategory("animal_shelter", "Притулок Сірко")).toBeNull();
    expect(overtureCategory("pet_boarding", "Готель для собак")).toBeNull();
    expect(overtureCategory("pet_store", "Розплідник мейн-кунів")).toBeNull();
    expect(overtureCategory("carpet_store", "Килими")).toBeNull();
  });

  it("drops a street line that lists several branches", () => {
    expect(overtureAddress("📍Г.Мазепи, 3 📍Д.Галицького,16 📍Соборна 364-Б")).toBeUndefined();
    expect(overtureAddress("📍 Соборна вулиця, 66")).toBe("Соборна вулиця, 66");
    expect(overtureAddress("Льонокомбінатівська вулиця, 15")).toBe("Льонокомбінатівська вулиця, 15");
    expect(overtureAddress(null)).toBeUndefined();
  });

  it("builds an unchecked record and refuses one outside the expected shape", () => {
    const city = CITIES.find((c) => c.id === "rivne")!;
    const [p, ...rest] = normalizeOverture([
      { id: "0b9b2f1e-0000-4000-8000-000000000001", lat: 50.62, lon: 26.25, name: "Ветклініка Центр", category: "veterinary_clinic", phone: "+380671234567", website: "https://example.org" },
      { id: "0b9b2f1e-0000-4000-8000-000000000002", lat: 50.62, lon: 26.25, name: "Хто завгодно", category: "emergency_vet" },
      { id: "../../etc", lat: 50.62, lon: 26.25, name: "Шлях", category: "pet_store" },
      { id: "0b9b2f1e-0000-4000-8000-000000000003", lat: 50.62, lon: 26.25, name: " ", category: "pet_store" },
      { id: "0b9b2f1e-0000-4000-8000-000000000004", lat: 50.62, lon: 26.25, name: "Телефон", category: "pet_store", phone: "javascript:alert(1)", website: "javascript:alert(1)" },
    ], city, "2026-11-18T00:00:00.000Z");
    expect(p).toMatchObject<Partial<Place>>({
      id: "ov-0b9b2f1e-0000-4000-8000-000000000001", city: "rivne", dataSource: "overture_external", verificationStatus: "unverified",
      isOpen24_7: false, emergencyAvailable: false, sourceLabel: "Overture Maps", phone: "+380671234567",
    });
    expect(rest.map((r) => [r.name, r.phone, r.website])).toEqual([["Телефон", undefined, undefined]]);
  });
});

describe("the live Overpass path is gone", () => {
  it("has no route and no client left", () => {
    expect(existsSync("src/app/api/places/city")).toBe(false);
    expect(existsSync("src/lib/cities/overpass.ts")).toBe(false);
  });
});
