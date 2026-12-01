import { NextResponse } from "next/server";
import { isValidPetId } from "@/lib/pets/cloudModel";
import { isMemberRole, maskEmail, type InviteSummary, type PetAccess } from "@/lib/pets/sharing";
import { readJsonBody } from "@/lib/server/requestBody";
import { guardPetRequest, isUuid, ownerFrom } from "@/lib/server/petRoutes";
import { withSession } from "@/lib/server/userAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** GET /api/pets/:id/access[?owner=] — owner, members, your role; open invites for the owner. */
export async function GET(req: Request, ctx: Context): Promise<Response> {
  const { id } = await ctx.params;
  if (!isValidPetId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 422 });
  const guard = await guardPetRequest(req, { write: false });
  if ("error" in guard) return guard.error;
  const { session, db } = guard;
  const owner = ownerFrom(req, session);
  if (!owner) return withSession(NextResponse.json({ error: "Invalid owner" }, { status: 422 }), session);

  const { data, error } = await db.rpc("pet_access", { p_owner: owner, p_pet: id });
  if (error) console.error("[api/access] failed:", error.message);
  if (error || !data) return withSession(NextResponse.json({ error: "Not found" }, { status: 404 }), session);
  const raw = data as PetAccess;
  // Members see the family list with masked addresses; only the owner, who
  // invited them, sees addresses in full.
  const access: PetAccess = raw.you === "owner" ? raw : {
    ...raw,
    owner: { ...raw.owner, email: maskEmail(raw.owner.email) },
    members: raw.members.map((m) => ({ ...m, email: m.userId === session.user.id ? m.email : maskEmail(m.email) })),
  };
  let invites: InviteSummary[] = [];
  if (access.you === "owner") {
    const res = await db.from("pet_invites").select("id, role, email, created_at, expires_at")
      .eq("owner_id", owner).eq("pet_id", id).is("accepted_at", null).is("revoked_at", null)
      .gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false });
    invites = (res.data ?? []).map((r: Record<string, string>) => ({ id: r.id, role: r.role as InviteSummary["role"], email: r.email ?? null, createdAt: r.created_at, expiresAt: r.expires_at }));
  }
  return withSession(NextResponse.json({ access, invites }), session);
}

/** PATCH { userId, role } — the owner changes a member's role. */
export async function PATCH(req: Request, ctx: Context): Promise<Response> {
  const { id } = await ctx.params;
  if (!isValidPetId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 422 });
  const guard = await guardPetRequest(req, { write: true, namespace: "pet-access", limit: 60 });
  if ("error" in guard) return guard.error;
  const { session, db } = guard;
  const body = await readJsonBody(req, 2048);
  const input = (body.ok ? body.value : null) as { userId?: unknown; role?: unknown } | null;
  if (!isUuid(input?.userId) || !isMemberRole(input?.role)) return withSession(NextResponse.json({ error: "Invalid input" }, { status: 422 }), session);

  const { data, error } = await db.from("pet_members").update({ role: input.role })
    .eq("owner_id", session.user.id).eq("pet_id", id).eq("user_id", input.userId).select("user_id");
  if (error || !data?.length) return withSession(NextResponse.json({ error: "Not found" }, { status: 404 }), session);
  return withSession(NextResponse.json({ ok: true }), session);
}

/**
 * DELETE { userId }[?owner=] — the owner removes someone, or a member leaves
 * (userId = self, owner = the card's owner). The database allows nothing else.
 */
export async function DELETE(req: Request, ctx: Context): Promise<Response> {
  const { id } = await ctx.params;
  if (!isValidPetId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 422 });
  const guard = await guardPetRequest(req, { write: true, namespace: "pet-access", limit: 60 });
  if ("error" in guard) return guard.error;
  const { session, db } = guard;
  const owner = ownerFrom(req, session);
  const body = await readJsonBody(req, 2048);
  const userId = ((body.ok ? body.value : null) as { userId?: unknown } | null)?.userId;
  if (!owner || !isUuid(userId)) return withSession(NextResponse.json({ error: "Invalid input" }, { status: 422 }), session);

  const { data, error } = await db.from("pet_members").delete().eq("owner_id", owner).eq("pet_id", id).eq("user_id", userId).select("user_id");
  if (error || !data?.length) return withSession(NextResponse.json({ error: "Not found" }, { status: 404 }), session);
  return withSession(NextResponse.json({ ok: true, left: userId === session.user.id }), session);
}
