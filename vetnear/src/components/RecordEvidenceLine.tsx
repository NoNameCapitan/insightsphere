import { recordedDay } from "@/lib/data/recordEvidence";
import { formatCheckDate } from "@/lib/data/quality";
import { trustStatus, type TrustTone } from "@/lib/data/freshness";
import type { Place } from "@/lib/types";
import styles from "./TrustStatus.module.css";

/** One glyph per tone: the status reads by shape as well as colour. */
export function ToneIcon({ tone }: { tone: TrustTone }) {
  const common = { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (tone === "call") return <svg {...common}><circle cx="8" cy="8" r="6.2" /><path data-tick="" pathLength={1} d="M5.1 8.2l2 2 3.9-4.1" strokeWidth={1.9} /></svg>;
  if (tone === "source") return <svg {...common}><path d="M4 2.4h5.4L12 5v8.6H4z" /><path d="M9.3 2.5V5.1H12M6.1 8.1h3.8M6.1 10.6h3.8" /></svg>;
  if (tone === "due") return <svg {...common}><circle cx="8" cy="8" r="6.2" /><path d="M8 4.7V8l2.3 1.5" /></svg>;
  return <svg {...common}><circle cx="8" cy="8" r="6.2" strokeDasharray="2.1 1.9" /><path d="M6.3 6.4a1.75 1.75 0 1 1 2.4 1.6c-.5.2-.7.55-.7 1.05v.3" /><circle cx="8" cy="11.35" r=".55" fill="currentColor" stroke="none" /></svg>;
}

/**
 * The record's trust, the same everywhere: colour + glyph + two-three words,
 * then how and when it was checked. Legible before hydration (no client code).
 */
export function RecordEvidenceLine({ place, now = new Date() }: { place: Place; now?: Date }) {
  const status = trustStatus(place, now);
  const deskDay = recordedDay(place.openSourceCheck?.checkedAt, now);
  const deskOutcome = place.openSourceCheck?.outcome;
  const deskLabel = deskOutcome === "not_found" ? "В офіційному списку не знайдено"
    : deskOutcome === "unconfirmed" ? "Без підтвердження у джерелі"
    : deskOutcome === "corrected" ? "Відомості уточнено за джерелом" : "Адресу звірено з джерелом";
  // An open-map record says it in one short line: the chip already says it needs a check.
  const openMap = status.method === "open_map";
  const showReason = !openMap && status.reason && (status.tone === "due" || status.tone === "unchecked");
  return <p className={styles.line} data-tone={status.tone} aria-label="Довіра до даних">
    <strong className={styles.chip}><ToneIcon tone={status.tone} />{status.label}</strong>
    {/* The reason runs on after the date, so the line stays two rows on a phone. */}
    <span className={styles.when}>
      {status.checked && status.isoDay
        ? <>{status.methodText} · <time dateTime={status.isoDay}>{status.checked}</time></>
        : openMap ? "З відкритої мапи · заклад не підтверджував" : "Дати перевірки картки немає"}
      {showReason && <span className={styles.reason}> · {status.reason}</span>}
    </span>
    {deskOutcome && deskDay && <span className={styles.note}>
      {deskLabel}: <time dateTime={deskDay}>{formatCheckDate(deskDay)}</time>
    </span>}
  </p>;
}
