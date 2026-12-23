// Freshness you can see (1.67). Pure, server-safe.
//
// Three different things are kept apart, as the charter asks: the METHOD of
// the last check (a call, a published source, an open map), its DATE, and the
// STATUS a reader acts on. A status is never better than its evidence: an old
// call is "потребує перевірки", not "підтверджено".

import { isOpenMapRecord } from "@/lib/cities/osm";
import { hasAttributedConfirmation, isDemoPlace, isSearchablePublicPlace } from "./provenance";
import { reverifyIntervalDays } from "./quality";
import { recordEvidence, recordedDay } from "./recordEvidence";
import { isPhoneConfirmedEmergency } from "./verification";
import { plural } from "@/lib/text/plural";
import type { Place } from "@/lib/types";

/** The public indicator counts checks of the last two weeks (brief 1.67). */
export const INDICATOR_WINDOW_DAYS = 14;
/** «Перевірені нещодавно»: the urgent re-check interval and the life of a call. */
export const FRESH_WINDOW_DAYS = 30;

const DAY_MS = 86_400_000;
const kyivDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit" });

/** Whole Kyiv calendar days from an ISO day to today; null for a missing or future day. */
export function kyivDaysSince(isoDay: string | null | undefined, now = new Date()): number | null {
  if (!isoDay || !/^\d{4}-\d\d-\d\d$/.test(isoDay)) return null;
  const days = (Date.parse(`${kyivDay.format(now)}T00:00:00Z`) - Date.parse(`${isoDay}T00:00:00Z`)) / DAY_MS;
  return Number.isFinite(days) && days >= 0 ? days : null;
}

/** Checked by call or against a named source within `days` Kyiv days. */
export function checkedWithin(place: Place, days: number, now = new Date()): boolean {
  const info = recordEvidence(place, now);
  if (info.state !== "verified" && info.state !== "due") return false;
  const age = kyivDaysSince(info.isoDay, now);
  return age !== null && age < days;
}

export type CheckMethod = "call" | "source" | "open_map" | "clinic" | "none";

/** How the last check was made, independent of how old it is. */
export function checkMethod(place: Place, now = new Date()): CheckMethod {
  if (isOpenMapRecord(place)) return "open_map";
  const day = recordedDay(place.lastVerifiedAt, now);
  if (day && hasAttributedConfirmation(place.phoneConfirmedAt, place.phoneConfirmedBy)
    && recordedDay(place.phoneConfirmedAt, now) === day) return "call";
  if (place.sourceUrl?.trim() || place.sourceLabel?.trim()) return "source";
  if (place.dataSource === "partner_submitted") return "clinic";
  return "none";
}

export type TrustTone = "call" | "source" | "due" | "unchecked";

export interface TrustStatus {
  tone: TrustTone;
  /** Two or three words, the same set everywhere. */
  label: "Підтверджено дзвінком" | "Лише за джерелом" | "Потребує перевірки" | "Демонстраційний запис";
  method: CheckMethod;
  /** The method in words, for the line under the status. */
  methodText: string;
  /** dd.mm.yyyy of the last check, or null. */
  checked: string | null;
  isoDay: string | null;
  /** Why a record needs a check, in a few words; null when it does not. */
  reason: string | null;
}

const METHOD_TEXT: Record<CheckMethod, string> = {
  call: "дзвінок у заклад",
  source: "публічне джерело",
  open_map: "відкрита мапа",
  clinic: "зі слів закладу",
  none: "спосіб не вказано",
};

/** One status for a card, a list row and a place page. */
export function trustStatus(place: Place, now = new Date()): TrustStatus {
  const info = recordEvidence(place, now);
  const method = checkMethod(place, now);
  const methodText = method === "source" && place.sourceLabel?.trim() ? place.sourceLabel.trim() : METHOD_TEXT[method];
  const base = { method, methodText, checked: info.checked, isoDay: info.isoDay };
  if (info.state === "demo") return { ...base, tone: "unchecked", label: "Демонстраційний запис", reason: "не для реального звернення" };
  if (method === "open_map") return { ...base, tone: "unchecked", label: "Потребує перевірки", reason: "запис з відкритої мапи, заклад його не підтверджував" };
  if (info.state === "verified") {
    return method === "call"
      ? { ...base, tone: "call", label: "Підтверджено дзвінком", reason: null }
      : { ...base, tone: "source", label: "Лише за джерелом", reason: null };
  }
  if (info.state === "due") {
    const callAged = method === "call" && info.label === "Час повторити перевірку";
    return { ...base, tone: "due", label: "Потребує перевірки",
      reason: callAged ? `дзвінок давніший за ${FRESH_WINDOW_DAYS} днів` : `перевірка давніша за ${reverifyIntervalDays(place)} днів` };
  }
  if (info.state === "outdated") return { ...base, tone: "due", label: "Потребує перевірки", reason: "дані застаріли" };
  if (info.state === "reported") return { ...base, tone: "unchecked", label: "Потребує перевірки", reason: "відомості від закладу, ще не перевірені" };
  const reason = info.label === "Адресу не підтверджено" ? "адресу не підтверджено джерелом"
    : info.label === "Дані не підтверджено" ? "джерело не підтвердило дані"
    : info.label === "Спосіб перевірки не вказано" ? "спосіб перевірки не вказано"
    : "ще не перевірено";
  return { ...base, tone: "unchecked", label: "Потребує перевірки", reason };
}

export interface FreshnessSummary {
  /** Curated public records the summary describes (open-map records excluded). */
  total: number;
  /** Checked within INDICATOR_WINDOW_DAYS, by method. */
  recent: { call: number; source: number };
  /** Checked within FRESH_WINDOW_DAYS, by method. */
  month: { call: number; source: number };
  /** The newest batch of checks: from–to days within a week of the newest, and its size. */
  latest: { from: string; to: string; count: number } | null;
  /** Clinics whose urgent intake is confirmed by a call right now. */
  callConfirmed: number;
}

export function freshnessSummary(places: Place[], now = new Date()): FreshnessSummary {
  const curated = places.filter((p) => isSearchablePublicPlace(p) && !isDemoPlace(p) && !isOpenMapRecord(p));
  const recent = { call: 0, source: 0 };
  const month = { call: 0, source: 0 };
  const days: string[] = [];
  let callConfirmed = 0;
  for (const place of curated) {
    if (isPhoneConfirmedEmergency(place, now)) callConfirmed += 1;
    const info = recordEvidence(place, now);
    if ((info.state !== "verified" && info.state !== "due") || !info.isoDay) continue;
    days.push(info.isoDay);
    const age = kyivDaysSince(info.isoDay, now);
    if (age === null) continue;
    const key = checkMethod(place, now) === "call" ? "call" : "source";
    if (age < INDICATOR_WINDOW_DAYS) recent[key] += 1;
    if (age < FRESH_WINDOW_DAYS) month[key] += 1;
  }
  days.sort();
  const to = days.at(-1);
  let latest: FreshnessSummary["latest"] = null;
  if (to) {
    const floor = new Date(Date.parse(`${to}T00:00:00Z`) - 6 * DAY_MS).toISOString().slice(0, 10);
    const batch = days.filter((d) => d >= floor);
    latest = { from: batch[0], to, count: batch.length };
  }
  return { total: curated.length, recent, month, latest, callConfirmed };
}

const MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];

/** "2 грудня", "1–2 грудня", "28 листопада – 2 грудня". */
export function formatDayRange(from: string, to: string): string {
  const [, fm, fd] = from.split("-").map(Number);
  const [, tm, td] = to.split("-").map(Number);
  if (from === to) return `${td} ${MONTHS[tm - 1]}`;
  if (fm === tm) return `${fd}–${td} ${MONTHS[tm - 1]}`;
  return `${fd} ${MONTHS[fm - 1]} – ${td} ${MONTHS[tm - 1]}`;
}

const places = (n: number) => `${n} ${plural(n, "місце", "місця", "місць")}`;

/** The public indicator in plain words. Honest when nothing is fresh. */
export function freshnessLines(summary: FreshnessSummary): { headline: string; detail: string; recent: number } {
  const recent = summary.recent.call + summary.recent.source;
  const headline = recent
    ? `За ${INDICATOR_WINDOW_DAYS} днів перевірено ${places(recent)}`
    : `За ${INDICATOR_WINDOW_DAYS} днів нових перевірок не було`;
  const parts: string[] = [];
  if (recent) parts.push(`дзвінком — ${summary.recent.call}, за джерелами — ${summary.recent.source}`);
  else if (summary.latest) parts.push(`останні — ${formatDayRange(summary.latest.from, summary.latest.to)}, ${places(summary.latest.count)}`);
  parts.push(summary.callConfirmed
    ? `невідкладний прийом підтверджено дзвінком у ${summary.callConfirmed}`
    : "підтверджень прийому дзвінком поки немає");
  return { headline, detail: parts.join(" · "), recent };
}

/** The same count for one category's list (1.70): one sentence, and never a round number to look better. */
export function categoryFreshness(summary: FreshnessSummary): string | null {
  if (!summary.total) return null;
  const recent = summary.recent.call + summary.recent.source;
  if (recent) return `За ${INDICATOR_WINDOW_DAYS} днів звірено ${places(recent)}: дзвінком ${summary.recent.call}, за джерелом ${summary.recent.source}`;
  return summary.latest ? `За ${INDICATOR_WINDOW_DAYS} днів нових перевірок не було. Остання ${formatDayRange(summary.latest.to, summary.latest.to)}` : "Ці заклади ми ще не звіряли";
}
