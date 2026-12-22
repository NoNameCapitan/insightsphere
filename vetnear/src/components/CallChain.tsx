"use client";

import { useEffect, useState } from "react";
import { CALL_LOG_EVENT, OUTCOME_LABEL, clearLog, formatCallTime, lastCallTo, readLog, type CallEntry } from "@/lib/calls/log";
import { followUpCall } from "@/lib/calls/nextClinic";
import { PlaceVerdict } from "./PlaceVerdict";
import { RecordEvidenceLine } from "./RecordEvidenceLine";
import { displayPhone } from "@/lib/places/phone";
import { AtlasActionIcon } from "./AtlasRecordArt";
import { availabilityDuringAlert } from "@/lib/safety/placeAvailability";
import type { KyivAlertStatus } from "@/lib/safety/types";
import type { Place } from "@/lib/types";
import styles from "./CallLog.module.css";

export function useCallLog(): CallEntry[] {
  const [log, setLog] = useState<CallEntry[]>([]);
  useEffect(() => {
    const load = () => setLog(readLog());
    load();
    window.addEventListener(CALL_LOG_EVENT, load);
    document.addEventListener("visibilitychange", load);
    window.addEventListener("storage", load);
    return () => { document.removeEventListener("visibilitychange", load); window.removeEventListener(CALL_LOG_EVENT, load); window.removeEventListener("storage", load); };
  }, []);
  return log;
}

/** On a result card: «Ви дзвонили о 02:14 — не відповіли». Only from this device. */
export function CallMark({ placeId }: { placeId: string }) {
  const log = useCallLog();
  const last = lastCallTo(log, placeId);
  if (!last) return null;
  return (
    <p className={styles.mark} data-outcome={last.outcome ?? "none"}>
      {last.outcome ? "Дзвінок" : "Натискання номера"} о <time dateTime={last.at}>{formatCallTime(last.at)}</time>{last.outcome ? ` — ${OUTCOME_LABEL[last.outcome]}` : ""}
    </p>
  );
}

export function CallChain({ places, alert }: { places: Place[]; alert: KyivAlertStatus | null }) {
  const log = useCallLog();
  // Even an open tab should retire a suggestion when hours or its 12 h window change.

  useEffect(() => {
    if (!log.length) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) window.dispatchEvent(new Event(CALL_LOG_EVENT));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [log.length]);
  const follow = followUpCall(log,places,alert);
  const next = follow?.next;
  return <div id="urgent-chain">
    {follow && <section id="next-urgent-call" tabIndex={-1} className={styles.follow} aria-label="Наступний контакт" aria-live="polite">
      <strong>{follow.last.outcome==="no_answer" ? "Не відповіли." : "Ви позначили, що зараз не приймуть."}</strong>
      {next ? <>
        <p>Наступна клініка відповідає вашим фільтрам. Її номера немає в журналі за останні 12 годин.</p>
        <h2>{next.name}</h2><p>{next.address}</p>
        <PlaceVerdict place={next} availability={availabilityDuringAlert(next,alert)} urgent />
        <RecordEvidenceLine place={next} />
        <a href={`tel:${next.phone}`} data-call-place={next.id} data-call-name={next.name} aria-label={`Зателефонувати у ${next.name}, ${next.phone}`}>
          <AtlasActionIcon name="phone" />{next.phone && displayPhone(next.phone)}
        </a>
      </> : <p>Іншого номера з перевіреними даними за цими умовами немає. Змініть фільтри або передзвоніть зі списку.</p>}
    </section>}
    {!!log.length && <details className={styles.history}><summary>Журнал за 12 годин ({log.length})</summary>
      <ol className={styles.chainList}>
        {log.slice().reverse().map((entry) => (
          <li key={entry.id} data-outcome={entry.outcome ?? "none"}>
            <time dateTime={entry.at}>{formatCallTime(entry.at)}</time>
            <span className={styles.chainName}>{entry.name || entry.phone}</span>
            <span className={styles.chainOutcome}>{entry.outcome ? OUTCOME_LABEL[entry.outcome] : "без позначки"}</span>
          </li>
        ))}
      </ol>
      <p className={styles.chainNote}>Тут збережено тільки натискання номера та ваші позначки на цьому пристрої. Уточніть прийом перед виїздом.</p>
      <button type="button" className={styles.clear} onClick={()=>{if(window.confirm("Стерти журнал дзвінків на цьому пристрої?"))clearLog();}}>Стерти</button>
    </details>}
  </div>;
}
