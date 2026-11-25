"use client";

import { useEffect, useState } from "react";
import { FileClock } from "lucide-react";
import recordedState from "@/monitor/state.json";
import { EDITION } from "@/lib/vlk-sample-data";

/** Show the source check date, never the attempted check or medical edition date. */
export function EditionTicker() {
  const [checkedAt, setCheckedAt] = useState<string | null>(recordedState.checkedAt);
  // Монітор уже рахує обидва сигнали на сервері: stale — звірка давніша за 36 год,
  // detected — джерело змінилося після базової редакції. Клієнт лише показує їх
  // і не має власного годинника, тому «сьогодні» тут підставити нічим.
  const [signal, setSignal] = useState<{ stale: boolean; detected: boolean }>({
    stale: false,
    detected: recordedState.status === "detected",
  });
  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch("/api/edition-status", { signal: controller.signal });
        if (!response.ok) throw new Error("Unavailable");
        const next = await response.json();
        if (next.live !== true || next.base?.edition !== "2025-08-22" || next.verifiedBase !== null || typeof next.status !== "string") throw new Error("Invalid status");
        if (next.latest && (!/^[a-f0-9]{64}$/.test(next.latest.id) || next.latest.diffUrl !== `/api/edition-review/${next.latest.id}`)) throw new Error("Invalid candidate");
        setCheckedAt(next.checkedAt);
        setSignal({ stale: next.stale === true, detected: next.status === "detected" });
      } catch { /* Keep the last known successful check when offline or unavailable. */ }
    };
    void refresh();
    const timer = setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 30 * 60 * 1000);
    return () => { controller.abort(); clearInterval(timer); };
  }, []);
  const match = typeof checkedAt === "string" && Number.isFinite(Date.parse(checkedAt))
    ? /^(\d{4})-(\d{2})-(\d{2})T/.exec(checkedAt) : null;
  const date = match ? `${match[3]}.${match[2]}.${match[1]}` : null;

  return (
    // data-alert — наявний у системі стан смуги; тут його вмикає лише факт
    // «джерело змінилося», а не будь-який висновок про придатність корпусу.
    <section className="edition-ticker" role="region" aria-label="Остання перевірка наказу" data-alert={signal.detected ? "" : undefined}>
      <span className="edition-ticker-icon" aria-hidden="true"><FileClock className="size-3.5" /></span>
      <div className="edition-ticker-viewport">
        <span className="edition-ticker-copy">
          {/* Дві різні дати поруч: яку редакцію читає лікар і коли востаннє
              звіряли джерело. Друга не підтверджує чинності першої. */}
          <span className="edition-ticker-edition">Корпус: редакція {EDITION}</span>
          <span aria-hidden="true" className="edition-ticker-dot">·</span>
          {date ? <>джерело звірено <time dateTime={checkedAt ?? undefined}>{date}</time></> : "дату звірки не отримано"}
          {/* Констатація стану монітора, без висновку про придатність самого корпусу. */}
          {signal.detected ? <span className="edition-ticker-note edition-ticker-note-detected">джерело змінилося — зміни на перевірці</span> : null}
          {signal.stale ? <span className="edition-ticker-note">звірку давно не оновлювали</span> : null}
        </span>
      </div>
    </section>
  );
}
