// Trust badge derivation (Module 4).
import { getOpenNowStatus } from "@/lib/distance";
import { isPhoneConfirmedEmergency } from "@/lib/data/verification";
import { recordEvidence } from "@/lib/data/recordEvidence";
import { OUTDATED_DAYS, verificationAgeDays } from "@/lib/data/quality";
import type { Place, TrustBadge } from "@/lib/types";

const RECENT_DAYS = 45;

export function computeBadges(place: Place, now: Date = new Date()): TrustBadge[] {
  const badges: TrustBadge[] = [];
  if (recordEvidence(place, now).state === "verified") badges.push("verified");
  if (place.claimed) badges.push("partner");
  const updated = new Date(place.updatedAt).getTime();
  const ageDays = (now.getTime() - updated) / 86_400_000;
  if (ageDays >= 0 && ageDays <= RECENT_DAYS) badges.push("updated_recently");
  // Outdated means "not re-checked for a long time" — measured from the last
  // verification (the same rule as `npm run data:audit`), not from any edit.
  const checkedAge = verificationAgeDays(place, now) ?? ageDays;
  if (checkedAge >= OUTDATED_DAYS) badges.push("data_outdated");
  if (isPhoneConfirmedEmergency(place, now)) badges.push("emergency");
  if (getOpenNowStatus(place, now)) badges.push("open_now");
  if (!place.claimed) badges.push("free");
  return badges;
}
