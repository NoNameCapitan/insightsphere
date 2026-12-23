"use client";

import { useEffect, useState } from "react";
import styles from "./Care.module.css";

type Fact = { species: string; short: string; text: string };

/** "Чи знали ви?" plates. Server shows the first ones; the browser shuffles after mount (no hydration mismatch). */
export function FactPlates({ facts, count = 3, label = true }: { facts: Fact[]; count?: number; label?: boolean }) {
  const [offset, setOffset] = useState(0);
  useEffect(() => { setOffset(Math.floor(Math.random() * facts.length)); }, [facts.length]);
  if (!facts.length) return null;
  const shown = Array.from({ length: Math.min(count, facts.length) }, (_, i) => facts[(offset + i * 7) % facts.length]);
  return (
    <div>
      <div className={styles.facts} aria-live="polite">
        {shown.map((fact) => (
          <figure key={fact.text} className={styles.fact}>
            {label && <small>Чи знали ви? · {fact.short}</small>}
            {!label && <small>Чи знали ви?</small>}
            <p>{fact.text}</p>
          </figure>
        ))}
      </div>
      {facts.length > count && (
        <div className={styles.factActions}>
          <button type="button" data-key="paper" className={styles.secondary} onClick={() => setOffset((o) => (o + count) % facts.length)}>Ще факти</button>
        </div>
      )}
    </div>
  );
}
