"use client";

import Link from "next/link";
import { useId } from "react";
import { CallScript } from "@/components/CallScript";
import type { UrgentScenario } from "@/lib/urgent/scenarios";
import type { PetProfile } from "@/lib/types";
import styles from "./Urgent.module.css";

/** First steps for the chosen scenario, what not to do, and the crib sheet for the call. */
export function ScenarioPanel({ scenario, pet, onClose }: {
  scenario: UrgentScenario;
  pet: PetProfile | null;
  onClose?: () => void;
}) {
  const titleId = useId();
  return (
    <section className={styles.panel} aria-labelledby={titleId} data-scenario={scenario.id}>
      <div className={styles.panelHead}>
        <h2 id={titleId} className={styles.panelTitle}>{scenario.title}</h2>
        {onClose && (
          <button type="button" className={styles.close} aria-label="Закрити поради" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M5 5l10 10M15 5 5 15" />
            </svg>
          </button>
        )}
      </div>
      <p className={styles.lead}>{scenario.lead}</p>
      <ol className={styles.steps}>
        {scenario.steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
      <p className={styles.avoid}>
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 2.8 18 17H2L10 2.8Z" /><path d="M10 8v4.2M10 14.6v.1" />
        </svg>
        <span>{scenario.avoid}</span>
      </p>
      {scenario.link && (
        scenario.link.external
          ? <a href={scenario.link.href} className={styles.panelLink} target="_blank" rel="noopener noreferrer">{scenario.link.label} →</a>
          : <Link href={scenario.link.href} className={styles.panelLink}>{scenario.link.label} →</Link>
      )}
      {scenario.clinics && <CallScript pet={pet} scenario={scenario} compact />}
      <p className={styles.panelFine}>Це перші кроки, а не лікування. Рішення ухвалює лікар.</p>
    </section>
  );
}
