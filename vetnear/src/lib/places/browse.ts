// The calm list without a location (1.69). With a location distance orders the
// list; without one it used to open on whatever the open map edited last, often
// a record with no phone. Here usefulness orders it: who can be called, whose
// data we checked, who has an address. Pure, so it is tested.
import { isCheckedRecord } from "@/components/ukraine/placeLayer";
import { trustStatus } from "@/lib/data/freshness";
import { getOpenNowStatus } from "@/lib/distance";
import { promotionBoost } from "@/lib/places/tier";
import type { KyivDistrict, Place, PlaceWithDistance } from "@/lib/types";

/** Records on screen at once; the rest come by the same number. */
export const PAGE_SIZE = 8;

const usefulness = (p: Place, now: Date) => {
  const tone = trustStatus(p, now).tone;
  return (p.phone?.trim() ? 8 : 0) + (isCheckedRecord(p) ? 4 : 0) + (tone === "call" || tone === "source" ? 2 : 0) + (p.address?.trim() ? 1 : 0);
};

/** Most useful first (a phone, a check, a check still fresh, an address); equal records keep the order they came in (the ranking's own). */
export function browseOrder<T extends Place>(places: T[], now = new Date()): T[] {
  return places.map((p, i) => ({ p, i, u: usefulness(p, now) })).sort((a, b) => b.u - a.u || a.i - b.i).map(({ p }) => p);
}

/**
 * With a location (1.70): minutes on the road plus what an unsure record costs.
 * A place 3 minutes farther that answers the phone and was checked this month
 * is a better first call than a silent dot next door. Everything is in minutes,
 * so the weights can be argued about in plain words.
 */
const NO_PHONE_COST = 15;
const TRUST_COST = { call: 0, source: 3, due: 7, unchecked: 12 } as const;
const NO_ADDRESS_COST = 3;
const SHUT_COST = 8;

export function calmCost(place: PlaceWithDistance, now = new Date()): number {
  const road = ((place.distanceMeters ?? 25_000) / 1000) * 1.3 / 22 * 60;
  const { tone } = trustStatus(place, now);
  return road + (place.phone?.trim() ? 0 : NO_PHONE_COST) + TRUST_COST[tone]
    + (place.address?.trim() ? 0 : NO_ADDRESS_COST)
    + (getOpenNowStatus(place, now) === false ? SHUT_COST : 0)
    - promotionBoost(place, { emergency: false, now });
}

export function calmOrder(places: PlaceWithDistance[], now = new Date()): PlaceWithDistance[] {
  return places.map((p) => ({ p, c: calmCost(p, now) }))
    .sort((a, b) => a.c - b.c || (a.p.distanceMeters ?? 0) - (b.p.distanceMeters ?? 0)).map(({ p }) => p);
}

/** Words that say what a place is, not what it is called. */
const GENERIC = new Set(["ветеринарна", "ветеринарний", "ветеринарная", "ветклініка", "ветклиника", "клініка", "клиника", "ветаптека", "аптека", "зоомагазин", "магазин", "зоотовари", "зоотовары", "зоо", "вет", "грумінг", "груминг", "салон", "центр", "ветцентр", "лікарня", "для", "тварин", "і", "та", "pet", "shop", "vet", "clinic", "grooming"]);

/** The name two branches share («Зоолюкс (Оболонь)» is «зоолюкс»); null when the name says only the trade («Ветаптека»). */
export function brandKey(name: string): string | null {
  const words = name.toLocaleLowerCase("uk").replace(/\([^)]*\)/g, " ").replace(/[’'ʼ`]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter((w) => w && !GENERIC.has(w) && !/^\d+$/.test(w));
  const key = words.join(" ");
  return key.length >= 3 ? key : null;
}

export interface BranchGroup<T extends Place> { lead: T; others: T[] }

/** One row per name and kind: the first record leads, its namesakes wait inside the row. */
export function groupBranches<T extends Place>(places: T[], keepId?: string | null): BranchGroup<T>[] {
  const groups: BranchGroup<T>[] = [];
  const byBrand = new Map<string, BranchGroup<T>>();
  for (const place of places) {
    const brand = brandKey(place.name);
    const key = brand && `${place.category}|${brand}`;
    const known = key ? byBrand.get(key) : undefined;
    if (known) {
      // The record the reader came for always has a row of its own to return to.
      if (place.id === keepId) { known.others.unshift(known.lead); known.lead = place; }
      else known.others.push(place);
      continue;
    }
    const group = { lead: place, others: [] as T[] };
    groups.push(group);
    if (key) byBrand.set(key, group);
  }
  return groups;
}

/** How many of these records each district holds, the fullest first. */
export function districtCounts(places: Place[]): { id: KyivDistrict; count: number }[] {
  const counts = new Map<KyivDistrict, number>();
  for (const p of places) if (p.district) counts.set(p.district, (counts.get(p.district) ?? 0) + 1);
  return [...counts].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
}
