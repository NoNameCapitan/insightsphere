"use client";

import { TRAVEL_MODES } from "@/lib/maps";
import { useTravelMode } from "@/lib/route/travelMode";
import styles from "./TravelModeSwitch.module.css";

/** "How do you get there": one choice, remembered, used by every route button. */
export function TravelModeSwitch({ className = "" }: { className?: string }) {
  const [mode, setMode] = useTravelMode();
  return (
    <div className={`${styles.switch} ${className}`} role="group" aria-label="Як ви добираєтесь">
      <span className={styles.label} aria-hidden="true">Маршрут:</span>
      {TRAVEL_MODES.map((option) => (
        <button key={option.value} type="button" aria-pressed={mode === option.value} data-key="paper" className={styles.option} onClick={() => setMode(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}
