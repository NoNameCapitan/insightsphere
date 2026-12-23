"use client";

import { useEffect, useState } from "react";
import { AtlasActionIcon } from "@/components/AtlasRecordArt";
import { useCallLog } from "@/components/CallChain";
import { track } from "@/lib/analytics";
import { reportLead } from "@/lib/leads/report";
import { displayPhone } from "@/lib/places/phone";
import { formatTravel } from "@/lib/route/eta";
import type { TravelMode } from "@/lib/maps";
import type { KyivAlertStatus } from "@/lib/safety/types";
import { nextCall, nextCallLabel } from "@/lib/urgent/nextCall";
import type { UrgentGroups } from "@/lib/urgent/priority";
import styles from "./Urgent.module.css";

/** What sits under the bar's own height and the tab bar; a link there is not "in view". */
const COVERED_BOTTOM = 140;

/**
 * The next number to dial, in the thumb zone above the tab bar (phones only).
 * It steps aside while that clinic's own call button is on screen, and moves
 * on after «Не відповіли» exactly as the follow-up card does.
 */
export function NextCallBar({ groups, alert, now, mode, hasDistance, reportable, watchKey }: {
  groups: UrgentGroups;
  alert: KyivAlertStatus | null;
  now: Date;
  mode: TravelMode;
  hasDistance: boolean;
  /** Only checked records with a public profile count as leads. */
  reportable: (placeId: string) => boolean;
  /** Changes whenever the list renders different records. */
  watchKey: string;
}) {
  const log = useCallLog();
  const call = nextCall(log, groups, alert, now);
  const targetId = call?.entry.place.id ?? null;
  const logKey = log.map((entry) => `${entry.id}:${entry.outcome ?? ""}`).join(",");
  const [covered, setCovered] = useState(true);

  useEffect(() => {
    if (!targetId) return;
    if (typeof IntersectionObserver === "undefined") { setCovered(false); return; }
    const links = Array.from(document.querySelectorAll(`a[data-call-place="${CSS.escape(targetId)}"]:not([data-callbar])`));
    if (!links.length) { setCovered(false); return; }
    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      setCovered(visible.size > 0);
    }, { rootMargin: `0px 0px -${COVERED_BOTTOM}px 0px` });
    links.forEach((link) => observer.observe(link));
    return () => observer.disconnect();
  }, [targetId, watchKey, logKey]);

  if (!call || !call.entry.place.phone) return null;
  const { place, minutes } = call.entry;
  const phone = place.phone!;
  const eta = minutes != null ? formatTravel(minutes, mode) : null;
  return (
    <aside className={styles.bar} data-shown={!covered || undefined} data-after={call.after ?? undefined} aria-label="Наступний дзвінок">
      <div className={styles.barText}>
        <p className={styles.barKicker}>{nextCallLabel(call, hasDistance)}</p>
        <p className={styles.barName}>{place.name}</p>
        {eta && <p className={styles.barEta}>{eta}</p>}
      </div>
      <a
        href={`tel:${phone}`}
        data-call-place={place.id}
        data-call-name={place.name}
        data-callbar=""
        data-key="enamel" className={styles.barCall}
        aria-label={`Подзвонити у ${place.name}, ${displayPhone(phone)}`}
        onClick={() => {
          track("call_clicked", { placeId: place.id, source: "call_bar" });
          if (reportable(place.id)) reportLead(place.id, "call");
        }}
      >
        <AtlasActionIcon name="phone" />
        Подзвонити
      </a>
    </aside>
  );
}
