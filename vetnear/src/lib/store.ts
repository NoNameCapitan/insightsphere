"use client";
// Public catalogue. Legacy drafts/overrides on a phone are not evidence.
import { PLACES } from "@/lib/data/places";
import { isPlaceLike, mergePlaceLayers } from "@/lib/places/publish";
import type { Place } from "@/lib/types";

// ── Server-published layer (v1.9) ──────────────────────────────────────────
// Filled once per page load from /api/places/published. Held in module memory:
// it is a cache of public data, not user state, so it must not go to
// localStorage where it would go stale behind a moderation change.
let publishedLayer: Place[] = [];
let hydration: Promise<Place[]> | null = null;

/**
 * Fetch the server-published places and merge them into subsequent getPlaces()
 * calls. Safe to call repeatedly — the request is made once per page load.
 * Resolves to an empty array when the backend is disabled (demo mode).
 */
export function hydratePublishedPlaces(): Promise<Place[]> {
  if (typeof window === "undefined") return Promise.resolve([]);
  if (hydration) return hydration;
  hydration = fetch("/api/places/published")
    .then((r) => (r.ok ? r.json() : { places: [] }))
    .then((body: { places?: unknown }) => {
      publishedLayer = Array.isArray(body.places) ? body.places.filter(isPlaceLike) : [];
      return publishedLayer;
    })
    .catch(() => {
      // Network failure must not blank the listing: keep the seed layer.
      publishedLayer = [];
      return publishedLayer;
    });
  return hydration;
}

/** Test/SSR seam. */
export function __setPublishedLayer(places: Place[]): void {
  publishedLayer = places;
}

/** Never let an old device snapshot bring synthetic hours or ratings back into public search. */
export function getPlaces(): Place[] {
  return mergePlaceLayers(PLACES, publishedLayer);
}

export function getPlaceBySlug(slug: string): Place | null {
  return getPlaces().find((p) => p.slug === slug || p.id === slug) ?? null;
}

