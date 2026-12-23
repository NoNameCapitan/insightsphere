"use client";

import Link from "next/link";
import { useId } from "react";
import { track } from "@/lib/analytics";
import { SCENARIOS, scenarioHref, type ScenarioId } from "@/lib/urgent/scenarios";
import { ScenarioIcon } from "./ScenarioIcon";
import styles from "./Urgent.module.css";

/**
 * «Що сталося?» — five chips. With `onSelect` (the urgent list) the clinic
 * scenarios open their first steps in place; without it (home) every chip is
 * a link. The lost pet always leads to the poster page.
 */
export function ScenarioPicker({ selected = null, onSelect, from }: {
  selected?: ScenarioId | null;
  onSelect?: (id: ScenarioId | null) => void;
  from: "home" | "urgent";
}) {
  const headingId = useId();
  return (
    <section className={styles.scenarios} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.scenarioHeading}>Що сталося?</h2>
      <ul className={styles.chips}>
        {SCENARIOS.map((scenario) => (
          <li key={scenario.id}>
            {onSelect && scenario.clinics ? (
              <button
                type="button"
                aria-pressed={selected === scenario.id}
                data-key="paper"
                className={styles.chip}
                onClick={() => {
                  const next = selected === scenario.id ? null : scenario.id;
                  if (next) track("urgent_scenario_opened", { scenario: next, from });
                  onSelect(next);
                }}
              >
                <ScenarioIcon id={scenario.id} /><span>{scenario.chip}</span>
              </button>
            ) : (
              <Link
                href={scenarioHref(scenario)}
                data-key="paper"
                className={styles.chip}
                onClick={() => track("urgent_scenario_opened", { scenario: scenario.id, from })}
              >
                <ScenarioIcon id={scenario.id} /><span>{scenario.chip}</span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
