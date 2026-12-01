"use client";

// Browser side of family access: thin calls to /api/pets/[id]/access|invites
// and /api/invites. Every answer the interface acts on comes from the server;
// a failed call never grants anything (fail closed).
import type { PassportSettings, PassportSnapshot } from "@/lib/pets/passport";
import type { InviteSummary, MemberRole, PetAccess, PetRole, TransferOffer } from "@/lib/pets/sharing";
import type { PetProfile } from "@/lib/types";

const JSON_HEADERS = { "content-type": "application/json" };

export type Result<T> = { ok: true; data: T } | { ok: false; status: number; error?: string };

async function call<T>(href: string, init?: RequestInit): Promise<Result<T>> {
  try {
    const res = await fetch(href, { cache: "no-store", credentials: "same-origin", ...init });
    const body = (await res.json().catch(() => ({}))) as T & { error?: string };
    return res.ok ? { ok: true, data: body } : { ok: false, status: res.status, error: body?.error };
  } catch {
    return { ok: false, status: 0 };
  }
}

export type CardRef = Pick<PetProfile, "id" | "ownerId">;

/** Shared cards are addressed by their real owner; own cards by the caller. */
const url = (pet: Pick<PetProfile, "id" | "ownerId">, path: "access" | "invites" | "transfer") =>
  `/api/pets/${encodeURIComponent(pet.id)}/${path}${pet.ownerId ? `?owner=${encodeURIComponent(pet.ownerId)}` : ""}`;

export const roleOf = (pet: Pick<PetProfile, "sharedRole">): PetRole => pet.sharedRole ?? "owner";

export function loadAccess(pet: CardRef) {
  return call<{ access: PetAccess; invites: InviteSummary[] }>(url(pet, "access"));
}

export function changeRole(pet: CardRef, userId: string, role: MemberRole) {
  return call<{ ok: true }>(url(pet, "access"), { method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify({ userId, role }) });
}

/** The owner removes someone, or a member removes themselves (leaves). */
export function removeMember(pet: CardRef, userId: string) {
  return call<{ ok: true; left: boolean }>(url(pet, "access"), { method: "DELETE", headers: JSON_HEADERS, body: JSON.stringify({ userId }) });
}

export function createInvite(pet: CardRef, role: MemberRole, email: string) {
  return call<{ link: string; invite: InviteSummary }>(url(pet, "invites"), {
    method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ role, email: email.trim() || null }),
  });
}

export function revokeInvite(pet: CardRef, inviteId: string) {
  return call<{ ok: true }>(url(pet, "invites"), { method: "DELETE", headers: JSON_HEADERS, body: JSON.stringify({ inviteId }) });
}

// ── Handing a card over (owner → family member) ─────────────────────────────
export function offerTransfer(pet: CardRef, userId: string) {
  return call<{ transfer: TransferOffer }>(url(pet, "transfer"), { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ action: "offer", userId }) });
}

/** The recipient accepts; the database moves the card in one step. */
export function acceptTransfer(pet: CardRef) {
  return call<{ ok: boolean; error?: string; ownerId?: string; petId?: string }>(url(pet, "transfer"), { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ action: "accept" }) });
}

/** The owner withdraws the offer, or the recipient declines it. */
export function withdrawTransfer(pet: CardRef) {
  return call<{ ok: true }>(url(pet, "transfer"), { method: "DELETE", headers: JSON_HEADERS });
}

export interface InvitePreview { ok: boolean; error?: string; petName?: string; species?: string; role?: MemberRole; emailBound?: boolean; status?: string }
export interface InviteAccepted { ok: boolean; error?: string; ownerId?: string; petId?: string; role?: MemberRole; already?: boolean }

export function previewInvite(token: string) {
  return call<InvitePreview>("/api/invites", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ action: "preview", token }) });
}

export function acceptInvite(token: string) {
  return call<InviteAccepted>("/api/invites", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ action: "accept", token }) });
}

// ── Public passport (owner only) ────────────────────────────────────────────
export interface PassportState {
  enabled: boolean;
  slug: string | null;
  settings: PassportSettings;
  preview: PassportSnapshot;
  hasChip: boolean;
  hasPhoto: boolean;
}

const passportUrl = (petId: string) => `/api/pets/${encodeURIComponent(petId)}/passport`;

export function loadPassportState(petId: string) {
  return call<PassportState>(passportUrl(petId));
}

export function savePassport(petId: string, input: { enabled?: boolean; settings?: PassportSettings }) {
  return call<PassportState>(passportUrl(petId), { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify(input) });
}

/** A new address: the old link and every printed QR stop working. */
export function newPassportLink(petId: string) {
  return call<PassportState>(passportUrl(petId), { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ action: "new-link" }) });
}
