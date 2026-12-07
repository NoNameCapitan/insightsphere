"use client";

import styles from "./Gazette.module.css";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { activeKyivInfo, itemAction, itemPhase, KYIV_INFO_ITEMS, kyivDay, type KyivInfoItem, type KyivInfoKind } from "@/lib/data/kyivUpdates";
import { EXTERNAL_LINK_PROPS } from "@/lib/security/url";

export const KYIV_INFO_LABELS: Record<KyivInfoKind, string> = {
  event: "У календарі", safety: "Догляд", campaign: "Допомога притулкам", service: "Сервіс",
};

// A cached PWA shell must not present expired events as active before hydration.
// Kyiv's midnight is on a UTC hour boundary. Recheck then, and on tab restore.
const initialDay = () => null;
const currentDay = () => kyivDay();
function subscribeDay(notify: () => void) {
  let timer: number;
  const schedule = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(update, 3_600_000 - (Date.now() % 3_600_000));
  };
  const update = () => { notify(); schedule(); };
  schedule();
  document.addEventListener("visibilitychange", update);
  window.addEventListener("pageshow", update);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", update);
    window.removeEventListener("pageshow", update);
  };
}

/** Today in Kyiv (null until hydrated, so the server never shows expired events). */
export function useKyivDay(): string | null {
  return useSyncExternalStore<string | null>(subscribeDay, currentDay, initialDay);
}

export function BulletinAction({ item, className }: { item: KyivInfoItem; className?: string }) {
  const { href, label } = itemAction(item);
  return href.startsWith("/") ? <Link className={className} href={href}>{label}</Link>
    : <a className={className} href={href} {...EXTERNAL_LINK_PROPS}>{label} ↗</a>;
}

function ShareCalendarItem({item}: {item: KyivInfoItem}) {
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState(false);
  const share = async () => {
    const url = item.sources[0].url;
    const title = item.title;
    const text = `${item.dateLabel}, ${item.area}`;
    try {
      if (navigator.share) { await navigator.share({title, text: `${title} — ${text}`, url}); return; }
      await navigator.clipboard.writeText(`${title} — ${text}\n${url}`);
      setMessage("Посилання скопійовано.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setManual(true);
      setMessage("Скопіюйте посилання організатора нижче.");
    }
  };
  return <div className="self-start text-sm">
    <button type="button" className="min-h-11 font-semibold underline" onClick={share}>Поділитися оголошенням</button>
    <span role="status" className="block">{message}</span>
    {manual && <input readOnly aria-label="Посилання організатора" value={item.sources[0].url} onFocus={event => event.target.select()} className="max-w-full" />}
  </div>;
}

export function CalendarArchive() {
  const day = useKyivDay();
  if (!day) return null;
  const items = KYIV_INFO_ITEMS.filter(item => ["event", "campaign"].includes(item.kind)
    && ["archived", "cancelled", "postponed"].includes(itemPhase(item, day)));
  if (!items.length) return null;
  return <details className="mt-5 border-t border-current/20">
    <summary className="cursor-pointer py-3 text-sm font-semibold">Архів і зміни календаря ({items.length})</summary>
    <ul>{items.map(item => {
      const phase = itemPhase(item, day);
      const status = phase === "postponed" ? "Перенесено" : phase === "cancelled" ? "Скасовано" : "Дата оголошення минула";
      return <li key={item.id} id={item.id} className="mb-4 scroll-mt-24">
        <p className={styles.storyMeta}><span>{status}</span> <span>{item.dateLabel}</span> <span>{item.area}</span></p>
        <p className="font-semibold">{item.title}</p>
        <a href={item.sources[0].url} {...EXTERNAL_LINK_PROPS} className="inline-flex min-h-11 items-center text-sm underline">Перевірити повідомлення організатора ↗</a>
      </li>;
    })}</ul>
  </details>;
}

export function KyivInfoCards({ compact = false, kinds }: { compact?: boolean; kinds?: KyivInfoKind[] }) {
  const day = useKyivDay();
  const items = activeKyivInfo(day, compact && !kinds).filter((item) => !kinds || kinds.includes(item.kind));
  return (
    <div className={`${styles.digest} ${compact ? styles.compact : ""}`}>
      {items.map((item) => (
        <article key={item.id} id={item.id} className="scroll-mt-24">
          <div className={styles.storyMeta}>
            <span>{KYIV_INFO_LABELS[item.kind]}</span>
            <span>{item.dateLabel}</span>
            <span>{item.area}</span>
          </div>
          <h3>{item.title}</h3>
          <p>{item.summary}</p>
          <div className={styles.sources}>
            <BulletinAction item={item} />
          </div>
          {!compact && <details className="text-sm"><summary className="cursor-pointer py-2">Джерела ({item.sources.length})</summary><div className={styles.sources}>{item.sources.map(({label, url}) => <a key={url} href={url} {...EXTERNAL_LINK_PROPS}>{label} ↗</a>)}</div></details>}
          {!compact && (item.kind === "event" || item.kind === "campaign") && <ShareCalendarItem item={item} />}
        </article>
      ))}
    </div>
  );
}
