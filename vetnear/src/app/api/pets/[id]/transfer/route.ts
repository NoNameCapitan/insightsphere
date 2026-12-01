import { NextResponse } from "next/server";
import { isValidPetId } from "@/lib/pets/cloudModel";
import { readJsonBody } from "@/lib/server/requestBody";
import { guardPetRequest, isUuid, ownerFrom } from "@/lib/server/petRoutes";
import { withSession } from "@/lib/server/userAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * Handing a card over to a family member (migration 010).
 *   POST { action: "offer", userId }            — the owner offers the card (replaces an open offer);
 *   POST ?owner=<uuid> { action: "accept" }     — the recipient accepts; the database does the move.
 * The database decides: only the owner may offer, only to a current member;
 * only that member may accept.
 */
export async function POST(req: Request, ctx: Context): Promise<Response> {
  const { id } = await ctx.params;
  if (!isValidPetId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 422 });
  const guard = await guardPetRequest(req, { write: true, namespace: "pet-transfer", limit: 20 });
  if ("error" in guard) return guard.error;
  const { session, db } = guard;
  const body = await readJsonBody(req, 1024);
  const input = (body.ok ? body.value : null) as { action?: unknown; userId?: unknown } | null;

  if (input?.action === "accept") {
    const owner = ownerFrom(req, session);
    if (!owner || owner === session.user.id) return withSession(NextResponse.json({ error: "Invalid owner" }, { status: 422 }), session);
    const { data, error } = await db.rpc("accept_pet_transfer", { p_owner: owner, p_pet: id });
    if (error) {
      console.error("[api/transfer] accept failed:", error.message);
      return withSession(NextResponse.json({ ok: false, error: "storage" }, { status: 500 }), session);
    }
    const result = (data ?? { ok: false, error: "not_found" }) as { ok: boolean; error?: string };
    return withSession(NextResponse.json(result, { status: result.ok ? 200 : 409 }), session);
  }

  if (input?.action !== "offer" || !isUuid(input.userId) || input.userId.toLowerCase() === session.user.id) {
    return withSession(NextResponse.json({ error: "Invalid input" }, { status: 422 }), session);
  }
  const toUser = input.userId.toLowerCase();
  await db.from("pet_transfers").delete().eq("owner_id", session.user.id).eq("pet_id", id);
  const { data, error } = await db.from("pet_transfers")
    .insert({ owner_id: session.user.id, pet_id: id, to_user: toUser })
    .select("to_user, created_at, expires_at").single();
  if (error || !data) {
    const notMember = /foreign key/i.test(error?.message ?? "");
    if (!notMember) console.error("[api/transfer] offer failed:", error?.message);
    return withSession(NextResponse.json({ error: notMember ? "Not a member" : "Forbidden" }, { status: notMember ? 422 : 403 }), session);
  }
  const row = data as { to_user: string; created_at: string; expires_at: string };
  return withSession(NextResponse.json({ transfer: { toUserId: row.to_user, createdAt: row.created_at, expiresAt: row.expires_at } }), session);
}

/** DELETE [?owner=<uuid>] — the owner withdraws the offer, or the recipient declines it. */
export async function DELETE(req: Request, ctx: Context): Promise<Response> {
  const { id } = await ctx.params;
  if (!isValidPetId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 422 });
  const guard = await guardPetRequest(req, { write: true, namespace: "pet-transfer", limit: 20 });
  if ("error" in guard) return guard.error;
  const { session, db } = guard;
  const owner = ownerFrom(req, session);
  if (!owner) return withSession(NextResponse.json({ error: "Invalid owner" }, { status: 422 }), session);
  const { data, error } = await db.from("pet_transfers").delete().eq("owner_id", owner).eq("pet_id", id).select("pet_id");
  if (error || !data?.length) return withSession(NextResponse.json({ error: "Not found" }, { status: 404 }), session);
  return withSession(NextResponse.json({ ok: true }), session);
}
