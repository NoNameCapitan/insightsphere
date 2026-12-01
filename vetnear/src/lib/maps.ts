import type { Coordinates } from "./types";

/** How the owner gets to the place. Google Maps opens straight in that mode. */
export type TravelMode = "driving" | "transit" | "walking";

export const TRAVEL_MODES: { value: TravelMode; label: string }[] = [
  { value: "driving", label: "Авто" },
  { value: "transit", label: "Транспорт" },
  { value: "walking", label: "Пішки" },
];

export function isTravelMode(value: unknown): value is TravelMode {
  return value === "driving" || value === "transit" || value === "walking";
}

export interface RouteDestination {
  latitude: number;
  longitude: number;
  name?: string;
  address?: string;
  routeByAddress?: boolean;
}

/**
 * Build a Google Maps directions URL. Server-safe (no "use client"), so it can
 * be called from both server components and client components.
 *
 * Fail closed on the destination: exact coordinates are used whenever we have
 * them, because a text search can land on another branch of a chain. Only when
 * the coordinates are known to be approximate (`routeByAddress`) do we hand
 * Google the official postal address — with the place name, so the right
 * building is picked.
 */
export function googleMapsRoute(
  dest: RouteDestination,
  origin?: Coordinates | null,
  mode: TravelMode = "driving",
): string {
  // encodeURIComponent (not URLSearchParams) keeps spaces as %20, which every
  // Maps client and share target reads the same way.
  const byAddress = dest.routeByAddress && dest.address?.trim();
  const destination = byAddress
    ? [dest.name?.trim(), dest.address!.trim(), "Київ"].filter(Boolean).join(", ")
    : `${dest.latitude},${dest.longitude}`;
  const parts = [
    "api=1",
    origin ? `origin=${origin.latitude},${origin.longitude}` : "",
    `destination=${encodeURIComponent(destination)}`,
    `travelmode=${isTravelMode(mode) ? mode : "driving"}`,
  ].filter(Boolean);
  return `https://www.google.com/maps/dir/?${parts.join("&")}`;
}
