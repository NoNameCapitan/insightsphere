"use client";

import { useMinuteClock } from "@/hooks/useMinuteClock";
import { placeVerdict } from "@/lib/places/verdict";
import type { AlertAvailability } from "@/lib/safety/placeAvailability";
import type { Place } from "@/lib/types";

/** All visible cards share one minute clock (hooks/useMinuteClock). */
export function PlaceVerdict({ place, availability = "normal", urgent = false }: {
  place: Place; availability?: AlertAvailability; urgent?: boolean;
}) {
  const clock = useMinuteClock();
  return <span className={availability === "closed" ? "text-sm font-bold text-emergency" : "text-sm font-semibold text-ink"}>
    {placeVerdict(place, availability, urgent, clock)}
  </span>;
}
