"use client";

import { HOLIDAY_NOTE, isHoliday } from "@/lib/dayMoment";
import { useMinuteClock } from "@/hooks/useMinuteClock";

/** Beside a posted schedule, only on the days when it is most likely wrong. */
export function HolidayNote() {
  const now = useMinuteClock();
  return now && isHoliday(now) ? <p role="note" className="mt-2 text-sm font-semibold text-ink">{HOLIDAY_NOTE}</p> : null;
}
