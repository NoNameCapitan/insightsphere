// Server side of the public passport: the snapshot is always rebuilt from the
// card as stored in the database plus the owner's saved settings.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rowToPet, type PetRow } from "@/lib/pets/cloudModel";
import { buildSnapshot, DEFAULT_SETTINGS, sanitizeSettings, type PassportSettings } from "@/lib/pets/passport";
import type { PetProfile } from "@/lib/types";

export interface PassportRow { slug: string; enabled: boolean; settings: unknown; snapshot: unknown; updated_at: string }

export async function loadOwnPet(db: SupabaseClient, ownerId: string, petId: string): Promise<PetProfile | null> {
  const { data } = await db.from("pets").select("*").eq("owner_id", ownerId).eq("id", petId).maybeSingle();
  return data ? rowToPet(data as PetRow) : null;
}

export async function loadPassport(db: SupabaseClient, ownerId: string, petId: string): Promise<PassportRow | null> {
  const { data } = await db.from("pet_passports").select("slug, enabled, settings, snapshot, updated_at").eq("owner_id", ownerId).eq("pet_id", petId).maybeSingle();
  return (data as PassportRow | null) ?? null;
}

export function settingsOf(row: PassportRow | null): PassportSettings {
  return row ? sanitizeSettings(row.settings) : DEFAULT_SETTINGS;
}

/** After the owner edits the card, keep an existing passport in step with it. */
export async function refreshPassportSnapshot(db: SupabaseClient, ownerId: string, pet: PetProfile): Promise<void> {
  const row = await loadPassport(db, ownerId, pet.id);
  if (!row) return;
  const { error } = await db.from("pet_passports").update({ snapshot: buildSnapshot(pet, settingsOf(row)) }).eq("owner_id", ownerId).eq("pet_id", pet.id);
  if (error) console.error("[passport] refresh failed:", error.message);
}
