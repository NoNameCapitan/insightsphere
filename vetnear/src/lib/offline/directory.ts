// The offline phone book: what the emergency screen can still offer when the
// network is gone (outages, a basement shelter, a dead mobile signal).
// Fail closed: only public, non-demo places with a real phone number; a
// round-the-clock mark only after a phone confirmation; nothing invented.

import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { isPhoneConfirmedEmergency } from "@/lib/data/verification";
import { isValidUaPhone } from "@/lib/data/quality";
import { recordEvidence } from "@/lib/data/recordEvidence";
import { districtLabel } from "@/lib/labels";
import type { Place, PlaceCategory } from "@/lib/types";

export interface OfflinePlace {
  id: string;
  name: string;
  category: PlaceCategory;
  address: string;
  district: string;
  phone: string;
  /** True only for a phone-confirmed urgent provider. */
  confirmedUrgent: boolean;
  /** A candidate whose details nobody has checked yet: shown, but labelled. */
  underReview: boolean;
  lastVerifiedAt: string | null;
}

const CLINIC_CATEGORIES: PlaceCategory[] = ["emergency_vet", "veterinary_clinic"];

export function toOfflinePlace(place: Place): OfflinePlace | null {
  const phone = place.phone?.trim();
  if (!phone || !isValidUaPhone(phone) || !isSearchablePublicPlace(place) || isDemoPlace(place) || place.openSourceCheck?.outcome === "not_found") return null;
  return {
    id: place.id,
    name: place.name,
    category: place.category,
    address: place.address?.trim() ?? "",
    district: place.district ? districtLabel(place.district) : "",
    phone,
    confirmedUrgent: isPhoneConfirmedEmergency(place),
    underReview: place.verificationStatus === "needs_review",
    lastVerifiedAt: recordEvidence(place).isoDay,
  };
}

/** Every place that can be called without the network, keyed by id. */
export function offlinePhoneBook(places: Place[]): OfflinePlace[] {
  return places.flatMap((place) => {
    const entry = toOfflinePlace(place);
    return entry ? [entry] : [];
  });
}

/** Clinics grouped by district: confirmed urgent first, then checked records, then by name. */
export function offlineClinicsByDistrict(book: OfflinePlace[]): { district: string; clinics: OfflinePlace[] }[] {
  const groups = new Map<string, OfflinePlace[]>();
  for (const entry of book) {
    if (!CLINIC_CATEGORIES.includes(entry.category)) continue;
    const key = entry.district || "Інші райони";
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "uk"))
    .map(([district, clinics]) => ({
      district,
      clinics: clinics.sort((a, b) => Number(b.confirmedUrgent) - Number(a.confirmedUrgent)
        || Number(a.underReview) - Number(b.underReview) || a.name.localeCompare(b.name, "uk")),
    }));
}

/** Newest verification date in the book: the honest "as of" for the whole list. */
export function offlineDataDate(book: OfflinePlace[]): string | null {
  return book.reduce<string | null>((latest, entry) => {
    const date = entry.lastVerifiedAt?.slice(0, 10) ?? null;
    return date && (!latest || date > latest) ? date : latest;
  }, null);
}

/** Saved first, then recently viewed; only those we can actually call. */
export function personalOfflinePlaces(book: OfflinePlace[], savedIds: string[], recentIds: string[]): { saved: OfflinePlace[]; recent: OfflinePlace[] } {
  const byId = new Map(book.map((entry) => [entry.id, entry]));
  const saved = savedIds.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
  const savedSet = new Set(saved.map((entry) => entry.id));
  const recent = recentIds.filter((id) => !savedSet.has(id)).flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
  return { saved, recent };
}
