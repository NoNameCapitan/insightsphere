// Where the reader is (1.68), shared by the list and the map: one saved point
// on this device, and whether the browser may be asked again without a prompt.
// Nothing here leaves the browser.
import type { Coordinates } from "@/lib/types";

export const READER_POINT_KEY = "vetnear:coords";

export function readReaderPoint(): Coordinates | null {
  try {
    const raw = localStorage.getItem(READER_POINT_KEY);
    if (!raw) return null;
    const point = JSON.parse(raw) as Coordinates;
    const valid = Number.isFinite(point?.latitude) && Math.abs(point.latitude) <= 90 &&
      Number.isFinite(point?.longitude) && Math.abs(point.longitude) <= 180;
    return valid ? { latitude: point.latitude, longitude: point.longitude } : null;
  } catch {
    return null;
  }
}

export function saveReaderPoint(point: Coordinates): void {
  try {
    localStorage.setItem(READER_POINT_KEY, JSON.stringify(point));
  } catch {
    /* storage may be unavailable */
  }
}

/**
 * True only when the reader has already allowed location for this site, so a
 * request shows no prompt. Browsers that cannot say (no Permissions API, or
 * one without geolocation) count as "not allowed": the button asks instead.
 */
export async function locationAllowed(): Promise<boolean> {
  try {
    if (!("geolocation" in navigator) || !navigator.permissions?.query) return false;
    return (await navigator.permissions.query({ name: "geolocation" })).state === "granted";
  } catch {
    return false;
  }
}
