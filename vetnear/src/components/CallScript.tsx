"use client";

import { useState } from "react";
import { buildCallScript, CALL_QUESTIONS, callScriptText, ON_THE_WAY } from "@/lib/triage/callScript";
import type { PetProfile } from "@/lib/types";
import styles from "./CallScript.module.css";

/** Crib sheet for the call to a clinic in urgent mode. Uses the active medical card when there is one. */
export function CallScript({ pet, defaultOpen = false, compact = false }: { pet: PetProfile | null; defaultOpen?: boolean; compact?: boolean }) {
  const lines = buildCallScript(pet);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(callScriptText(lines));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — the sheet stays on screen */
    }
  };

  return (
    <details className={styles.sheet} open={defaultOpen} data-compact={compact || undefined}>
      <summary className={styles.summary}>
        <span><strong>Що сказати по телефону</strong><small>{pet ? `Дані з медкартки «${pet.name}» уже підставлені` : "Шпаргалка, щоб нічого не забути"}</small></span>
      </summary>
      <dl className={styles.lines}>
        {lines.map((line) => (
          <div key={line.label} data-known={line.known || undefined}>
            <dt>{line.label}</dt>
            <dd>{line.value}</dd>
          </div>
        ))}
      </dl>
      <p className={styles.subhead}>Запитайте клініку</p>
      <ul className={styles.list}>{CALL_QUESTIONS.map((q) => <li key={q}>{q}</li>)}</ul>
      <p className={styles.subhead}>Дорогою</p>
      <ul className={styles.list}>{ON_THE_WAY.map((q) => <li key={q}>{q}</li>)}</ul>
      <button type="button" className={styles.copy} onClick={() => { void copy(); }}>{copied ? "Скопійовано ✓" : "Скопіювати шпаргалку"}</button>
      <p className={styles.fine}>VetNear не ставить діагнозів. Рішення ухвалює лікар.</p>
    </details>
  );
}
