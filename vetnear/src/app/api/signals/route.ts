import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { clientKeyFromRequest, createServerRateLimiter } from "@/lib/security/serverRateLimit";
import { getPublicPlaces } from "@/lib/server/placesFeed";
import { readJsonBody } from "@/lib/server/requestBody";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { isSignalKind, SIGNAL_TTL_HOURS } from "@/lib/signals/model";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public write endpoint: 6 signals / 10 min / client.
const limit = createServerRateLimiter({ namespace: "signals", limit: 6, windowMs: 10 * 60_000 });
const PLACE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/;

async function knownPlace(placeId: string): Promise<boolean> {
  const { places } = await getPublicPlaces();
  return places.some((place) => place.id === placeId && isSearchablePublicPlace(place) && !isDemoPlace(place));
}

/**
 * POST /api/signals — { placeId, kind }
 * Stores a visitor's signal as `pending`. Nobody sees it until a moderator
 * approves it, and even then it never changes the record's status.
 */
export async function POST(req: Request): Promise<Response> {
  const rl = await limit(clientKeyFromRequest(req));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Забагато повідомлень. Спробуйте пізніше." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ ok: false, backend: "disabled" }, { status: 503 });

  const body = await readJsonBody(req, 1024);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.status });
  const input = (body.value && typeof body.value === "object" ? body.value : {}) as { placeId?: unknown; kind?: unknown };
  const placeId = typeof input.placeId === "string" ? input.placeId.trim() : "";
  if (!PLACE_ID.test(placeId) || !isSignalKind(input.kind)) {
    return NextResponse.json({ error: "placeId and a valid kind are required" }, { status: 422 });
  }
  if (!(await knownPlace(placeId))) return NextResponse.json({ error: "Place unavailable" }, { status: 409 });

  const id = `sig_${Date.now().toString(36)}_${randomBytes(6).toString("hex")}`;
  const { error } = await db.from("place_signals").insert({ id, place_id: placeId, kind: input.kind });
  if (error) {
    console.error("[api/signals] insert failed:", error.message);
    return NextResponse.json({ error: "Storage error" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, id, status: "pending" }, { status: 201 });
}

/** GET /api/signals?place=<id> — approved signals of the last 12 hours for one place. */
export async function GET(req: Request): Promise<Response> {
  const placeId = new URL(req.url).searchParams.get("place")?.trim() ?? "";
  if (!PLACE_ID.test(placeId)) return NextResponse.json({ error: "place is required" }, { status: 422 });
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ signals: [], backend: "disabled" }, { status: 503 });

  const since = new Date(Date.now() - SIGNAL_TTL_HOURS * 3_600_000).toISOString();
  const { data, error } = await db
    .from("place_signals")
    .select("id,place_id,kind,created_at")
    .eq("place_id", placeId)
    .eq("status", "approved")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    console.error("[api/signals] list failed:", error.message);
    return NextResponse.json({ error: "Storage error" }, { status: 500 });
  }
  return NextResponse.json(
    { signals: (data ?? []).map((row) => ({ id: row.id, placeId: row.place_id, kind: row.kind, createdAt: row.created_at, status: "approved" })) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
