// Emergency & verification safety helpers (P0.3). Pure, server-safe.
import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { freshPhoneEvidence } from "@/lib/data/phoneEvidence";
import { isValidUaPhone } from "@/lib/data/quality";
import type { FilterState, Place } from "@/lib/types";

export function isEmergencyPlace(p: Pick<Place, "category" | "emergencyAvailable">): boolean {
  return p.category === "emergency_vet" || (p.category === "veterinary_clinic" && p.emergencyAvailable === true);
}

/**
 * An emergency listing is only "safe" to present as real emergency care when it
 * has been manually verified. Demo/unverified emergency places may be shown only
 * behind a strong warning (and ideally hidden from emergency-first results).
 */
export function isEmergencySearchSafe(p: Place): boolean {
  return isPhoneConfirmedEmergency(p);
}

/** Alias matching the helper name used across the app. */
export const isEmergencySafePlace = isEmergencySearchSafe;

export const EMERGENCY_DATA_WARNING =
  "Дані про невідкладну допомогу мають бути перевірені вручну перед публічним запуском. Телефонуйте у клініку напряму та підтвердьте, що вони приймають зараз.";

export const EMERGENCY_DEMO_NOTE =
  "У цьому середовищі дані про невідкладну допомогу — демонстраційні/неперевірені.";

// Emergency demo visibility (final hardening).
// Default OFF: demo/unverified emergency listings are hidden from public
// emergency-first results. Enable only in dev/staging with
// NEXT_PUBLIC_SHOW_DEMO_EMERGENCY=true.
export const SHOW_DEMO_EMERGENCY =
  process.env.NEXT_PUBLIC_SHOW_DEMO_EMERGENCY === "true";

/**
 * A retail listing or a clinic's published overnight schedule is never
 * sufficient evidence. Staging can preview explicitly demo clinical intake.
 */
export function isPublicEmergencyVisible(p: Place, now = new Date()): boolean {
  return isPhoneConfirmedEmergency(p, now) ||
    (process.env.NODE_ENV !== "production" && SHOW_DEMO_EMERGENCY && isDemoPlace(p) && isEmergencyPlace(p) && p.emergencyAvailable === true && isSearchablePublicPlace(p));
}

export const EMERGENCY_EMPTY_STATE =
  "Жодна клініка ще не підтвердила невідкладний прийом дзвінком. Подзвоніть у найближчу й запитайте, чи приймуть зараз.";

/**
 * A place counts as a real, phone-confirmed emergency option only when
 * `emergencyAvailable` is set (we only set it after a phone call) AND it is
 * publicly visible. Until then the emergency feature must not promise 24/7 care.
 */
export function isPhoneConfirmedEmergency(p: Place, now = new Date()): boolean {
  return isEmergencyPlace(p) && p.emergencyAvailable === true && typeof p.phone === "string" && isValidUaPhone(p.phone) &&
    isSearchablePublicPlace(p) && !isDemoPlace(p) && p.verificationStatus === "verified" &&
    p.openSourceCheck?.outcome !== "not_found" && p.openSourceCheck?.outcome !== "unconfirmed" &&
    freshPhoneEvidence(p.phoneConfirmedAt, p.phoneConfirmedBy, now);
}
export function hasPhoneConfirmedEmergency(places: Place[]): boolean {
  return places.some(place => isPhoneConfirmedEmergency(place));
}

// Keep urgent intent all the way to discovery: the published feed can change
// after initial render, so a static CTA must not decide which clinics qualify.
export const URGENT_RESULTS_HREF = "/nearby?intent=urgent";

export function getUrgentSearchFilters(places: Place[]): Pick<FilterState, "category" | "emergency"> {
  return hasPhoneConfirmedEmergency(places)
    ? { category: "all", emergency: true }
    : { category: "veterinary_clinic", emergency: false };
}

// The assistant and questionnaire also include explicit clinic filters so
// saved links keep their safe default in earlier app versions.
export const SAFE_EMERGENCY_CTA_HREF = `${URGENT_RESULTS_HREF}&category=veterinary_clinic&sort=distance`;
export const SAFE_EMERGENCY_CTA_LABEL = "Термінова ситуація — показати найближчі ветклініки";
