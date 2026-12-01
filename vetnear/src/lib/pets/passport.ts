// Public QR passport (fail closed). The passport is a snapshot built from
// the card and the owner's settings, on the server. Only allow-listed fields
// can ever reach it; the chip NUMBER, health records and addresses never do.

import type { AnimalType, PetProfile } from "@/lib/types";

export const PASSPORT_FIELDS = ["name", "species", "breed", "photo", "chipped", "marks", "contact", "message"] as const;
export type PassportField = (typeof PASSPORT_FIELDS)[number];

export interface PassportSettings {
  fields: Record<PassportField, boolean>;
  /** Distinguishing marks — written for strangers, separate from the medical notes. */
  marks: string;
  phone: string;
  /** Telegram username without @. */
  telegram: string;
  message: string;
}

/** What strangers may see. Keys match the database allow-list trigger. */
export interface PassportSnapshot {
  name?: string;
  species?: AnimalType;
  breed?: string;
  photo?: string;
  chipped?: boolean;
  marks?: string;
  phone?: string;
  telegram?: string;
  message?: string;
}

export const DEFAULT_MESSAGE = "Якщо ви знайшли мене — зателефонуйте, будь ласка. Мене чекають вдома.";

export const DEFAULT_SETTINGS: PassportSettings = {
  fields: { name: true, species: true, breed: true, photo: true, chipped: true, marks: true, contact: false, message: true },
  marks: "",
  phone: "",
  telegram: "",
  message: DEFAULT_MESSAGE,
};

const SPECIES: AnimalType[] = ["cat", "dog", "bird", "rodent", "reptile", "exotic", "other"];
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** +380XXXXXXXXX only: a passport number must be callable as printed. */
export function normalizePhone(value: unknown): string {
  const digits = typeof value === "string" ? value.replace(/[^\d+]/g, "") : "";
  if (/^\+380\d{9}$/.test(digits)) return digits;
  if (/^380\d{9}$/.test(digits)) return `+${digits}`;
  if (/^0\d{9}$/.test(digits)) return `+38${digits}`;
  return "";
}

/** Telegram usernames: 5–32 of [A-Za-z0-9_], starting with a letter. */
export function normalizeTelegram(value: unknown): string {
  const raw = typeof value === "string" ? value.trim().replace(/^@/, "").replace(/^https?:\/\/t\.me\//i, "") : "";
  return /^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(raw) ? raw : "";
}

const PHOTO = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/** Rebuilds settings from untrusted input, field by field. */
export function sanitizeSettings(raw: unknown): PassportSettings {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawFields = (input.fields && typeof input.fields === "object" ? input.fields : {}) as Record<string, unknown>;
  const fields = Object.fromEntries(PASSPORT_FIELDS.map((f) => [f, rawFields[f] === true])) as Record<PassportField, boolean>;
  return {
    fields,
    marks: str(input.marks, 300),
    phone: normalizePhone(input.phone),
    telegram: normalizeTelegram(input.telegram),
    message: str(input.message, 200),
  };
}

/** The snapshot strangers will see: only what the owner switched on and actually filled. */
export function buildSnapshot(pet: PetProfile, settingsInput: PassportSettings): PassportSnapshot {
  const s = sanitizeSettings(settingsInput);
  const out: PassportSnapshot = {};
  if (s.fields.name && pet.name) out.name = str(pet.name, 60);
  if (s.fields.species && SPECIES.includes(pet.animalType)) out.species = pet.animalType;
  if (s.fields.breed && pet.breed) out.breed = str(pet.breed, 80);
  if (s.fields.photo && pet.photoUrl && PHOTO.test(pet.photoUrl) && pet.photoUrl.length <= 120_000) out.photo = pet.photoUrl;
  // Only the fact, never the number.
  if (s.fields.chipped) out.chipped = Boolean(pet.microchipNumber?.trim());
  if (s.fields.marks && s.marks) out.marks = s.marks;
  if (s.fields.contact && s.phone) out.phone = s.phone;
  if (s.fields.contact && s.telegram) out.telegram = s.telegram;
  if (s.fields.message && s.message) out.message = s.message;
  return out;
}

/** Reads a stored snapshot defensively for the public page. */
export function parseSnapshot(raw: unknown): PassportSnapshot | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const v = raw as Record<string, unknown>;
  const out: PassportSnapshot = {};
  if (str(v.name, 60)) out.name = str(v.name, 60);
  if (SPECIES.includes(v.species as AnimalType)) out.species = v.species as AnimalType;
  if (str(v.breed, 80)) out.breed = str(v.breed, 80);
  if (typeof v.photo === "string" && PHOTO.test(v.photo) && v.photo.length <= 120_000) out.photo = v.photo;
  if (typeof v.chipped === "boolean") out.chipped = v.chipped;
  if (str(v.marks, 300)) out.marks = str(v.marks, 300);
  if (normalizePhone(v.phone)) out.phone = normalizePhone(v.phone);
  if (normalizeTelegram(v.telegram)) out.telegram = normalizeTelegram(v.telegram);
  if (str(v.message, 200)) out.message = str(v.message, 200);
  return out;
}

export const isValidSlug = (slug: unknown): slug is string => typeof slug === "string" && /^[a-z0-9]{16}$/.test(slug);

export function passportPath(slug: string): string {
  return `/p/${slug}`;
}
