import { NextResponse } from "next/server";
import { authenticateModerator } from "@/lib/server/moderatorAuth";
import { readJsonBody } from "@/lib/server/requestBody";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/admin/signals — the latest visitor signals, pending first. */
export async function GET(req: Request): Promise<Response> {
  if (!(await authenticateModerator(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: "Backend disabled" }, { status: 503 });

  const { data, error } = await db
    .from("place_signals")
    .select("id,place_id,kind,status,created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    console.error("[api/admin/signals] list failed:", error.message);
    return NextResponse.json({ error: "Storage error" }, { status: 500 });
  }
  const signals = (data ?? []).map((row) => ({ id: row.id, placeId: row.place_id, kind: row.kind, status: row.status, createdAt: row.created_at }));
  signals.sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));
  return NextResponse.json({ signals });
}

/** PATCH /api/admin/signals — { id, status: "approved" | "rejected" }. Approval shows it; it never verifies anything. */
export async function PATCH(req: Request): Promise<Response> {
  const identity = await authenticateModerator(req);
  if (!identity) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ error: "Backend disabled" }, { status: 503 });
  const body = await readJsonBody(req, 1024);
  if (!body.ok) return NextResponse.json({ error: body.error }, { status: body.status });
  const input = (body.value && typeof body.value === "object" ? body.value : {}) as { id?: unknown; status?: unknown };
  const id = typeof input.id === "string" ? input.id.slice(0, 80) : "";
  if (!id || (input.status !== "approved" && input.status !== "rejected")) {
    return NextResponse.json({ error: "id and status approved|rejected are required" }, { status: 422 });
  }
  const moderator = identity.label.slice(0, 120);
  const { error } = await db.from("place_signals")
    .update({ status: input.status, moderated_at: new Date().toISOString(), moderated_by: moderator })
    .eq("id", id);
  if (error) {
    console.error("[api/admin/signals] update failed:", error.message);
    return NextResponse.json({ error: "Storage error" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
