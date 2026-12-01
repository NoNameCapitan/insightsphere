import { NextResponse } from "next/server";
import { isValidPetId } from "@/lib/pets/cloudModel";
import { isMemberRole, normalizeInviteEmail } from "@/lib/pets/sharing";
import { hashToken, newInviteToken } from "@/lib/server/petTokens";
import { readJsonBody } from "@/lib/server/requestBody";
import { guardPetRequest, isUuid } from "@/lib/server/petRoutes";
import { withSession } from "@/lib/server/userAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/**
 * POST { role, email? } — the owner creates a single-use, 7-day invite link.
 * The token is returned once and stored only as a hash; VetNear sends no mail:
 * the owner shares the link themselves. RLS allows this for the owner only.
 */
export async function POST(req: Request, ctx: Context): Promise<Response> {
  const { id } = await ctx.params;
  if (!isValidPetId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 422 });
  const guard = await guardPetRequest(req, { write: true, namespace: "pet-invite", limit: 20 });
  if ("error" in guard) return guard.error;
  const { session, db } = guard;
  const body = await readJsonBody(req, 2048);
  const input = (body.ok ? body.value : null) as { role?: unknown; email?: unknown } | null;
  const email = normalizeInviteEmail(input?.email);
  if (!isMemberRole(input?.role) || email === undefined) return withSession(NextResponse.json({ error: "Invalid input" }, { status: 422 }), session);
  if (email && email === session.user.email?.toLowerCase()) return withSession(NextResponse.json({ error: "Own address" }, { status: 422 }), session);

  const token = newInviteToken();
  const { data, error } = await db.from("pet_invites")
    .insert({ owner_id: session.user.id, pet_id: id, token_hash: hashToken(token), role: input.role, email })
    .select("id, role, email, created_at, expires_at").single();
  if (error || !data) {
    const limit = /invite limit/i.test(error?.message ?? "");
    if (!limit) console.error("[api/invites] create failed:", error?.message);
    return withSession(NextResponse.json({ error: limit ? "Invite limit reached" : "Forbidden" }, { status: limit ? 409 : 403 }), session);
  }
  const link = `${new URL(req.url).origin}/share/${token}`;
  return withSession(NextResponse.json({
    link,
    invite: { id: data.id, role: data.role, email: data.email ?? null, createdAt: data.created_at, expiresAt: data.expires_at },
  }), session);
}

/** DELETE { inviteId } — the owner revokes an open invite. */
export async function DELETE(req: Request, ctx: Context): Promise<Response> {
  const { id } = await ctx.params;
  if (!isValidPetId(id)) return NextResponse.json({ error: "Invalid id" }, { status: 422 });
  const guard = await guardPetRequest(req, { write: true, namespace: "pet-invite", limit: 40 });
  if ("error" in guard) return guard.error;
  const { session, db } = guard;
  const body = await readJsonBody(req, 1024);
  const inviteId = ((body.ok ? body.value : null) as { inviteId?: unknown } | null)?.inviteId;
  if (!isUuid(inviteId)) return withSession(NextResponse.json({ error: "Invalid input" }, { status: 422 }), session);
  const { data, error } = await db.from("pet_invites").update({ revoked_at: new Date().toISOString() })
    .eq("id", inviteId).eq("owner_id", session.user.id).eq("pet_id", id).is("accepted_at", null).select("id");
  if (error || !data?.length) return withSession(NextResponse.json({ error: "Not found" }, { status: 404 }), session);
  return withSession(NextResponse.json({ ok: true }), session);
}
