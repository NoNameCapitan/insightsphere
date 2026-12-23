// Pet-aware discovery & ranking (Module 2).
import { getOpenNowStatus, withDistances, filterPlacesByRadius } from "@/lib/distance";
import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { recordEvidence } from "@/lib/data/recordEvidence";
import { isPhoneConfirmedEmergency, isPublicEmergencyVisible } from "@/lib/data/verification";
import { promotionBoost } from "@/lib/places/tier";
import { FRESH_WINDOW_DAYS, checkedWithin } from "@/lib/data/freshness";
import { passesQuickToggles } from "@/lib/places/quickToggles";
import type {
  Coordinates,
  FilterState,
  PetProfile,
  Place,
  PlaceWithDistance,
  RadiusMeters,
} from "@/lib/types";

export const RADII: RadiusMeters[] = [1000, 2000, 3000, 5000, 10000];

/** Auto-expand ladder used when a radius yields nothing. */
const EXPAND_LADDER: RadiusMeters[] = [1000, 2000, 3000, 5000, 10000];

export interface RankContext {
  pet?: PetProfile | null;
  filters: FilterState;
  /** Includes ordinary clinics shown as a fallback during an urgent search. */
  urgentIntent?: boolean;
  /** In interactive search, broadening the radius is a user's decision. */
  exactRadius?: boolean;
  /** 1.67 urgent mode: the whole city, ordered by time on the road, unless the reader picked a radius. */
  ignoreRadius?: boolean;
  now?: Date;
}

/**
 * Rank places for the active pet. Lower score = shown first.
 * Order of signals follows the spec: distance → pet match → category match →
 * open now → emergency (when requested) → verified → recently updated.
 */
export function rankPlacesForPet(
  places: PlaceWithDistance[],
  ctx: RankContext,
): PlaceWithDistance[] {
  const now = ctx.now ?? new Date();
  const { pet, filters } = ctx;
  const urgent = Boolean(ctx.urgentIntent || filters.emergency || filters.category === "emergency_vet");

  const scored = places.map((p) => {
    let score = 0;

    // 1. distance (primary, normalized to ~0..100)
    score += p.distanceMeters != null ? p.distanceMeters / 1000 : 50;

    // 2. matches active pet animal type
    if (pet && !p.animalTypes.includes(pet.animalType)) score += 8;

    // 3. selected category match
    if (filters.category !== "all" && p.category !== filters.category) score += 6;

    // 4. open now
    if (!getOpenNowStatus(p, now)) score += 4;

    // 5. emergency availability (only weighted when emergency requested)
    if (filters.emergency && !isPhoneConfirmedEmergency(p, now)) score += 20;

    // 6. verified / claimed
    const verified = recordEvidence(p, now).state === "verified";
    if (!verified) score += 1.5;
    if (!p.claimed) score += 0.5;

    // 7. recently updated
    const ageDays =
      (now.getTime() - new Date(p.updatedAt).getTime()) / 86_400_000;
    score += Math.min(ageDays / 90, 2);

    // 8. paid promotion (v1.9) — a bounded tie-breaker, never an override.
    //    Disabled entirely in emergency mode: money must not reorder urgent care.
    score -= promotionBoost(p, { emergency: urgent, now });

    return { p, score, verified };
  });

  // Optional explicit sort overrides
  const cmp: Record<string, (a: typeof scored[number], b: typeof scored[number]) => number> = {
    distance: (a, b) => a.p.distanceMeters != null && b.p.distanceMeters != null ? a.p.distanceMeters - b.p.distanceMeters : 0,
    rating: (a, b) => b.p.rating - a.p.rating,
    open_now: (a, b) =>
      Number(getOpenNowStatus(b.p, now)) - Number(getOpenNowStatus(a.p, now)),
    emergency: (a, b) =>
      Number(isPhoneConfirmedEmergency(b.p, now)) - Number(isPhoneConfirmedEmergency(a.p, now)),
    verified: (a, b) => Number(b.verified) - Number(a.verified),
    recent: (a, b) =>
      new Date(b.p.updatedAt).getTime() - new Date(a.p.updatedAt).getTime(),
  };

  scored.sort((a, b) => {
    if (ctx.urgentIntent) {
      const callable = Number(Boolean(b.p.phone?.trim())) - Number(Boolean(a.p.phone?.trim()));
      if (callable) return callable;
      if ((filters.sort === "distance" || filters.sort === "best") && a.p.distanceMeters != null && b.p.distanceMeters != null) {
        const distance = a.p.distanceMeters - b.p.distanceMeters;
        if (distance) return distance;
      }
    }
    const override = cmp[filters.sort];
    if (override) {
      const r = override(a, b);
      if (r !== 0) return r;
    }
    return a.score - b.score;
  });

  return scored.map((s) => s.p);
}

export interface DiscoveryResult {
  places: PlaceWithDistance[];
  appliedRadius: RadiusMeters;
  expandedFrom: RadiusMeters | null;
}

/**
 * Full discovery pipeline: filter → radius (with auto-expand) → rank.
 * Auto-expands the radius when the requested one yields no results.
 */
export function getRecommendedPlaces(
  allPlaces: Place[],
  origin: Coordinates | null,
  ctx: RankContext,
): DiscoveryResult {
  const now = ctx.now ?? new Date();
  const { filters } = ctx;

  // Only approved places with valid coordinates are publicly discoverable.
  // (Coordinate safety P0.6: no-coordinate / needs-geocoding places are excluded
  // from distance-based ranking and the map.)
  const base = allPlaces.filter((p) => isSearchablePublicPlace(p));

  // Non-spatial filters
  const filtered = base.filter((p) => {
    if (ctx.urgentIntent && (isDemoPlace(p) || p.openSourceCheck?.outcome === "not_found")) return false;
    if (filters.category !== "all" && filters.category !== "emergency_vet" && p.category !== filters.category) return false;
    if (filters.district !== "all" && p.district !== filters.district) return false;
    // A record that lists no animals is unknown, not "no" (1.60 open map, 1.70 every record).
    if (filters.animal !== "all" && p.animalTypes.length > 0 && !p.animalTypes.includes(filters.animal))
      return false;
    if (filters.openNow && !getOpenNowStatus(p, now)) return false;
    if ((filters.emergency || filters.category === "emergency_vet") && !isPublicEmergencyVisible(p, now)) return false;
    if (filters.verified && recordEvidence(p, now).state !== "verified") return false;
    // One rule for the list and the map (lib/places/quickToggles): open-map tags never count as 24/7.
    if (!passesQuickToggles(p, filters, now)) return false;
    if (filters.fresh && !checkedWithin(p, FRESH_WINDOW_DAYS, now)) return false;
    return true;
  });

  const withDist = withDistances(filtered, origin);

  // Radius with auto-expand
  let appliedRadius = filters.radius;
  let expandedFrom: RadiusMeters | null = null;
  let inRadius = ctx.ignoreRadius ? withDist : filterPlacesByRadius(withDist, appliedRadius, origin);

  if (origin && !ctx.exactRadius && !ctx.ignoreRadius && inRadius.length === 0) {
    const startIdx = EXPAND_LADDER.indexOf(filters.radius);
    for (let i = startIdx + 1; i < EXPAND_LADDER.length; i++) {
      const r = EXPAND_LADDER[i];
      const next = filterPlacesByRadius(withDist, r, origin);
      if (next.length > 0) {
        inRadius = next;
        expandedFrom = filters.radius;
        appliedRadius = r;
        break;
      }
    }
  }

  const ranked = rankPlacesForPet(inRadius, { ...ctx, now });
  return { places: ranked, appliedRadius, expandedFrom };
}

/** Default discovery filter state. */
export const DEFAULT_FILTERS: FilterState = {
  category: "all",
  animal: "all",
  radius: 3000,
  district: "all",
  openNow: false,
  emergency: false,
  verified: false,
  phone: false,
  allDay: false,
  fresh: false,
  sort: "best",
};
