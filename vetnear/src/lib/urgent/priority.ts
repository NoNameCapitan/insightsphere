// «Кому дзвонити першим» (1.67). Pure, server-safe.
//
// A person whose animal is unwell has one decision to make: which number to
// dial first, and why. We order clinics by the evidence that someone is there
// now, then by time on the road, then by how fresh the record is.
//
// Nothing here confirms intake. A checked schedule, a 24/7 claim from the
// clinic's own site, municipal status or a visitor's signal are reasons to
// call first, never proof of night intake (charter; AGENTS.md). An open-map
// record never gets a basis at all: someone marking a pin is not the clinic's
// word.

import { isOpenMapRecord } from "@/lib/cities/osm";
import { confirmedAllDayHours, getOpenNowStatus } from "@/lib/distance";
import { isDemoPlace } from "@/lib/data/provenance";
import { isValidUaPhone } from "@/lib/data/quality";
import { recordEvidence } from "@/lib/data/recordEvidence";
import { isPhoneConfirmedEmergency } from "@/lib/data/verification";
import { travelMinutes } from "@/lib/route/eta";
import type { TravelMode } from "@/lib/maps";
import type { Place, PlaceWithDistance } from "@/lib/types";

/** The reason a clinic is in «Спершу телефонуйте сюди», strongest first. */
export type UrgentBasis =
  /** Urgent intake confirmed by a dated call in the last 30 days. */
  | "call_confirmed"
  /** Round-the-clock hours confirmed independently and recently. */
  | "hours_confirmed"
  /** 24/7 or a night doctor in the clinic's own published words. */
  | "round_clock_stated"
  /** Open right now by a checked published schedule (daytime only). */
  | "open_by_schedule";

/** How much the record itself can be trusted, separate from the basis. */
export type RecordTrust = "call" | "checked" | "due" | "stale" | "unchecked" | "open_map";

export interface UrgentStanding {
  /** Null puts the clinic among «Інші ветклініки з телефоном». */
  basis: UrgentBasis | null;
  municipal: boolean;
  callable: boolean;
  /** The clinic's own checked schedule says it is closed right now. */
  closedBySchedule: boolean;
  trust: RecordTrust;
}

export function isClinic(place: Pick<Place, "category">): boolean {
  return place.category === "veterinary_clinic" || place.category === "emergency_vet";
}

/** Kyiv's municipal clinics carry the city's own alert rule (КМДА, 17.09.2026). */
export function isMunicipalClinic(place: Pick<Place, "alertPolicy">): boolean {
  return place.alertPolicy === "municipal_severity_based";
}

/** 24/7 or a night doctor in the place's OWN words: never an open-map tag, never demo data. */
export function statesRoundTheClock(place: Place): boolean {
  return !isOpenMapRecord(place) && !isDemoPlace(place) &&
    Boolean(place.isOpen24_7 || place.reportedHours24 || place.nightDoctorOnSite);
}

/** The «24/7» filter: a confirmed schedule or the place's own claim, labelled as such on the card. */
export function hasRoundTheClockEvidence(place: Place, now = new Date()): boolean {
  return confirmedAllDayHours(place, now) || statesRoundTheClock(place);
}

export function hasCallablePhone(place: Pick<Place, "phone">): boolean {
  return typeof place.phone === "string" && isValidUaPhone(place.phone);
}

export function recordTrust(place: Place, now = new Date()): RecordTrust {
  if (isOpenMapRecord(place)) return "open_map";
  if (isPhoneConfirmedEmergency(place, now)) return "call";
  const { state } = recordEvidence(place, now);
  if (state === "verified") return "checked";
  if (state === "due") return "due";
  if (state === "outdated" || state === "reported") return "stale";
  return "unchecked";
}

/**
 * `live` false: the time of day is not known yet (server render, hydration),
 * so nothing is decided by a schedule. The real minute re-runs this on the client.
 */
export function urgentStanding(place: Place, now = new Date(), live = true): UrgentStanding {
  const trust = recordTrust(place, now);
  const openNow = live ? getOpenNowStatus(place, now) : null;
  // An outdated, unconfirmed or open-map record cannot lift a clinic above the rest.
  const usable = trust === "call" || trust === "checked" || trust === "due";
  let basis: UrgentBasis | null = null;
  if (isClinic(place) && usable) {
    if (isPhoneConfirmedEmergency(place, now)) basis = "call_confirmed";
    else if (confirmedAllDayHours(place, now)) basis = "hours_confirmed";
    else if (statesRoundTheClock(place)) basis = "round_clock_stated";
    else if (openNow === true) basis = "open_by_schedule";
  }
  return {
    basis,
    municipal: isMunicipalClinic(place),
    callable: hasCallablePhone(place),
    closedBySchedule: openNow === false,
    trust,
  };
}

// Costs are in minutes on the road, so evidence and distance trade honestly:
// a clinic stating 24/7 is worth a few extra minutes of driving, not an hour.
const BASIS_COST: Record<UrgentBasis, number> = {
  call_confirmed: 0,
  hours_confirmed: 4,
  round_clock_stated: 8,
  open_by_schedule: 12,
};
const TRUST_COST: Record<RecordTrust, number> = {
  call: 0,
  checked: 0,
  due: 4,
  stale: 10,
  unchecked: 12,
  open_map: 15,
};
/** Municipal clinics first among equals: the request of the pilot's owner (1.67). */
export const MUNICIPAL_BONUS = 5;
/** Closed by its own checked schedule: still listed, rarely the first call. */
const CLOSED_COST = 25;
/** Without a location every clinic is "somewhere in the city". */
const UNKNOWN_ROAD = 20;

export function urgentScore(standing: UrgentStanding, roadMinutes: number | null): number {
  const evidence = standing.basis
    ? BASIS_COST[standing.basis]
    : TRUST_COST[standing.trust] + (standing.closedBySchedule ? CLOSED_COST : 0);
  return (roadMinutes ?? UNKNOWN_ROAD) + evidence - (standing.municipal ? MUNICIPAL_BONUS : 0);
}

export interface UrgentEntry {
  place: PlaceWithDistance;
  standing: UrgentStanding;
  /** Estimated minutes for the reader's travel mode; null when unknown. */
  minutes: number | null;
  score: number;
}

export interface UrgentGroups {
  /** «Спершу телефонуйте сюди»: a basis to expect someone there now. */
  priority: UrgentEntry[];
  /** «Інші ветклініки з телефоном»: nearest and freshest first. */
  others: UrgentEntry[];
  /** Clinics left out of the urgent list because there is no number to call. */
  withoutPhone: number;
}

/**
 * Split already-filtered places into the two urgent groups. Ranking uses
 * driving time for everyone, so switching to "пішки" changes the minutes on
 * the cards but never reorders the list under the reader's thumb.
 */
export function urgentGroups(
  places: PlaceWithDistance[],
  { now = new Date(), live = true, mode = "driving", keepOrder = false }:
    { now?: Date; live?: boolean; mode?: TravelMode; keepOrder?: boolean } = {},
): UrgentGroups {
  const priority: (UrgentEntry & { day: string })[] = [];
  const others: (UrgentEntry & { day: string })[] = [];
  let withoutPhone = 0;
  for (const place of places) {
    if (!isClinic(place) || isDemoPlace(place)) continue;
    const standing = urgentStanding(place, now, live);
    if (!standing.callable) { withoutPhone += 1; continue; }
    const clock = live ? now : null;
    const road = travelMinutes(place.distanceMeters, "driving", clock);
    const entry = {
      place,
      standing,
      minutes: travelMinutes(place.distanceMeters, mode, clock),
      score: urgentScore(standing, road),
      day: recordEvidence(place, now).isoDay ?? "",
    };
    (standing.basis ? priority : others).push(entry);
  }
  const order = (a: { score: number; day: string; place: Place }, b: { score: number; day: string; place: Place }) =>
    a.score - b.score || b.day.localeCompare(a.day) || a.place.name.localeCompare(b.place.name, "uk");
  const strip = ({ day: _day, ...entry }: UrgentEntry & { day: string }): UrgentEntry => entry;
  // keepOrder: the reader chose a sort; split into groups without re-ranking.
  return {
    priority: (keepOrder ? priority : priority.sort(order)).map(strip),
    others: (keepOrder ? others : others.sort(order)).map(strip),
    withoutPhone,
  };
}

/** Plain words for the basis, as printed on a card. Never "приймає". */
export const BASIS_LABEL: Record<UrgentBasis, string> = {
  call_confirmed: "Невідкладний прийом підтверджено дзвінком",
  hours_confirmed: "Цілодобовий графік підтверджено",
  round_clock_stated: "24/7 — зі слів закладу",
  open_by_schedule: "Відчинено за графіком",
};

/** What the «Спершу телефонуйте сюди» group rests on, in one honest sentence. */
export const PRIORITY_NOTE =
  "Тут є підстава чекати, що хтось на місці зараз: підтвердження дзвінком, цілодобовий графік, черговий лікар або відкрито за перевіреним графіком. Прийом це не гарантує — спершу зателефонуйте.";

/** With fewer reasons than this the second group stays open: one or two numbers may not answer. */
export const FOLD_FROM = 3;
const REST_FIRST = 8;

/** 1.70: urgent mode shows only the clinics with a reason; the rest folds into one row. */
export function foldsRest(groups: UrgentGroups): boolean {
  return groups.priority.length >= FOLD_FROM && groups.others.length > 0;
}

/** How many of the second group are on the page for a list of this size. */
export function restShown(groups: UrgentGroups, limit: number): number {
  return foldsRest(groups) ? Math.max(REST_FIRST, limit - groups.priority.length) : Math.max(0, limit - groups.priority.length);
}
