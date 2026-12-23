// 1.70: near, callable and checked in one order; urgent mode folds the rest.
import { describe, expect, it } from "vitest";
import { categoryFreshness, freshnessSummary } from "@/lib/data/freshness";
import { PLACES } from "@/lib/data/places";
import { DEFAULT_FILTERS, getRecommendedPlaces } from "@/lib/geo/ranking";
import { calmOrder } from "@/lib/places/browse";
import { foldsRest, restShown, type UrgentGroups } from "@/lib/urgent/priority";
import type { PlaceWithDistance } from "@/lib/types";

const NOW = new Date("2026-12-23T10:00:00Z");
const base = PLACES.find((p) => p.phone && p.category === "pet_store")!;
const make = (id: string, km: number, patch: Partial<PlaceWithDistance> = {}): PlaceWithDistance => ({ ...base, id, workingHours: [], lastVerifiedAt: "2026-12-10", verificationStatus: "source_checked", distanceMeters: km * 1000, ...patch });
const ids = (list: PlaceWithDistance[]) => calmOrder(list, NOW).map((p) => p.id);

describe("calm order with a location", () => {
  it("prefers a place that can be called to a silent one a little nearer", () => {
    expect(ids([make("silent", 0.5, { phone: undefined }), make("callable", 2)])).toEqual(["callable", "silent"]);
  });
  it("prefers a checked record to an unchecked one next to it", () => {
    expect(ids([make("map", 1, { dataSource: "osm_external" }), make("checked", 2)])).toEqual(["checked", "map"]);
  });
  it("still puts a much nearer place first: freshness never sends anyone across the city", () => {
    expect(ids([make("far", 12), make("near", 0.6, { dataSource: "osm_external" })])).toEqual(["near", "far"]);
  });
  it("orders equals by distance", () => {
    expect(ids([make("b", 2), make("a", 1)])).toEqual(["a", "b"]);
  });
  it("«За відстанню» is distance and nothing else", () => {
    const origin = { latitude: base.latitude, longitude: base.longitude };
    const { places } = getRecommendedPlaces(PLACES, origin, { filters: { ...DEFAULT_FILTERS, sort: "distance", radius: 10000 }, now: NOW });
    const metres = places.map((p) => p.distanceMeters!);
    expect(metres).toEqual([...metres].sort((a, b) => a - b));
  });
});

describe("urgent groups", () => {
  const groups = (first: number, rest: number) => ({ priority: Array(first).fill({}), others: Array(rest).fill({}), withoutPhone: 0 }) as unknown as UrgentGroups;
  it("fold the rest only when the first group is long enough to answer", () => {
    expect(foldsRest(groups(3, 10))).toBe(true);
    expect(foldsRest(groups(2, 10))).toBe(false);
    expect(foldsRest(groups(5, 0))).toBe(false);
  });
  it("open on eight of the rest, however long the first group is", () => {
    expect(restShown(groups(12, 20), 8)).toBe(8);
    expect(restShown(groups(0, 20), 8)).toBe(8);
  });
});

describe("the freshness line of a category", () => {
  it("counts this category only", () => {
    const shelters = PLACES.filter((p) => p.category === "shelter");
    expect(categoryFreshness(freshnessSummary(shelters, NOW))).toBe("За 14 днів звірено 2 місця: дзвінком 0, за джерелом 2");
  });
  it("admits when nothing was checked lately", () => {
    const clinics = PLACES.filter((p) => p.category === "veterinary_clinic");
    expect(categoryFreshness(freshnessSummary(clinics, NOW))).toMatch(/нових перевірок не було\. Остання/);
  });
});
