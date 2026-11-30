// Data provenance helpers (P0 — data honesty). Pure, server-safe.
import type { DataSource, Place, VerificationStatus } from "@/lib/types";

export function dataSourceOf(p: { dataSource?: DataSource }): DataSource {
  return p.dataSource ?? "demo";
}

export function verificationOf(p: {
  verificationStatus?: VerificationStatus;
}): VerificationStatus {
  return p.verificationStatus ?? "demo";
}

/** A place is "demo" when its source or verification says so (missing => demo). */
export function isDemoPlace(p: Place): boolean {
  return dataSourceOf(p) === "demo" || verificationOf(p) === "demo";
}

/** Verified means a human confirmed it (verified status or manually-verified source). */
export function isVerifiedPlace(p: Place): boolean {
  return verificationOf(p) === "verified" || dataSourceOf(p) === "manual_verified";
}

export function hasCoordinates(p: Place): boolean {
  return (
    typeof p.latitude === "number" &&
    typeof p.longitude === "number" &&
    Number.isFinite(p.latitude) &&
    Number.isFinite(p.longitude)
  );
}

/** A place needs geocoding if flagged so, or it simply has no valid coordinates. */
export function needsGeocoding(p: Place): boolean {
  return verificationOf(p) === "needs_geocoding" || !hasCoordinates(p);
}

/**
 * Only places that are approved, not rejected/needs-geocoding, and have valid
 * coordinates may appear in public, distance-based discovery / on the map.
 */
export function isSearchablePublicPlace(p: Place): boolean {
  if (p.status !== "approved") return false;
  const v = verificationOf(p);
  if (v === "rejected" || v === "needs_geocoding") return false;
  return hasCoordinates(p);
}

export interface DataBadge {
  label: string;
  tone: "demo" | "unverified" | "verified" | "review";
}

/** UI badge describing how trustworthy this record is. */
export function getDataBadge(p: Place): DataBadge | null {
  const v = verificationOf(p);
  if (isDemoPlace(p)) return { label: "Демо-дані", tone: "demo" };
  if (v === "verified") return { label: verificationLabel(p), tone: "verified" };
  if (v === "source_checked") return { label: "Джерело перевірено", tone: "review" };
  if (v === "needs_review") return { label: "На перевірці", tone: "review" };
  if (v === "unverified") return { label: "Не перевірено", tone: "unverified" };
  return null;
}

/**
 * Honest label for a verified place. Current places are verified against public
 * sources. Only a dated, attributed confirmation can claim a phone call.
 * Free-form notes can explicitly say "not phone-confirmed".
 */
export function hasAttributedConfirmation(date?: string | null, by?: string | null): boolean {
  if (typeof by !== "string" || !by.trim() || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(date)) return false;
  const day = date.slice(0, 10);
  const calendar = Date.parse(day + "T00:00:00Z");
  const time = Date.parse(date);
  return Number.isFinite(calendar) && new Date(calendar).toISOString().slice(0, 10) === day && Number.isFinite(time) && time <= Date.now();
}

export function verificationLabel(p: Place): string {
  if (hasAttributedConfirmation(p.phoneConfirmedAt, p.phoneConfirmedBy)) return "Підтверджено дзвінком";
  return "Перевірено за публічними джерелами";
}

/** Inline warning text for a place, or null when the data is verified. */
export function getDataWarning(p: Place): string | null {
  if (p.dataWarning) return p.dataWarning;
  if (isDemoPlace(p))
    return "Демонстраційні дані — це не реальний заклад. Телефонуйте, щоб підтвердити.";
  if (!isVerifiedPlace(p))
    return "Дані не перевірені — телефонуйте, щоб підтвердити перед візитом.";
  return null;
}
