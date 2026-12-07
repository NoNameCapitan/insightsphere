// Places on the plate (1.61): which records the map shows and how they
// gather into clusters as the reader zooms out. Pure, so it is tested.
//
// Clusters are made on the plate, not on the screen: the same zoom step gives
// the same groups wherever the reader pans, so nothing reshuffles under the
// finger. A step is one doubling of the zoom.
import { BY_SIZE, CITIES, distanceKm, KYIV_ID, type City } from "@/lib/cities";
import { isOpenMapRecord } from "@/lib/cities/osm";
import { uvOf } from "@/lib/geo/ukraine";
import type { Place, PlaceCategory } from "@/lib/types";

export interface MapPoint {
  id: string;
  /** World x/z on the plate (uaWorld at ground level). */
  x: number;
  z: number;
  place: Place;
  /** Checked by us — by a call or against sources — as opposed to an open-data record or one awaiting review. */
  checked: boolean;
}

export interface Cluster {
  /** The seed point's id: stable while the reader pans within one zoom step. */
  id: string;
  x: number;
  z: number;
  points: MapPoint[];
}

/** The map's filter chips, in order. "Усі" leaves the categories below out of nothing. */
export const MAP_CATEGORIES: { id: PlaceCategory; label: string; short: string }[] = [
  { id: "veterinary_clinic", label: "Ветклініки", short: "Ветклініка" },
  { id: "vet_pharmacy", label: "Ветаптеки", short: "Ветаптека" },
  { id: "grooming", label: "Грумінг", short: "Грумінг" },
  { id: "pet_store", label: "Зоомагазини", short: "Зоомагазин" },
  { id: "pet_boarding", label: "Перетримка", short: "Перетримка" },
  { id: "shelter", label: "Притулки", short: "Притулок" },
];

/** Every category a chip stands for: an urgent vet is still a vet on the map. */
export function chipOf(category: PlaceCategory): PlaceCategory {
  return category === "emergency_vet" ? "veterinary_clinic" : category;
}

export function worldOf(latitude: number, longitude: number, depth: number): { x: number; z: number } {
  const { u, v } = uvOf(latitude, longitude);
  return { x: (u - 0.5) * 2, z: (v - 0.5) * 2 * depth };
}

/** A filled marker: our own record, checked by a call or against its sources. */
export function isCheckedRecord(place: Place): boolean {
  return !isOpenMapRecord(place) && (place.verificationStatus === "verified" || place.verificationStatus === "source_checked");
}

export function toPoints(places: Place[], depth: number): MapPoint[] {
  const seen = new Set<string>();
  const out: MapPoint[] = [];
  for (const place of places) {
    if (seen.has(place.id) || !Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) continue;
    seen.add(place.id);
    const { x, z } = worldOf(place.latitude, place.longitude, depth);
    out.push({ id: place.id, x, z, place, checked: isCheckedRecord(place) });
  }
  return out;
}

/**
 * Greedy clustering on the plate: checked records seed first, then the rest
 * west to east; every point within `radius` of a seed (world units) joins it.
 * The cluster sits on its seed, a real record: seeds are more than `radius`
 * apart, so two markers never sit on top of each other (a mean could).
 */
export function clusterPoints(points: MapPoint[], radius: number): Cluster[] {
  if (radius <= 0) return points.map((p) => ({ id: p.id, x: p.x, z: p.z, points: [p] }));
  const cell = radius;
  const grid = new Map<string, MapPoint[]>();
  const key = (cx: number, cz: number) => `${cx}:${cz}`;
  for (const p of points) {
    const k = key(Math.floor(p.x / cell), Math.floor(p.z / cell));
    const bucket = grid.get(k);
    if (bucket) bucket.push(p); else grid.set(k, [p]);
  }
  const order = [...points].sort((a, b) => Number(b.checked) - Number(a.checked) || a.x - b.x || a.z - b.z || a.id.localeCompare(b.id));
  const taken = new Set<string>();
  const clusters: Cluster[] = [];
  const r2 = radius * radius;
  for (const seed of order) {
    if (taken.has(seed.id)) continue;
    const cx = Math.floor(seed.x / cell), cz = Math.floor(seed.z / cell);
    const members: MapPoint[] = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const p of grid.get(key(cx + i, cz + j)) ?? []) {
        if (taken.has(p.id)) continue;
        if ((p.x - seed.x) ** 2 + (p.z - seed.z) ** 2 <= r2) { members.push(p); taken.add(p.id); }
      }
    }
    clusters.push({ id: members.length > 1 ? `c-${seed.id}` : seed.id, x: seed.x, z: seed.z, points: members });
  }
  return clusters;
}

/** The zoom step for clustering: one per doubling. */
export function zoomStep(zoom: number): number {
  return Math.floor(Math.log2(Math.max(zoom, 1)));
}

/**
 * Cities whose circle reaches into the view: their records are loaded and
 * shown. The view is a centre and a radius in kilometres.
 */
export function citiesInView(center: { latitude: number; longitude: number }, viewKm: number, cities: City[] = CITIES): City[] {
  return cities
    .map((c) => ({ c, d: distanceKm(center, c.center) }))
    .filter(({ c, d }) => d <= c.radiusKm + viewKm)
    .sort((a, b) => a.d - b.d)
    .map(({ c }) => c);
}

/** What the screen reader hears for a marker. */
export function markerLabel(cluster: Cluster, categoryShort: (c: PlaceCategory) => string): string {
  if (cluster.points.length > 1) {
    const checked = cluster.points.filter((p) => p.checked).length;
    return `${cluster.points.length} ${plural(cluster.points.length, "заклад", "заклади", "закладів")} поруч${checked ? `, з них перевірених ${checked}` : ""}. Наблизити`;
  }
  const { place, checked } = cluster.points[0];
  return `${place.name}, ${categoryShort(place.category).toLowerCase()}, ${checked ? "перевірений запис" : "запис із відкритих даних, не перевірений"}`;
}

const rules = new Intl.PluralRules("uk");
export function plural(n: number, one: string, few: string, many: string): string {
  const form = rules.select(n);
  return form === "one" ? one : form === "few" ? few : many;
}

// ── The list on the map (1.62) ─────────────────────────────────────────

/** Lower case, one kind of apostrophe, single spaces: what a search compares. */
export function searchKey(text: string): string {
  return text.toLocaleLowerCase("uk").replace(/[\u2019\u02bc`\u2018]/g, "'").replace(/\s+/g, " ").trim();
}

export interface NearItem { place: Place; km: number; checked: boolean }

/**
 * A city's records nearest a point, narrowed by a name or a street when the
 * reader types one (every word must appear). `matched` counts all that match,
 * so the list can say how many it leaves to the full search.
 */
export function nearestPlaces(places: Place[], from: { latitude: number; longitude: number }, query = "", limit = 60): { items: NearItem[]; matched: number } {
  const words = searchKey(query).split(" ").filter(Boolean);
  const out: NearItem[] = [];
  for (const place of places) {
    if (!Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) continue;
    if (words.length) {
      const hay = searchKey(`${place.name} ${place.address ?? ""}`);
      if (!words.every((w) => hay.includes(w))) continue;
    }
    out.push({ place, km: distanceKm(from, place), checked: isCheckedRecord(place) });
  }
  out.sort((a, b) => a.km - b.km || a.place.name.localeCompare(b.place.name, "uk"));
  return { items: out.slice(0, limit), matched: out.length };
}

const ONE_DECIMAL = new Intl.NumberFormat("uk", { maximumFractionDigits: 1 });
/** "350 м", "1,2 км", "14 км". */
export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round(km * 100) * 10)} м`;
  return `${km < 10 ? ONE_DECIMAL.format(Math.round(km * 10) / 10) : Math.round(km)} км`;
}

const SIZE_RANK = new Map(BY_SIZE.map((id, i) => [id, i]));
/**
 * Cities for the list on the map: nearest first once the reader has shared
 * where they are; otherwise Kyiv (the pilot), then by size. A query matches the
 * name, the oblast or the Latin id ("lviv").
 */
export function cityList(query: string, from: { latitude: number; longitude: number } | null, cities: City[] = CITIES): { city: City; km: number | null }[] {
  const q = searchKey(query);
  const rank = (c: City) => (c.id === KYIV_ID ? -1 : SIZE_RANK.get(c.id) ?? 999);
  return cities
    .filter((c) => !q || searchKey(`${c.name} ${c.oblast} ${c.id}`).includes(q))
    .map((c) => ({ city: c, km: from ? distanceKm(from, c.center) : null }))
    .sort((a, b) => (a.km !== null && b.km !== null ? a.km - b.km : rank(a.city) - rank(b.city)));
}
