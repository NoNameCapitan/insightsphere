"use client";

import styles from "./Gazette.module.css";
import { useSyncExternalStore } from "react";
import { activeKyivInfo, kyivDay, type KyivInfoKind } from "@/lib/data/kyivUpdates";
import { EXTERNAL_LINK_PROPS } from "@/lib/security/url";

const labels: Record<KyivInfoKind, string> = {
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

export function KyivInfoCards({ compact = false }: { compact?: boolean }) {
  const day = useSyncExternalStore<string | null>(subscribeDay, currentDay, initialDay);
  const items = activeKyivInfo(day, compact);
  return (
    <div className={`${styles.digest} ${compact ? styles.compact : ""}`}>
      {items.map((item) => (
        <article key={item.id}>
          <div className={styles.storyMeta}>
            <span>{labels[item.kind]}</span>
            <span>{item.dateLabel}</span>
          </div>
          <h3>{item.title}</h3>
          <p>{item.summary}</p>
          <div className={styles.sources}>
            {(compact ? item.sources.slice(0, 1) : item.sources).map(({ label, url }) => (
              <a key={url} href={url} {...EXTERNAL_LINK_PROPS}>{label} <span aria-hidden="true">↗</span></a>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}
