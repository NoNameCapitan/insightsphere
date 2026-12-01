import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import type { Place } from "@/lib/types";

/**
 * "Your clinic" in urgent mode: saved vet clinics the owner already trusts,
 * in the order they saved them. Fail closed — only public, non-demo clinics
 * with a phone, drawn from the places the urgent screen may show at all
 * (so a clinic closed by the alert policy never sneaks back in here).
 */
export function yourClinics(eligible: Place[], savedIds: string[], limit = 3): Place[] {
  const byId = new Map(eligible.map((place) => [place.id, place]));
  return savedIds
    .flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []))
    .filter((place) => (place.category === "veterinary_clinic" || place.category === "emergency_vet")
      && Boolean(place.phone?.trim()) && isSearchablePublicPlace(place) && !isDemoPlace(place))
    .slice(0, limit);
}
