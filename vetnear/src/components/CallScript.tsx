"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { buildCallScript, CALL_QUESTIONS, callScriptText, ON_THE_WAY } from "@/lib/triage/callScript";
import type { UrgentScenario } from "@/lib/urgent/scenarios";
import type { PetProfile } from "@/lib/types";
import styles from "./CallScript.module.css";

/**
 * Crib sheet for the call to a clinic in urgent mode. Uses the active medical
 * card when there is one, and the chosen scenario's questions (1.67). «Скопіювати»
 * sits on the folded row itself: one tap, e.g. to send the text to a clinic's messenger.
 */
export function CallScript({ pet, defaultOpen = false, compact = false, scenario = null }: {
  pet: PetProfile | null; defaultOpen?: boolean; compact?: boolean; scenario?: UrgentScenario | null;
}) {
  const lines = buildCallScript(pet, new Date(), scenario);
  const [copied, setCopied] = useState(false);
  const [canCopy, setCanCopy] = useState(false);
  const [copyError, setCopyError] = useState(false);
  useEffect(() => setCanCopy(typeof navigator.clipboard?.writeText === "function"), []);

  const copy = async () => {
    try {
      setCopyError(false);
      await navigator.clipboard.writeText(callScriptText(lines));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyError(true);
    }
  };

  return (
    <div className={styles.wrap} data-compact={compact || undefined}>
    <details className={styles.sheet} open={defaultOpen} data-compact={compact || undefined}>
      <summary className={styles.summary} data-copy={canCopy || undefined}>
        <span><strong>Що сказати клініці</strong><small>{pet ? `З вашої медкартки «${pet.name}»` : "Шпаргалка, щоб нічого не забути"}</small></span>
      </summary>
      <dl className={styles.lines}>
        {lines.map((line) => (
          <div key={line.label} data-known={line.known || undefined}>
            <dt>{line.label}</dt>
            <dd>{line.value}</dd>
          </div>
        ))}
      </dl>
      {pet && <p className={styles.fine}>Записи не надсилаються клініці. <Link href={`/my-pets/${encodeURIComponent(pet.id)}`} prefetch={false} className="font-semibold underline">Повна медкартка</Link></p>}
      <p className={styles.subhead}>Запитайте клініку</p>
      <ul className={styles.list}>{CALL_QUESTIONS.map((q) => <li key={q}>{q}</li>)}</ul>
      <p className={styles.subhead}>Дорогою</p>
      <ul className={styles.list}>{ON_THE_WAY.map((q) => <li key={q}>{q}</li>)}</ul>
      {copyError && <p role="status" className={styles.fine}>Не вдалося скопіювати. Шпаргалка доступна вище.</p>}
      <p className={styles.fine}>«Ветнір» не ставить діагнозів. Рішення ухвалює лікар.</p>
    </details>
    {canCopy && (
      <button type="button" data-key="paper" className={styles.quickCopy} aria-label={copied ? "Шпаргалку скопійовано" : "Скопіювати шпаргалку для клініки"}
        onClick={() => { void copy(); }}>
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
          {copied ? <path d="m4 10.5 4 4 8-9" strokeLinecap="round" /> : <><rect x="7" y="7" width="10" height="10" rx="1" /><path d="M13 7V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h3" /></>}
        </svg>
        <span aria-hidden="true">{copied ? "Скопійовано" : "Скопіювати"}</span>
      </button>
    )}
    <span className="sr-only" role="status">{copied ? "Скопійовано" : ""}</span>
    </div>
  );
}
