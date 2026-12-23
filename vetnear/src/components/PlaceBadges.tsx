import { isOpenMapRecord } from "@/lib/cities/osm";
import { confirmedAllDayHours } from "@/lib/distance";
import { isMunicipalClinic, statesRoundTheClock, type UrgentBasis } from "@/lib/urgent/priority";
import { volunteerConfirmed } from "@/lib/care/places";
import type { Place } from "@/lib/types";
import styles from "./TrustStatus.module.css";

interface Badge { key: string; label: string; weight: "strong" | "outline" | "quiet"; icon?: "civic" | "clock" }

/** Which badges a place earns, strongest first. Pure, for the card and the place page. */
export function placeBadges(place: Place, { now = new Date(), urgentBasis = null, suitsPet = false }:
  { now?: Date; urgentBasis?: UrgentBasis | null; suitsPet?: boolean } = {}): Badge[] {
  const badges: Badge[] = [];
  // The urgent group already says why a 24/7 clinic is first; the badge would only repeat it.
  const roundClockSaid = urgentBasis === "hours_confirmed" || urgentBasis === "round_clock_stated";
  if (!roundClockSaid) {
    if (confirmedAllDayHours(place, now)) badges.push({ key: "allday", label: "24/7 підтверджено", weight: "strong", icon: "clock" });
    else if (statesRoundTheClock(place)) badges.push({ key: "allday", label: "24/7 зі слів закладу", weight: "outline", icon: "clock" });
    else if (isOpenMapRecord(place) && place.isOpen24_7) badges.push({ key: "allday", label: "24/7 за відкритою мапою", weight: "quiet", icon: "clock" });
  }
  if (volunteerConfirmed(place, now)) badges.push({ key: "volunteer", label: "Волонтер підтвердив нещодавно", weight: "strong" });
  if (isMunicipalClinic(place) || place.care?.kind === "municipal") badges.push({ key: "municipal", label: "Комунальна", weight: "outline", icon: "civic" });
  if (suitsPet) badges.push({ key: "pet", label: "Для вашого виду тварини", weight: "quiet" });
  return badges;
}

function BadgeIcon({ icon }: { icon: NonNullable<Badge["icon"]> }) {
  const common = { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  return icon === "civic"
    ? <svg {...common}><path d="M2.5 6.2L8 2.8l5.5 3.4M3.5 6.5h9M4.5 7v5.2M8 7v5.2M11.5 7v5.2M2.5 13.2h11" /></svg>
    : <svg {...common}><circle cx="8" cy="8" r="6" /><path d="M8 4.8V8h2.6" /></svg>;
}

export function PlaceBadges(props: { place: Place; now?: Date; urgentBasis?: UrgentBasis | null; suitsPet?: boolean }) {
  const badges = placeBadges(props.place, props);
  if (!badges.length) return null;
  return <ul className={styles.badges} aria-label="Ознаки закладу">
    {badges.map((badge) => <li key={badge.key} className={styles.badge} data-weight={badge.weight}>
      {badge.icon && <BadgeIcon icon={badge.icon} />}{badge.label}
    </li>)}
  </ul>;
}
