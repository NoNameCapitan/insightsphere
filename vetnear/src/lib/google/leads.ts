// Google place IDs to call (1.62) — the pure part of the importer
// (scripts/import-google-places.mts), kept here so it is tested.
//
// What a lead keeps is a place ID, our city and the kind we searched for:
// Google's terms allow keeping a place ID and nothing else. The match with our
// own record is made in memory during the import and kept as our record's ID.
import type { City } from "@/lib/cities";
import type { Coordinates, GooglePlaceLead } from "@/lib/types";

/**
 * The squares one city is searched in. A search returns at most 60 places, so
 * a big city is split: three by three for the largest, two by two for the
 * middle, one square for a town. Each square is given by its centre and half
 * its side, in kilometres.
 */
export function cityTiles(city: City): { center: Coordinates; halfSideKm: number }[] {
  const n = city.radiusKm >= 15 ? 3 : city.radiusKm >= 8 ? 2 : 1;
  const half = city.radiusKm / n;
  const kmPerLat = 111.32;
  const kmPerLng = 111.32 * Math.cos((city.center.latitude * Math.PI) / 180);
  const tiles: { center: Coordinates; halfSideKm: number }[] = [];
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const dy = -city.radiusKm + half * (2 * row + 1);
      const dx = -city.radiusKm + half * (2 * col + 1);
      tiles.push({
        center: { latitude: city.center.latitude + dy / kmPerLat, longitude: city.center.longitude + dx / kmPerLng },
        halfSideKm: half,
      });
    }
  }
  return tiles;
}

const leadKey = (lead: Pick<GooglePlaceLead, "placeId" | "city">) => `${lead.city}|${lead.placeId}`;

/**
 * This run's finds merged into the leads we hold: a lead seen again keeps its
 * first date and takes the new match; one not seen this time stays as it was
 * (this run may have covered other cities or kinds). One place is one lead
 * per city, under the kind it was first found as.
 */
export function mergeLeads(held: readonly GooglePlaceLead[], found: readonly GooglePlaceLead[], cityOrder: readonly string[]): GooglePlaceLead[] {
  const merged = new Map(held.map((lead) => [leadKey(lead), { ...lead }]));
  for (const lead of found) {
    const was = merged.get(leadKey(lead));
    merged.set(leadKey(lead), was
      ? { ...was, matchedPlaceId: lead.matchedPlaceId, lastSeen: lead.lastSeen > was.lastSeen ? lead.lastSeen : was.lastSeen }
      : { ...lead });
  }
  const rank = new Map(cityOrder.map((id, i) => [id, i]));
  return [...merged.values()].sort((a, b) =>
    (rank.get(a.city) ?? 999) - (rank.get(b.city) ?? 999) || a.category.localeCompare(b.category) || a.placeId.localeCompare(b.placeId));
}

/** Only an ID, a city, a kind and dates: anything else in a lead is a mistake (and against Google's terms). */
export function isBareLead(value: unknown): value is GooglePlaceLead {
  if (!value || typeof value !== "object") return false;
  const keys = Object.keys(value).sort().join(",");
  return keys === "category,city,firstSeen,lastSeen,matchedPlaceId,placeId";
}
