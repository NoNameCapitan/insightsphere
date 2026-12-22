// Distance + open-now utilities (Module 2). Pure functions, server-safe.
import type { Coordinates, Place, PlaceWithDistance } from "@/lib/types";
import { freshPhoneEvidence } from "@/lib/data/phoneEvidence";
import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";

const R = 6371000; // Earth radius (m)
const toRad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in meters between two coordinates. */
export function calculateDistance(a: Coordinates, b: Coordinates): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/** Back-compat alias used by earlier code. */
export const haversineMeters = calculateDistance;

export function formatDistance(
  meters: number | null,
  units = { m: "м", km: "км" },
): string {
  if (meters == null) return "—";
  if (meters < 1000) return `${Math.round(meters)} ${units.m}`;
  return `${(meters / 1000).toFixed(1).replace(".", ",")} ${units.km}`;
}

const kyivClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Kyiv", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function confirmedAllDayHours(place: Place, now = new Date()): boolean {
  return place.isOpen24_7 && !isDemoPlace(place) && isSearchablePublicPlace(place) &&
    (place.verificationStatus === "verified" || place.verificationStatus === "source_checked") &&
    place.openSourceCheck?.outcome !== "not_found" && place.openSourceCheck?.outcome !== "unconfirmed" &&
    freshPhoneEvidence(place.hours24ConfirmedAt, place.hours24ConfirmedBy, now);
}

/** A source-reported 24h schedule alone cannot prove open-now or overnight intake. */
export function getOpenNowStatus(
  place: Place,
  now: Date = new Date(),
): boolean | null {
  if (place.isOpen24_7) return confirmedAllDayHours(place, now) ? true : null;
  if (place.reportedHours24) return null;
  // Missing information is not evidence of closure (and never counts as open).
  if (!place.workingHours.length) return null;
  const session = scheduledSession(place.workingHours, now);
  // On a night-time search a clinic's published shift may be for inpatients
  // only. Keep the timetable available but do not derive a live Open badge.
  if (session.closesAt && session.isNight && (place.category === "veterinary_clinic" || place.category === "emergency_vet")) return null;
  return session.closesAt ? true : session.hasToday ? false : null;
}

/** Identify today's interval (including yesterday's overnight shift), in Kyiv time. */
export function scheduledSession(hours: Place["workingHours"], now: Date): { closesAt: string | null; hasToday: boolean; isNight: boolean } {
  const parts = kyivClock.formatToParts(now);
  const part = (field: Intl.DateTimeFormatPartTypes) => parts.find(({ type }) => type === field)?.value;
  const day = weekdays.indexOf(part("weekday") ?? "");
  const mins = Number(part("hour")) * 60 + Number(part("minute"));
  const isNight = mins < 6 * 60 || mins >= 22 * 60; // conservative display rule, not a claim about curfew or a clinic
  const toMin = (s: string) => {
    const [h, m] = s.split(":").map(Number);
    return h * 60 + (m || 0);
  };
  const hasToday = hours.some((h) => h.day === day);
  for (const wh of hours) {
    if (wh.closed) continue;
    const open = toMin(wh.open);
    const close = toMin(wh.close);
    if (wh.day === day && mins >= open && (close < open || mins < close)) return { closesAt: wh.close, hasToday, isNight };
    if (wh.day === (day + 6) % 7 && close < open && mins < close) return { closesAt: wh.close, hasToday, isNight };
  }
  return { closesAt: null, hasToday, isNight };
}

/** Back-compat alias. */
export const isOpenNow = getOpenNowStatus;

/** Attach a computed distance (meters) to each place from an origin. */
export function withDistances(
  places: Place[],
  origin: Coordinates | null,
): PlaceWithDistance[] {
  return places.map((p) => ({
    ...p,
    distanceMeters: origin
      ? calculateDistance(origin, { latitude: p.latitude, longitude: p.longitude })
      : null,
  }));
}

/** Keep only places within `radius` meters of the origin (if origin known). */
export function filterPlacesByRadius(
  places: PlaceWithDistance[],
  radius: number,
  origin: Coordinates | null,
): PlaceWithDistance[] {
  if (!origin) return places;
  return places.filter((p) => p.distanceMeters != null && p.distanceMeters <= radius);
}
