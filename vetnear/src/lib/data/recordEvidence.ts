import { formatCheckDate, freshnessOf } from "./quality";
import { isDemoPlace } from "./provenance";
import { freshPhoneEvidence, phoneEvidenceAgeDays } from "./phoneEvidence";
import type { Place } from "@/lib/types";

type State = "verified" | "due" | "outdated" | "reported" | "unverified" | "demo";
interface RecordEvidence { state: State; label: string; checked: string | null; isoDay: string | null }
const kyiv = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit" });

/** An explicitly contradicted address is not a destination. Unchecked is not contradicted. */
export function supportsPublicRoute(place: Pick<Place, "openSourceCheck">) {
  return place.openSourceCheck?.outcome !== "not_found";
}

/** Reject invalid/future evidence. Date-only strings name a Kyiv calendar day, not midnight UTC. */
export function recordedDay(value: unknown, now: Date): string | null {
  if (!Number.isFinite(+now) || typeof value !== "string" || !/^\d{4}-\d\d-\d\d(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d))?$/.test(value)) return null;
  const day = value.slice(0, 10);
  if (!formatCheckDate(day)) return null;
  if (value.length === 10) return day <= kyiv.format(now) ? day : null;
  const ts = Date.parse(value);
  return Number.isFinite(ts) && ts <= +now ? kyiv.format(ts) : null;
}

/** Describes the general RECORD, not capacity, admission, ownership, or a purchased tier. */
export function recordEvidence(place: Place, now = new Date()): RecordEvidence {
  const isoDay = recordedDay(place.lastVerifiedAt, now);
  const checked = formatCheckDate(isoDay);
  const result = (state: State, label: string) => ({ state, label, isoDay, checked });
  if (isDemoPlace(place)) return result("demo", "Демонстраційний запис");
  const outcome = place.openSourceCheck?.outcome;
  if (outcome === "not_found") return result("unverified", "Адресу не підтверджено");
  if (outcome === "unconfirmed") return result("unverified", "Дані не підтверджено");
  const verified = place.verificationStatus === "verified" || place.verificationStatus === "source_checked";
  const reported = place.dataSource === "partner_submitted";
  if (!verified || !isoDay)
    return reported ? result("reported", "Заявлено закладом") : result("unverified", "Потребує перевірки");
  const datedCall = phoneEvidenceAgeDays(place.phoneConfirmedAt, place.phoneConfirmedBy, now) !== null
    && recordedDay(place.phoneConfirmedAt, now) === isoDay;
  const phone = datedCall && freshPhoneEvidence(place.phoneConfirmedAt, place.phoneConfirmedBy, now);
  const source = Boolean(place.sourceUrl?.trim() || place.sourceLabel?.trim());
  if (!datedCall && (reported || !source)) return reported
    ? result("reported", "Заявлено закладом") : result("unverified", "Спосіб перевірки не вказано");
  const freshness = freshnessOf({ ...place, lastVerifiedAt: isoDay }, new Date(kyiv.format(now) + "T12:00:00Z"));
  if (freshness === "outdated") return result("outdated", "Дані застаріли");
  if (freshness === "due" || (datedCall && !phone)) return result("due", "Час повторити перевірку");
  return result("verified", phone ? "Звірено телефоном" : "Звірено з джерелом");
}
