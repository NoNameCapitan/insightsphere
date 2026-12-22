"use client";

import { useMemo, useSyncExternalStore } from "react";

// One clock for everything on screen that depends on the time of day (open by
// schedule, night travel). It reads null during server rendering and
// hydration, so the first client render matches the HTML; the real minute
// arrives right after. It refreshes every 15 s and when a tab wakes up.
const tick = () => Math.floor(Date.now() / 60_000);
const initial = (): number | null => null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
const pulse = () => listeners.forEach((notify) => notify());

function subscribe(notify: () => void) {
  listeners.add(notify);
  if (timer === null) {
    timer = setInterval(pulse, 15_000);
    document.addEventListener("visibilitychange", pulse);
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size && timer !== null) {
      clearInterval(timer);
      timer = null;
      document.removeEventListener("visibilitychange", pulse);
    }
  };
}

/** The current minute as a Date, or null before hydration. */
export function useMinuteClock(): Date | null {
  const minute = useSyncExternalStore<number | null>(subscribe, tick, initial);
  // One Date per minute, so memoised work downstream reruns once a minute, not every render.
  return useMemo(() => (minute === null ? null : new Date(minute * 60_000)), [minute]);
}
