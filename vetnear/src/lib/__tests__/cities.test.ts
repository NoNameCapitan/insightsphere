import { describe, expect, it } from "vitest";
import { BY_SIZE, CITIES, KYIV, KYIV_ID, cityById, cityIdOf, citiesByStage, distanceKm, nearestCity, safeNextPath, STAGE_NOTES } from "@/lib/cities";
import { insideUkraine, uvOf } from "@/lib/geo/ukraine";
import { PLACES } from "@/lib/data/places";

describe("city registry (1.60)", () => {
  it("has unique ids, one pilot city and a sensible radius everywhere", () => {
    const ids = CITIES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(CITIES.filter((c) => c.stage === "pilot").map((c) => c.id)).toEqual([KYIV_ID]);
    for (const c of CITIES) {
      expect(c.radiusKm).toBeGreaterThan(2);
      expect(c.radiusKm).toBeLessThanOrEqual(25);
      expect(c.locative).toMatch(/^(у|в) /);
    }
  });

  it("puts every city on Ukrainian land (coastal ones within the border's 10 km simplification)", () => {
    const inside = (lat: number, lng: number) => { const { u, v } = uvOf(lat, lng); return insideUkraine(u, v); };
    const nearLand = (lat: number, lng: number) => inside(lat, lng)
      || [[0.09, 0], [-0.09, 0], [0, 0.12], [0, -0.12], [0.06, 0.08], [0.06, -0.08], [-0.06, 0.08], [-0.06, -0.08]].some(([a, b]) => inside(lat + a, lng + b));
    for (const c of CITIES) expect(nearLand(c.center.latitude, c.center.longitude), c.name).toBe(true);
    expect(CITIES.filter((c) => !inside(c.center.latitude, c.center.longitude)).map((c) => c.id)).toEqual(["odesa"]);
  });

  it("keeps the pilot region in Kyiv oblast, close to the capital", () => {
    const region = CITIES.filter((c) => c.stage === "pilot_region");
    expect(region.length).toBeGreaterThanOrEqual(10);
    for (const c of region) {
      expect(c.oblast).toBe("Київська область");
      expect(distanceKm(c.center, KYIV.center)).toBeLessThan(90);
    }
  });

  it("measures distance on the globe", () => {
    const lviv = cityById("lviv")!;
    expect(distanceKm(KYIV.center, lviv.center)).toBeGreaterThan(460);
    expect(distanceKm(KYIV.center, lviv.center)).toBeLessThan(480);
    expect(distanceKm(KYIV.center, KYIV.center)).toBe(0);
  });

  it("finds the city a point belongs to, smaller town first, and never guesses", () => {
    expect(nearestCity(KYIV.center)?.city.id).toBe(KYIV_ID);
    // Irpin sits inside Kyiv's wide circle; its own, smaller circle wins.
    expect(nearestCity(cityById("irpin")!.center)?.city.id).toBe("irpin");
    expect(nearestCity({ latitude: 49.81, longitude: 30.12 })?.city.id).toBe("bila-tserkva");
    // The Black Sea and a field in Polissia are near no city of ours.
    expect(nearestCity({ latitude: 44.5, longitude: 32.0 })).toBeNull();
    expect(nearestCity({ latitude: 51.45, longitude: 26.6 })).toBeNull();
  });

  it("orders every city but Kyiv by size for the map labels, once each", () => {
    expect([...BY_SIZE].sort()).toEqual(CITIES.filter((c) => c.id !== KYIV_ID).map((c) => c.id).sort());
    expect(BY_SIZE.slice(0, 3)).toEqual(["kharkiv", "odesa", "dnipro"]);
  });

  it("groups cities by stage, the pilot first", () => {
    const groups = citiesByStage();
    expect(groups.map((g) => g.stage)).toEqual(["pilot", "pilot_region", "next"]);
    expect(groups.reduce((n, g) => n + g.cities.length, 0)).toBe(CITIES.length);
  });

  it("treats a record without a city as Kyiv, as every record before 1.60 was", () => {
    expect(cityIdOf({})).toBe(KYIV_ID);
    expect(cityIdOf({ city: "irpin" })).toBe("irpin");
    for (const place of PLACES) expect(cityById(cityIdOf(place))).toBeDefined();
  });

  it("never promises a check in a city it has not made", () => {
    expect(STAGE_NOTES.pilot_region).toMatch(/телефонуйте перед виїздом/);
    expect(STAGE_NOTES.next).toMatch(/ще не перевіряли/);
    expect(cityById("nowhere")).toBeUndefined();
    expect(cityById(null)).toBeUndefined();
  });

  it("lets /cities send the reader only to a path on this site", () => {
    expect(safeNextPath("/nearby?intent=urgent")).toBe("/nearby?intent=urgent");
    expect(safeNextPath(undefined)).toBe("/nearby");
    for (const bad of ["//evil.example", "https://evil.example", "javascript:alert(1)", "/\\evil.example", ""]) {
      expect(safeNextPath(bad)).toBe("/nearby");
    }
  });
});
