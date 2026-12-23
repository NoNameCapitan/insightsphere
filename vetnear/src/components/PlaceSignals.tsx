"use client";

import { useId, useMemo, useState } from "react";
import { useMinuteClock } from "@/hooks/useMinuteClock";
import {
  SIGNAL_DISCLAIMER, SIGNAL_KINDS, SIGNAL_LABELS, SIGNAL_REPORTED,
  formatSignalTime, groupSignals, signalSummary, type SignalKind,
} from "@/lib/signals/model";
import { sendSignal, useOwnSignals, usePublicSignals, type OwnSignal } from "@/lib/signals/store";
import styles from "./PlaceSignals.module.css";

/** One mark of a kind per half hour from this device is enough. */
const REPEAT_MS = 30 * 60_000;

const DELIVERY: Record<OwnSignal["delivery"], string> = {
  sending: "надсилаємо…",
  pending: "на модерації, інші побачать після перевірки",
  device: "збережено лише на цьому пристрої: модерацію зараз не підключено",
};

/**
 * «Що там зараз?» (1.67): a visitor's word about this evening. Others see it only
 * after moderation and only for 12 hours; it never changes the card's status.
 */
export function PlaceSignals({ placeId, patients = true }: { placeId: string; /** A shelter has no patients and no queue. */ patients?: boolean }) {
  const headingId = useId();
  const clock = useMinuteClock();
  const own = useOwnSignals(placeId);
  const published = usePublicSignals(placeId);
  const [busy, setBusy] = useState<SignalKind | null>(null);
  const groups = useMemo(() => (clock ? groupSignals(published, placeId, clock) : []), [published, placeId, clock]);
  const latestOwn = own[0];
  const recent = (kind: SignalKind) => Boolean(clock) && own.some((row) => row.kind === kind && clock!.getTime() - Date.parse(row.createdAt) < REPEAT_MS);

  async function mark(kind: SignalKind) {
    setBusy(kind);
    try { await sendSignal(placeId, kind); } finally { setBusy(null); }
  }

  return <section className={styles.signals} aria-labelledby={headingId}>
    <h2 id={headingId} className={styles.title}>Що там зараз?</h2>
    {groups.length > 0 && <>
      <ul className={styles.reports}>
        {groups.map((group) => <li key={group.kind} data-kind={group.kind}>Відвідувачі: {signalSummary(group)}</li>)}
      </ul>
      <p className={styles.fine}>{SIGNAL_DISCLAIMER}</p>
    </>}
    <p className={styles.lead}>Були там щойно? Позначте — це допоможе тим, хто їде після вас.</p>
    <div className={styles.buttons}>
      {SIGNAL_KINDS.filter((kind) => patients || kind === "closed_now" || kind === "working").map((kind) => {
        const sent = recent(kind);
        return <button data-key="paper" key={kind} type="button" data-kind={kind} className={styles.mark}
          disabled={sent || busy !== null} aria-pressed={sent}
          onClick={() => void mark(kind)}>
          {sent ? `${SIGNAL_LABELS[kind]} ✓` : SIGNAL_LABELS[kind]}
        </button>;
      })}
    </div>
    <p role="status" className={styles.own}>
      {latestOwn && `Ви позначили «${SIGNAL_REPORTED[latestOwn.kind]}» о ${formatSignalTime(latestOwn.createdAt)} — ${DELIVERY[latestOwn.delivery]}.`}
    </p>
    <p className={styles.fine}>Позначки інших показуємо 12 годин і лише після модерації. Статус картки вони не змінюють.</p>
  </section>;
}
