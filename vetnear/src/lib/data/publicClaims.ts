import { confirmedAllDayHours } from "@/lib/distance";
import { isPhoneConfirmedEmergency } from "./verification";
import type { Place } from "@/lib/types";

/** Normalize *before* a DB record reaches a third-party API consumer or detail page.
 * Does not edit the original record: moderators retain the raw facts for follow-up. */
export function publicClinicalClaims(place: Place, now = new Date()): Place {
  const er = isPhoneConfirmedEmergency(place, now);
  const allDay = confirmedAllDayHours(place, now);
  return {
    ...place,
    category: place.category === "emergency_vet" && !er ? "veterinary_clinic" : place.category,
    emergencyAvailable: er,
    isOpen24_7: allDay,
    reportedHours24: !allDay && Boolean(place.isOpen24_7 || place.reportedHours24),
  };
}
