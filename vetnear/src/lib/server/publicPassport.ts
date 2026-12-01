// Reads a public passport for /p/[slug]. Anonymous, through the database
// function public_passport() only: it returns the allow-listed snapshot of an
// ENABLED passport and nothing else (migration 008). Rate-limited per address
// so slugs cannot be enumerated.
import "server-only";
import { isValidSlug, parseSnapshot, type PassportSnapshot } from "@/lib/pets/passport";
import { createServerRateLimiter } from "@/lib/security/serverRateLimit";
import { getAuthClient } from "@/lib/server/userAuth";

export type PublicPassport =
  | { kind: "ok"; snapshot: PassportSnapshot; updatedAt: string | null }
  | { kind: "off" }
  | { kind: "limited" }
  | { kind: "unavailable" };

const limiter = createServerRateLimiter({ namespace: "passport-view", limit: 120, windowMs: 10 * 60_000 });

export async function loadPublicPassport(slug: string, clientKey: string): Promise<PublicPassport> {
  if (!isValidSlug(slug)) return { kind: "off" };
  const rl = await limiter(`ip:${clientKey}`);
  if (!rl.allowed) return { kind: "limited" };
  const db = getAuthClient();
  if (!db) return { kind: "unavailable" };
  const { data, error } = await db.rpc("public_passport", { p_slug: slug });
  if (error) {
    console.error("[passport] read failed:", error.message);
    return { kind: "unavailable" };
  }
  const row = data as { snapshot?: unknown; updatedAt?: unknown } | null;
  const snapshot = parseSnapshot(row?.snapshot);
  if (!row || !snapshot) return { kind: "off" };
  return { kind: "ok", snapshot, updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : null };
}
