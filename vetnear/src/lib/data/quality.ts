// Data quality audit (Trust is visible, Fail closed). Pure, server-safe, and
// runnable from Node scripts: the same rules power the tests, the
// `npm run data:audit` report and the visible freshness in the interface.
//
// Severity:
//  - critical — a claim the product must never make (urgent care without a
//    recorded phone confirmation, a broken phone, a pin outside Kyiv,
//    a verification date in the future, duplicate ids). Blocks a release.
//  - warning  — the record still helps, but trust is weakened (verification
//    older than the public "outdated" threshold, a clinic without a phone,
//    no source).
//  - notice   — the re-verification queue: due dates, missing hours,
//    approximate coordinates, records still under review.

import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { freshPhoneEvidence, PHONE_EVIDENCE_DAYS } from "@/lib/data/phoneEvidence";
import type { Place, PlaceCategory } from "@/lib/types";

/** Re-verification cadence from docs/data-verification-checklist.md. */
export const REVERIFY_DAYS_STANDARD = 90;
export const REVERIFY_DAYS_URGENT = PHONE_EVIDENCE_DAYS;
/** After this, the interface marks the record as possibly outdated. */
export const OUTDATED_DAYS = 180;
/** A candidate may wait this long for its first check; then verify it or remove it. */
export const REVIEW_LIMIT_DAYS = 90;

/** Generous Kyiv city box: catches swapped or default coordinates, not suburbs. */
export const KYIV_BOUNDS = { minLat: 50.2, maxLat: 50.65, minLng: 30.2, maxLng: 30.9 };

/** Shelters stand outside the city: the Kyiv region with a margin (1.70). */
export const REGION_BOUNDS = { minLat: 49.1, maxLat: 51.6, minLng: 29.2, maxLng: 32.2 };

export type IssueSeverity = "critical" | "warning" | "notice";

export type IssueCode =
  | "urgent_unconfirmed"
  | "hours24_unconfirmed"
  | "invalid_phone"
  | "outside_kyiv"
  | "future_verification"
  | "duplicate_id"
  | "duplicate_slug"
  | "verification_outdated"
  | "missing_verification_date"
  | "clinic_without_phone"
  | "no_source"
  | "reverification_due"
  | "no_hours"
  | "approximate_coordinates"
  | "under_review"
  | "review_overdue"
  | "source_not_found"
  | "source_unconfirmed";

export const ISSUE_META: Record<IssueCode, { severity: IssueSeverity; label: string }> = {
  urgent_unconfirmed: { severity: "critical", label: "Невідкладна допомога без підтвердження дзвінком" },
  // The interface already says "24/7 за даними закладу, не підтверджено"
  // and never derives "open now" from it — so this is the first call to make, not a lie.
  hours24_unconfirmed: { severity: "warning", label: "24/7 лише за даними закладу — підтвердити дзвінком" },
  invalid_phone: { severity: "critical", label: "Некоректний номер телефону" },
  outside_kyiv: { severity: "critical", label: "Координати поза Києвом" },
  future_verification: { severity: "critical", label: "Дата перевірки в майбутньому" },
  duplicate_id: { severity: "critical", label: "Повторюваний id" },
  duplicate_slug: { severity: "critical", label: "Повторюваний slug" },
  verification_outdated: { severity: "warning", label: `Перевірка старша за ${OUTDATED_DAYS} днів` },
  missing_verification_date: { severity: "warning", label: "Немає дати перевірки" },
  clinic_without_phone: { severity: "warning", label: "Ветклініка без телефону" },
  no_source: { severity: "warning", label: "Не вказано джерело" },
  reverification_due: { severity: "notice", label: "Настав час повторної перевірки" },
  no_hours: { severity: "notice", label: "Немає графіка роботи" },
  approximate_coordinates: { severity: "notice", label: "Приблизні координати (маршрут за адресою)" },
  under_review: { severity: "notice", label: "Запис ще на перевірці" },
  source_not_found: { severity: "warning", label: "Адреси немає в офіційному списку мережі — подзвонити або прибрати" },
  source_unconfirmed: { severity: "notice", label: "Не підтверджено у відкритих джерелах" },
  review_overdue: { severity: "warning", label: `Кандидат на перевірці понад ${REVIEW_LIMIT_DAYS} днів — перевірити або прибрати` },
};

export interface DataIssue {
  placeId: string;
  placeName: string;
  code: IssueCode;
  severity: IssueSeverity;
  detail?: string;
}

const DAY_MS = 86_400_000;
const CLINICS: PlaceCategory[] = ["veterinary_clinic", "emergency_vet"];

/** UA numbers as dialled from Kyiv: +380XXXXXXXXX, or a national 0800/0XX number. */
export function isValidUaPhone(phone: string): boolean {
  const compact = phone.replace(/[\s()-]/g, "");
  return /^\+380\d{9}$/.test(compact) || /^0\d{9}$/.test(compact);
}

function validDay(value: string | null | undefined): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  const day = value.slice(0, 10);
  const time = Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === day ? day : null;
}

/** Whole days since the last recorded verification; null when there is no usable date. */
export function verificationAgeDays(place: Pick<Place, "lastVerifiedAt">, now: Date = new Date()): number | null {
  const day = validDay(place.lastVerifiedAt);
  if (!day) return null;
  return Math.floor((now.getTime() - Date.parse(`${day}T00:00:00Z`)) / DAY_MS);
}

/** Urgent-relevant records (24/7, emergency flags) are re-checked monthly; so is a shelter's «приймаємо / переповнені». */
export function reverifyIntervalDays(place: Place): number {
  return place.isOpen24_7 || place.reportedHours24 || place.nightDoctorOnSite || place.emergencyAvailable || place.category === "emergency_vet" || Boolean(place.care)
    ? REVERIFY_DAYS_URGENT : REVERIFY_DAYS_STANDARD;
}

export type Freshness = "fresh" | "due" | "outdated" | "unknown";

/** One word for the interface and the report. */
export function freshnessOf(place: Place, now: Date = new Date()): Freshness {
  const age = verificationAgeDays(place, now);
  if (age === null || age < 0) return "unknown";
  if (age >= OUTDATED_DAYS) return "outdated";
  if (age >= reverifyIntervalDays(place)) return "due";
  return "fresh";
}

export function auditPlace(place: Place, now: Date = new Date()): DataIssue[] {
  const issues: DataIssue[] = [];
  const add = (code: IssueCode, detail?: string) =>
    issues.push({ placeId: place.id, placeName: place.name, code, severity: ISSUE_META[code].severity, detail });

  const claimsUrgent = place.category === "emergency_vet" || place.emergencyAvailable === true;
  if (claimsUrgent && !freshPhoneEvidence(place.phoneConfirmedAt, place.phoneConfirmedBy, now)) add("urgent_unconfirmed");
  if (place.isOpen24_7 && !freshPhoneEvidence(place.hours24ConfirmedAt, place.hours24ConfirmedBy, now)) add("hours24_unconfirmed");

  const phone = place.phone?.trim();
  if (phone && !isValidUaPhone(phone)) add("invalid_phone", phone);
  if (!phone && CLINICS.includes(place.category)) add("clinic_without_phone");

  const { minLat, maxLat, minLng, maxLng } = place.care?.outside ? REGION_BOUNDS : KYIV_BOUNDS;
  if (!(place.latitude >= minLat && place.latitude <= maxLat && place.longitude >= minLng && place.longitude <= maxLng)) {
    add("outside_kyiv", `${place.latitude}, ${place.longitude}`);
  }

  const age = verificationAgeDays(place, now);
  if (age === null) add("missing_verification_date");
  else if (age < 0) add("future_verification", place.lastVerifiedAt ?? undefined);
  else if (age >= OUTDATED_DAYS) add("verification_outdated", `${age} дн.`);
  else if (age >= reverifyIntervalDays(place)) add("reverification_due", `${age} дн.`);

  if (!isDemoPlace(place) && !place.sourceUrl?.trim() && !place.sourceLabel?.trim()) add("no_source");
  if (!place.isOpen24_7 && !place.workingHours.length) add("no_hours");
  if (place.routeByAddress) add("approximate_coordinates");
  if (place.openSourceCheck?.outcome === "not_found") add("source_not_found", place.openSourceCheck.note);
  if (place.openSourceCheck?.outcome === "unconfirmed") add("source_unconfirmed", place.openSourceCheck.note);
  if (place.verificationStatus === "needs_review") {
    const added = validDay(place.createdAt);
    const waiting = added ? Math.floor((now.getTime() - Date.parse(`${added}T00:00:00Z`)) / DAY_MS) : null;
    if (waiting !== null && waiting > REVIEW_LIMIT_DAYS) add("review_overdue", `${waiting} дн.`);
    else add("under_review");
  }
  return issues;
}

export interface DataAudit {
  checkedAt: string;
  total: number;
  publicCount: number;
  issues: DataIssue[];
  counts: Record<IssueSeverity, number>;
  byCode: Partial<Record<IssueCode, number>>;
  freshness: Record<Freshness, number>;
  /** Public records to call next: clinics first, then the longest unchecked. */
  queue: { placeId: string; placeName: string; category: PlaceCategory; ageDays: number | null; freshness: Freshness; urgentRelevant: boolean }[];
}

const QUEUE_WEIGHT: Partial<Record<PlaceCategory, number>> = { emergency_vet: 0, veterinary_clinic: 0, vet_pharmacy: 1 };

export function auditPlaces(places: Place[], now: Date = new Date()): DataAudit {
  const issues = places.flatMap((place) => auditPlace(place, now));
  for (const key of ["id", "slug"] as const) {
    const seen = new Map<string, Place>();
    for (const place of places) {
      if (seen.has(place[key])) {
        const code = key === "id" ? "duplicate_id" : "duplicate_slug";
        issues.push({ placeId: place.id, placeName: place.name, code, severity: "critical", detail: place[key] });
      } else seen.set(place[key], place);
    }
  }
  const counts: Record<IssueSeverity, number> = { critical: 0, warning: 0, notice: 0 };
  const byCode: Partial<Record<IssueCode, number>> = {};
  for (const issue of issues) {
    counts[issue.severity] += 1;
    byCode[issue.code] = (byCode[issue.code] ?? 0) + 1;
  }
  const publicPlaces = places.filter((place) => isSearchablePublicPlace(place) && !isDemoPlace(place));
  const freshness: Record<Freshness, number> = { fresh: 0, due: 0, outdated: 0, unknown: 0 };
  for (const place of publicPlaces) freshness[freshnessOf(place, now)] += 1;
  const unconfirmed24 = new Set(issues.filter((i) => i.code === "hours24_unconfirmed" || i.code === "urgent_unconfirmed").map((i) => i.placeId));
  const queue = publicPlaces
    .map((place) => ({
      placeId: place.id, placeName: place.name, category: place.category,
      ageDays: verificationAgeDays(place, now), freshness: freshnessOf(place, now),
      urgentRelevant: !place.care && reverifyIntervalDays(place) === REVERIFY_DAYS_URGENT,
    }))
    .filter((entry) => entry.freshness !== "fresh" || unconfirmed24.has(entry.placeId))
    // Urgent-relevant claims first, then clinics, then the longest unchecked.
    .sort((a, b) => Number(b.urgentRelevant) - Number(a.urgentRelevant)
      || (QUEUE_WEIGHT[a.category] ?? 2) - (QUEUE_WEIGHT[b.category] ?? 2)
      || (b.ageDays ?? Number.MAX_SAFE_INTEGER) - (a.ageDays ?? Number.MAX_SAFE_INTEGER)
      || a.placeName.localeCompare(b.placeName, "uk"));
  return { checkedAt: now.toISOString(), total: places.length, publicCount: publicPlaces.length, issues, counts, byCode, freshness, queue };
}

/** "29.06.2026" — compact, unambiguous, the same on server and client. */
export function formatCheckDate(value: string | null | undefined): string | null {
  const day = validDay(value);
  if (!day) return null;
  const [y, m, d] = day.split("-");
  return `${d}.${m}.${y}`;
}

/** "29 червня 2026" — for the place page. */
export function formatCheckDateLong(value: string | null | undefined): string | null {
  const day = validDay(value);
  if (!day) return null;
  return new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${day}T00:00:00Z`)).replace(/\s?р\.$/, "");
}
