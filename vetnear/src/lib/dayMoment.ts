// What kind of moment it is in Kyiv, when that changes whether a posted schedule
// can be believed (1.72). It never says a place is open or closed, and never
// states curfew hours: they differ by region and change by order.
import { scheduledSession } from "@/lib/distance";

export type DayMoment = "night" | "holiday" | null;

const kyivDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit" });

/** State holidays with a fixed date, plus the two eves on which places usually shorten the day. */
const FIXED = new Set(["01-01", "03-08", "05-01", "05-08", "06-28", "07-15", "08-24", "10-01", "12-24", "12-25", "12-31"]);

/** Easter by the Julian paschal cycle, as a Gregorian date (valid 1900–2099). */
export function easterDate(year: number): string {
  const d = (19 * (year % 19) + 15) % 30;
  const e = (2 * (year % 4) + 4 * (year % 7) - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31);
  const day = ((d + e + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day + 13)).toISOString().slice(0, 10);
}

export function isHoliday(now: Date): boolean {
  const iso = kyivDate.format(now);
  if (FIXED.has(iso.slice(5))) return true;
  const easter = easterDate(Number(iso.slice(0, 4)));
  const trinity = new Date(Date.parse(`${easter}T00:00:00Z`) + 49 * 86_400_000).toISOString().slice(0, 10);
  return iso === easter || iso === trinity;
}

/** Night wins: at night the first question is whether anybody answers at all. */
export function dayMoment(now: Date | null): DayMoment {
  if (!now) return null;
  if (scheduledSession([], now).isNight) return "night";
  return isHoliday(now) ? "holiday" : null;
}

export const HOLIDAY_NOTE = "Сьогодні святковий день: графік може бути іншим. Спершу зателефонуйте.";
export const URGENT_MOMENT_NOTE: Record<"night" | "holiday", string> = {
  night: "Ніч: спитайте, чи приймає лікар і як доїхати, якщо діє комендантська година.",
  holiday: "Сьогодні свято: спитайте, чи приймає лікар зараз.",
};
