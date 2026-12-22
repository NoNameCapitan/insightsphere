import { isOpenMapRecord } from "@/lib/cities/osm";
import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { isValidUaPhone } from "@/lib/data/quality";
import { recordEvidence } from "@/lib/data/recordEvidence";
import { getOpenNowStatus } from "@/lib/distance";
import { availabilityDuringAlert } from "@/lib/safety/placeAvailability";
import type { KyivAlertStatus } from "@/lib/safety/types";
import type { Place } from "@/lib/types";
import { nextToTry, type CallEntry } from "./log";

// Never widen a filtered search, reorder it, or treat a user's note as verification.
export function followUpCall(log: CallEntry[], places: Place[], alert: KyivAlertStatus | null, now = new Date()) {
  const last = log[log.length - 1];
  if (!last || (last.outcome !== "no_answer" && last.outcome !== "declined")) return null;
  if (!places.some(p => p.id === last.placeId)) return null;
  const choices = places.filter(p =>
    (p.category === "veterinary_clinic" || p.category === "emergency_vet") &&
    p.phone && isValidUaPhone(p.phone) && !isDemoPlace(p) && !isOpenMapRecord(p) &&
    isSearchablePublicPlace(p) && availabilityDuringAlert(p, alert) !== "closed" &&
    getOpenNowStatus(p, now) !== false && ["verified", "due"].includes(recordEvidence(p, now).state));
  return { last, next: nextToTry(log, choices) };
}
