// Server side of the public passport: the owner's card and saved settings.
// The public page itself builds its snapshot in the database (migration 009).
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rowToPet, type PetRow } from "@/lib/pets/cloudModel";
import { DEFAULT_SETTINGS, sanitizeSettings, type PassportSettings } from "@/lib/pets/passport";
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
