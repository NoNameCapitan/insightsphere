import { NextResponse } from "next/server";
import { isValidPetId } from "@/lib/pets/cloudModel";
import { buildSnapshot, sanitizeSettings } from "@/lib/pets/passport";
import { loadOwnPet, loadPassport, settingsOf } from "@/lib/server/passportStore";
import { newPassportSlug } from "@/lib/server/petTokens";
import { readJsonBody } from "@/lib/server/requestBody";
import { guardPetRequest } from "@/lib/server/petRoutes";
import { withSession } from "@/lib/server/userAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** The passport state the owner's panel needs. Members get 404: the owner decides. */
async function state(db: Parameters<typeof loadPassport>[0], ownerId: string, petId: string) {
  const pet = await loadOwnPet(db, ownerId, petId);
  if (!pet) return null;
  const row = await loadPassport(db, ownerId, petId);
  const settings = settingsOf(row);
  return {
    enabled: row?.enabled ?? false,
    slug: row?.slug ?? null,
    settings,
    preview: buildSnapshot(pet, settings),
    hasChip: Boolean(pet.microchipNumber?.trim()),
    hasPhoto: Boolean(pet.photoUrl),
  };
}

export async function GET(req: Request, ctx: Context): Promise<Response> {
  const { id } = await ctx.params;
  if (!isValidPetId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 422 });
  const guard = await guardPetRequest(req, { write: false });
  if ("error" in guard) return guard.error;
  const result = await state(guard.db, guard.session.user.id, id);
  if (!result) return withSession(NextResponse.json({ error: "Not found" }, { status: 404 }), guard.session);
  return withSession(NextResponse.json(result), guard.session);
}

/**
 * PUT { enabled?, settings? } — saves the owner's choices and rebuilds the
 * public snapshot from the card as stored (never from browser-sent card data).
 */
export async function PUT(req: Request, ctx: Context): Promise<Response> {
  const { id } = await ctx.params;
  if (!isValidPetId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 422 });
  const guard = await guardPetRequest(req, { write: true, namespace: "pet-passport", limit: 60 });
  if ("error" in guard) return guard.error;
  const { session, db } = guard;
  const owner = session.user.id;
  const pet = await loadOwnPet(db, owner, id);
  if (!pet) return withSession(NextResponse.json({ error: "Not found" }, { status: 404 }), session);

  const body = await readJsonBody(req, 4096);
  const input = (body.ok ? body.value : null) as { enabled?: unknown; settings?: unknown } | null;
  const row = await loadPassport(db, owner, id);
  const settings = input?.settings !== undefined ? sanitizeSettings(input.settings) : settingsOf(row);
  const enabled = typeof input?.enabled === "boolean" ? input.enabled : row?.enabled ?? false;
  const values = { settings, snapshot: buildSnapshot(pet, settings), enabled };
  const { error } = row
    ? await db.from("pet_passports").update(values).eq("owner_id", owner).eq("pet_id", id)
    : await db.from("pet_passports").insert({ ...values, owner_id: owner, pet_id: id, slug: newPassportSlug() });
  if (error) {
    console.error("[api/passport] save failed:", error.message);
    return withSession(NextResponse.json({ error: "Storage error" }, { status: 500 }), session);
  }
  return withSession(NextResponse.json(await state(db, owner, id)), session);
}

/** POST { action: "new-link" } — a new address; the old link and printed QR stop working. */
export async function POST(req: Request, ctx: Context): Promise<Response> {
  const { id } = await ctx.params;
  if (!isValidPetId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 422 });
  const guard = await guardPetRequest(req, { write: true, namespace: "pet-passport", limit: 20 });
  if ("error" in guard) return guard.error;
  const { session, db } = guard;
  const body = await readJsonBody(req, 512);
  if ((body.ok ? (body.value as { action?: unknown } | null)?.action : null) !== "new-link") {
    return withSession(NextResponse.json({ error: "Invalid input" }, { status: 422 }), session);
  }
  const { data, error } = await db.from("pet_passports").update({ slug: newPassportSlug() }).eq("owner_id", session.user.id).eq("pet_id", id).select("slug");
  if (error || !data?.length) return withSession(NextResponse.json({ error: "Not found" }, { status: 404 }), session);
  return withSession(NextResponse.json(await state(db, session.user.id, id)), session);
}
