/** A call is historical evidence, not a live availability signal. Start a new
 * review on the 30th Kyiv calendar day, even if somebody edits the listing. */
export const PHONE_EVIDENCE_DAYS = 30;
const kyivDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit" });
const DAY = 86_400_000;
function asDayUTC(date: Date): number {
  const parts = kyivDate.formatToParts(date);
  const part = (key: string) => Number(parts.find(p => p.type === key)?.value);
  return Date.UTC(part("year"), part("month") - 1, part("day"));
}
export function phoneEvidenceAgeDays(date?: string | null, by?: string | null, now = new Date()): number | null {
  if (typeof by !== "string" || !by.trim() || typeof date !== "string" || !Number.isFinite(now.getTime()) ||
      !/^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d))?$/.test(date)) return null;
  const day = date.slice(0, 10);
  const midnight = Date.parse(day + "T00:00:00Z");
  if (!Number.isFinite(midnight) || new Date(midnight).toISOString().slice(0,10) !== day) return null;
  const moment = Date.parse(date);
  if (!Number.isFinite(moment) || (date.length > 10 && moment > now.getTime())) return null;
  const days = (asDayUTC(now) - (date.length === 10 ? midnight : asDayUTC(new Date(moment)))) / DAY;
  return days >= 0 ? days : null;
}
export function freshPhoneEvidence(date?: string | null, by?: string | null, now = new Date()): boolean {
  const age = phoneEvidenceAgeDays(date, by, now);
  return age !== null && age < PHONE_EVIDENCE_DAYS;
}
