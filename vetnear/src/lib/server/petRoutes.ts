// Shared guard for pet-card routes: accounts on, same origin, signed in,
// per-user write budget. Every query then runs under the user's own JWT, so
// the database (RLS, migration 008) has the final word.
import "server-only";
import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/auth/shared";
import { createServerRateLimiter } from "@/lib/security/serverRateLimit";
import { getUserClient, getUserSession, isAuthConfigured, type UserSession } from "@/lib/server/userAuth";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

const budgets = new Map<string, ReturnType<typeof createServerRateLimiter>>();
function budget(namespace: string, limit: number) {
  if (!budgets.has(namespace)) budgets.set(namespace, createServerRateLimiter({ namespace, limit, windowMs: 10 * 60_000 }));
  return budgets.get(namespace)!;
}

export type Guarded = { error: Response } | { session: UserSession; db: NonNullable<ReturnType<typeof getUserClient>> };

export async function guardPetRequest(req: Request, opts: { write: boolean; namespace?: string; limit?: number }): Promise<Guarded> {
  if (!isAuthConfigured()) return { error: NextResponse.json({ error: "Accounts disabled" }, { status: 503 }) };
  if (opts.write && !isSameOriginRequest(req)) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  const session = await getUserSession(req);
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  if (opts.write) {
    const rl = await budget(opts.namespace ?? "pets-write", opts.limit ?? 60)(`user:${session.user.id}`);
    if (!rl.allowed) return { error: NextResponse.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }) };
  }
  return { session, db: getUserClient(session.accessToken)! };
}

/** `?owner=` names the card's owner for shared cards; defaults to the caller. */
export function ownerFrom(req: Request, session: UserSession): string | null {
  const owner = new URL(req.url).searchParams.get("owner");
  if (!owner) return session.user.id;
  return isUuid(owner) ? owner.toLowerCase() : null;
}
