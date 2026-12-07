"use client";

import { useEffect, useState } from "react";
import { CALL_LOG_EVENT, OUTCOME_LABEL, clearLog, formatCallTime, lastCallTo, nextToTry, readLog, type CallEntry } from "@/lib/calls/log";
import type { Place } from "@/lib/types";
import { localPhone } from "@/lib/phone";
import styles from "./CallLog.module.css";

export function useCallLog(): CallEntry[] {
  const [log, setLog] = useState<CallEntry[]>([]);
  useEffect(() => {
    const load = () => setLog(readLog());
    load();
    window.addEventListener(CALL_LOG_EVENT, load);
    window.addEventListener("storage", load);
    return () => { window.removeEventListener(CALL_LOG_EVENT, load); window.removeEventListener("storage", load); };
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
      Ви дзвонили о <time dateTime={last.at}>{formatCallTime(last.at)}</time>{last.outcome ? ` — ${OUTCOME_LABEL[last.outcome]}` : ""}
    </p>
  );
}

/**
 * The night's chain of calls above urgent results: who was called and what the
 * person noted, plus the next clinic in the list they have not tried yet.
 * The list order is never changed.
 */
export function CallChain({ places }: { places: Pick<Place, "id" | "name" | "phone">[] }) {
  const log = useCallLog();
  if (!log.length) return null;
  const next = nextToTry(log, places);
  return (
    <section className={styles.chain} aria-labelledby="call-chain-title">
      <div className={styles.chainHead}>
        <h2 id="call-chain-title" className={styles.chainTitle}>Ваші дзвінки за останні 12 годин</h2>
        <button type="button" className={styles.clear} onClick={() => { if (window.confirm("Стерти журнал дзвінків на цьому пристрої?")) clearLog(); }}>Стерти</button>
      </div>
      <ol className={styles.chainList}>
        {log.slice(-6).reverse().map((entry) => (
          <li key={entry.id} data-outcome={entry.outcome ?? "none"}>
            <time dateTime={entry.at}>{formatCallTime(entry.at)}</time>
            <span className={styles.chainName}>{entry.name || entry.phone}</span>
            <span className={styles.chainOutcome}>{entry.outcome ? OUTCOME_LABEL[entry.outcome] : "без позначки"}</span>
          </li>
        ))}
      </ol>
      {next && (
        <p className={styles.next}>
          Наступна у цьому списку, кому ви ще не дзвонили:{" "}
          <a href={`tel:${next.phone}`} data-call-place={next.id} data-call-name={next.name}>{next.name}, {next.phone && localPhone(next.phone)}</a>
        </p>
      )}
      <p className={styles.chainNote}>Журнал бачите лише ви, на цьому пристрої. «Не відповіли» — не відмова; «кажуть, приймуть» — не гарантія: перед виїздом уточніть адресу і вхід.</p>
    </section>
  );
}
