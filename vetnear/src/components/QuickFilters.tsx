"use client";

import type { ReactNode } from "react";
import { LIST_TOGGLES } from "@/lib/places/quickToggles";
import type { FilterState } from "@/lib/types";
import styles from "./QuickFilters.module.css";

/**
 * Three toggles that stay in reach while the list scrolls (1.67). Each one is a
 * plain URL filter, so a link keeps them; the full set stays in «Ще фільтри».
 * A pressed toggle fills (as the category chips and the map's toggles do) and
 * keeps its width, so pressing one never moves its neighbours.
 */
export function QuickFilters({ filters, onChange, children }: { children?: ReactNode; filters: FilterState; onChange: (patch: Partial<FilterState>) => void }) {
  return <div role="group" aria-label="Швидкі фільтри" className={styles.quick}>
    {children}
    {LIST_TOGGLES.map(({ key, label, hint }) => (
      <button key={key} type="button" className={styles.toggle} aria-pressed={filters[key]}
        title={hint} onClick={() => onChange({ [key]: !filters[key] } as Partial<FilterState>)}>
        {label}
      </button>
    ))}
  </div>;
}
