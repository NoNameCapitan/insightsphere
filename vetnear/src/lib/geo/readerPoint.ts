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

/** How long a button may say «Визначаємо…». The browser's own timeout starts only after
 *  permission is given, so an unanswered question would otherwise hold it forever (1.72). */
export const GEO_ANSWER_MS = 12_000;
export type GeoFailure = "denied" | "failed" | "silent";

/**
 * Ask for one position. `onFail("silent")` frees the interface while the question
 * may still be open; a late «Дозволити» is still taken, a late refusal is still told.
 */
export function askPosition(
  onPoint: (point: Coordinates) => void,
  onFail: (why: GeoFailure) => void,
  options: PositionOptions = {},
): void {
  const timer = setTimeout(() => onFail("silent"), GEO_ANSWER_MS);
  navigator.geolocation.getCurrentPosition(
    (pos) => { clearTimeout(timer); onPoint({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }); },
    (error) => { clearTimeout(timer); onFail(error.code === 1 ? "denied" : "failed"); },
    { timeout: 10_000, ...options },
  );
}
