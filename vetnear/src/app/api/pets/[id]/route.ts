import { NextResponse } from "next/server";
import { MAX_PET_BODY_BYTES, isValidPetId, petToRow, rowToPet, sanitizePet, type PetRow } from "@/lib/pets/cloudModel";
import { readJsonBody } from "@/lib/server/requestBody";
import { guardPetRequest, ownerFrom } from "@/lib/server/petRoutes";
import { withSession } from "@/lib/server/userAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * PUT /api/pets/:id[?owner=<uuid>] — saves a card. Without `owner` (or with
 * the caller's id) it creates or replaces the caller's own card; with another
 * owner it updates a card shared with the caller, which the database allows
 * only for editors (and never lets them change the owner or the id).
 */
export async function PUT(req: Request, ctx: Context): Promise<Response> {
  const { id } = await ctx.params;
  if (!isValidPetId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 422 });
  const guard = await guardPetRequest(req, { write: true });
  if ("error" in guard) return guard.error;
  const { session, db } = guard;
  const owner = ownerFrom(req, session);
  if (!owner) return withSession(NextResponse.json({ error: "Invalid owner" }, { status: 422 }), session);

  const body = await readJsonBody(req, MAX_PET_BODY_BYTES);
  if (!body.ok) return withSession(NextResponse.json({ error: body.error }, { status: body.status }), session);
  const clean = sanitizePet((body.value as { pet?: unknown } | null)?.pet, id);
  if (!clean.ok) return withSession(NextResponse.json({ error: clean.error }, { status: 422 }), session);

  if (owner !== session.user.id) {
    const { data, error } = await db.from("pets").update(petToRow(clean.pet)).eq("owner_id", owner).eq("id", id).select("*").maybeSingle();
    if (error) console.error("[api/pets] shared save failed:", error.message);
    if (error || !data) return withSession(NextResponse.json({ error: "Forbidden" }, { status: 403 }), session);
    return withSession(NextResponse.json({ pet: rowToPet(data as PetRow) }), session);
  }

  // A card this account once owned and has handed over: a stale device must
  // not recreate it as a private copy (the new owner keeps the real one).
  const membership = await db.from("pet_members").select("owner_id").eq("user_id", session.user.id).eq("pet_id", id).limit(1);
  if (membership.data?.length) {
    const own = await db.from("pets").select("id").eq("owner_id", session.user.id).eq("id", id).maybeSingle();
    if (!own.data) return withSession(NextResponse.json({ error: "Moved" }, { status: 409 }), session);
  }

  // owner_id is set explicitly from the verified session; RLS re-checks it.
  const { data, error } = await db
    .from("pets")
    .upsert({ ...petToRow(clean.pet), owner_id: session.user.id }, { onConflict: "owner_id,id" })
    .select("*")
    .single();
  if (error) {
    const limit = /pet limit reached/i.test(error.message);
    if (!limit) console.error("[api/pets] save failed:", error.message);
    return withSession(
      NextResponse.json({ error: limit ? "Pet limit reached" : "Storage error" }, { status: limit ? 409 : 500 }),
      session,
    );
  }
  // The public passport is built from the live card on every read (migration 009).
  return withSession(NextResponse.json({ pet: rowToPet(data as PetRow) }), session);
}

/** DELETE /api/pets/:id — only the owner deletes a card (members leave via /access). */
export async function DELETE(req: Request, ctx: Context): Promise<Response> {
  const { id } = await ctx.params;
  if (!isValidPetId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 422 });
  const guard = await guardPetRequest(req, { write: true });
  if ("error" in guard) return guard.error;
  const { session, db } = guard;
  const owner = ownerFrom(req, session);
  if (owner !== session.user.id) return withSession(NextResponse.json({ error: "Only the owner can delete a card" }, { status: 403 }), session);

  const { error } = await db.from("pets").delete().eq("owner_id", session.user.id).eq("id", id);
  if (error) {
    console.error("[api/pets] delete failed:", error.message);
    return withSession(NextResponse.json({ error: "Storage error" }, { status: 500 }), session);
  }
  return withSession(NextResponse.json({ ok: true }), session);
}
