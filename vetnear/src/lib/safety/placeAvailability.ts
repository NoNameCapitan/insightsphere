import type { KyivAlertStatus } from "@/lib/safety/types";
import { hasFreshActiveAlert } from "@/lib/safety/client";
import type { Place } from "@/lib/types";

export type AlertAvailability = "normal" | "call_first" | "closed";

export const isAlertRelevantClinic = (place: Pick<Place, "category" | "alertPolicy">) =>
  place.alertPolicy === "municipal_severity_based" || place.category === "veterinary_clinic" || place.category === "emergency_vet";

/**
 * Official Kyiv rule published on 2026-09-17 for the three municipal clinics:
 * yellow threat — service continues, red threat — clinic closes.
 * An unknown active level is deliberately treated as call-first, never as closed.
 */
export function availabilityDuringAlert(
  place: Pick<Place, "alertPolicy"> & Partial<Pick<Place, "category">>,
  alert: KyivAlertStatus | null,
): AlertAvailability {
  if (!hasFreshActiveAlert(alert)) return "normal";
  if (place.alertPolicy === "municipal_severity_based") return alert?.level === "red" ? "closed" : "call_first";
  // Do not infer a private clinic's closure or ability to admit a patient
  // from a civil alert, its normal business hours, or last week's disruptions.
  return place.category === "veterinary_clinic" || place.category === "emergency_vet" ? "call_first" : "normal";
}
