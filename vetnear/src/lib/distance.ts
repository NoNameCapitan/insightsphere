// Distance + open-now utilities (Module 2). Pure functions, server-safe.
import type { Coordinates, Place, PlaceWithDistance } from "@/lib/types";
import { hasAttributedConfirmation } from "@/lib/data/provenance";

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
  return `${(meters / 1000).toFixed(1)} ${units.km}`;
}

const kyivClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Kyiv", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
type Hours24 = Pick<Place, "isOpen24_7" | "hours24ConfirmedAt" | "hours24ConfirmedBy">;
export function confirmedAllDayHours(place: Hours24): boolean {
  return place.isOpen24_7 && hasAttributedConfirmation(place.hours24ConfirmedAt, place.hours24ConfirmedBy);
}

/** A source-reported 24h schedule alone cannot prove open-now or overnight intake. */
export function getOpenNowStatus(
  place: Hours24 & Pick<Place, "workingHours">,
  now: Date = new Date(),
): boolean | null {
  if (place.isOpen24_7) return confirmedAllDayHours(place) ? true : null;
  // Missing information is not evidence of closure (and never counts as open).
  if (!place.workingHours.length) return null;
  const parts = kyivClock.formatToParts(now);
  const part = (field: Intl.DateTimeFormatPartTypes) => parts.find(({ type }) => type === field)?.value;
  const day = weekdays.indexOf(part("weekday") ?? "");
  const mins = Number(part("hour")) * 60 + Number(part("minute"));
  const toMin = (s: string) => {
    const [h, m] = s.split(":").map(Number);
    return h * 60 + (m || 0);
  };
  for (const wh of place.workingHours) {
    if (wh.closed) continue;
    const open = toMin(wh.open);
    const close = toMin(wh.close);
    if (wh.day === day && mins >= open && (close < open || mins < close)) return true;
    if (wh.day === (day + 6) % 7 && close < open && mins < close) return true;
  }
  return false;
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
