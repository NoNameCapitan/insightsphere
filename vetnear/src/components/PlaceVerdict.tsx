"use client";

import { useSyncExternalStore } from "react";
import { placeVerdict, URGENT_UNCONFIRMED, URGENT_UNCONFIRMED_BRIEF } from "@/lib/places/verdict";
import type { AlertAvailability } from "@/lib/safety/placeAvailability";
import type { Place } from "@/lib/types";

// All visible cards share a single clock; refresh after app/tab suspension too.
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
export function PlaceVerdict({ place, availability = "normal", urgent = false, brief = false }: {
  place: Place; availability?: AlertAvailability; urgent?: boolean;
  /** On the call sheet, where the full sentence already stands above the list. */
  brief?: boolean;
}) {
  const minute = useSyncExternalStore<number | null>(subscribe, tick, initial);
  const verdict = placeVerdict(place, availability, urgent, minute === null ? null : new Date(minute * 60_000));
  return <span className={availability === "closed" ? "text-sm font-bold text-emergency" : "text-sm font-semibold text-ink"}>
    {brief && verdict === URGENT_UNCONFIRMED ? URGENT_UNCONFIRMED_BRIEF : verdict}
  </span>;
}
