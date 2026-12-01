import { NextResponse } from "next/server";
import { hashToken, isPlausibleToken } from "@/lib/server/petTokens";
import { readJsonBody } from "@/lib/server/requestBody";
import { guardPetRequest } from "@/lib/server/petRoutes";
import { withSession } from "@/lib/server/userAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST { action: "preview" | "accept", token } — for the invited person.
 * Both run under their own JWT through database functions (migration 008),
 * which check expiry, revocation, single use and the bound e-mail.
 */
export async function POST(req: Request): Promise<Response> {
  const guard = await guardPetRequest(req, { write: true, namespace: "pet-invite-accept", limit: 30 });
  if ("error" in guard) return guard.error;
  const { session, db } = guard;
  const body = await readJsonBody(req, 1024);
  const input = (body.ok ? body.value : null) as { action?: unknown; token?: unknown } | null;
  if (!isPlausibleToken(input?.token) || (input.action !== "preview" && input.action !== "accept")) {
    return withSession(NextResponse.json({ ok: false, error: "not_found" }, { status: 422 }), session);
  }
  const fn = input.action === "preview" ? "pet_invite_preview" : "accept_pet_invite";
  const { data, error } = await db.rpc(fn, { p_token_hash: hashToken(input.token) });
  if (error) {
    console.error("[api/invites] rpc failed:", error.message);
    return withSession(NextResponse.json({ ok: false, error: "storage" }, { status: 500 }), session);
  }
  return withSession(NextResponse.json(data ?? { ok: false, error: "not_found" }), session);
}
