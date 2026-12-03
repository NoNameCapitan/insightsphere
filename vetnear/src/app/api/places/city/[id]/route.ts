import { NextResponse } from "next/server";
import { cityById, KYIV_ID } from "@/lib/cities";
import { normalizeOsm, OSM_ATTRIBUTION, overpassQuery } from "@/lib/cities/osm";
import { fromOverpass, OverpassUnavailable } from "@/lib/cities/overpass";
import type { Place } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DAY = 86_400;
/** Warm-instance memory: one city's open-map records, reused for a day. */
const memory = new Map<string, { at: number; body: CityPlacesBody }>();

export interface CityPlacesBody {
  city: string;
  source: "openstreetmap";
  attribution: string;
  fetchedAt: string;
  places: Place[];
}

/**
 * GET /api/places/city/:id — open-map records (OpenStreetMap) for one city.
 *
 * Kyiv is answered from the checked dataset that ships with the page, so it
 * is not served here. Responses are cached at the edge for a day; if every
 * Overpass server fails, the page says so and keeps its other paths open.
 * The 503 names each server's answer ("host: status") so a failure can be
 * read from the outside; the hosting log gets the same line. Neither holds
 * anything about the reader.
 */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  const city = cityById(id);
  if (!city || city.id === KYIV_ID) return NextResponse.json({ error: "unknown_city" }, { status: 404 });

  const cached = memory.get(city.id);
  if (cached && Date.now() - cached.at < DAY * 1000) {
    return NextResponse.json(cached.body, { headers: { "Cache-Control": `public, s-maxage=${DAY}, stale-while-revalidate=${DAY * 7}` } });
  }
  try {
    const fetchedAt = new Date().toISOString();
    const places = normalizeOsm(await fromOverpass(overpassQuery(city)), city, fetchedAt);
    const body: CityPlacesBody = { city: city.id, source: "openstreetmap", attribution: OSM_ATTRIBUTION, fetchedAt, places };
    memory.set(city.id, { at: Date.now(), body });
    return NextResponse.json(body, { headers: { "Cache-Control": `public, s-maxage=${DAY}, stale-while-revalidate=${DAY * 7}` } });
  } catch (error) {
    const reasons = error instanceof OverpassUnavailable ? error.reasons : ["unexpected"];
    console.warn(`[open-map] ${city.id}: ${reasons.join(", ")}`);
    if (cached) return NextResponse.json(cached.body, { headers: { "Cache-Control": "public, s-maxage=600" } });
    return NextResponse.json({ error: "open_map_unavailable", reasons }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
