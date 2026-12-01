// Unguessable secrets for invites and passport links. Invite tokens are shown
// to the owner once and stored only as a SHA-256 hash.
import "server-only";
import { createHash, randomBytes } from "node:crypto";

export function newInviteToken(): string {
  return randomBytes(24).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export const isPlausibleToken = (token: unknown): token is string => typeof token === "string" && /^[A-Za-z0-9_-]{24,64}$/.test(token);

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

/** 16 characters of [a-z0-9]: about 82 bits, enough that nobody guesses a passport. */
export function newPassportSlug(): string {
  const bytes = randomBytes(32);
  let out = "";
  for (const byte of bytes) {
    if (byte >= 252) continue; // keep the distribution uniform over 36 symbols
    out += ALPHABET[byte % 36];
    if (out.length === 16) return out;
  }
  return newPassportSlug();
}
