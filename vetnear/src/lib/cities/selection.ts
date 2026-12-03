"use client";
// The city a reader chose (1.60). The choice itself stays on this device.
// GPS is asked for only when the reader presses "Визначити моє місто".
import { useCallback, useEffect, useState } from "react";
import type { Place } from "@/lib/types";
import { cityById, KYIV_ID, type City } from "./index";
import { normalizeOsm, OSM_ATTRIBUTION, overpassQuery } from "./osm";
import { fromOverpass } from "./overpass";

const KEY = "poruch-city";
const EVENT = "poruch:city";

export function readSelectedCity(): City | undefined {
  try { return cityById(window.localStorage.getItem(KEY)); } catch { return undefined; }
}

export function saveSelectedCity(id: string) {
  if (!cityById(id)) return;
  try { window.localStorage.setItem(KEY, id); } catch { /* storage off: the choice lives in this tab's URL */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: id }));
}

/** The remembered city, updated live when another part of the page changes it. Null until mounted. */
export function useSelectedCity(): [City | null, (id: string) => void] {
  const [city, setCity] = useState<City | null>(null);
  useEffect(() => {
    setCity(readSelectedCity() ?? null);
    const onChange = (e: Event) => setCity(cityById((e as CustomEvent<string>).detail) ?? null);
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);
  const choose = useCallback((id: string) => saveSelectedCity(id), []);
  return [city, choose];
}

export type CityFeed =
  | { state: "idle" | "loading" | "error"; places: Place[] }
  | { state: "ready"; places: Place[]; fetchedAt: string; attribution: string; via: "browser" | "server" };

/** How long the reader's browser waits for the open map before our server is asked instead. */
const BROWSER_DEADLINE_MS = 12_000;

/**
 * Open-map records of one city (1.60.2, owner's decision of 3 December 2026).
 *
 * The reader's browser asks Overpass itself, as it already loads the map's
 * tiles: the public Overpass servers refuse our hosting's cloud addresses.
 * Overpass sees the reader's IP address and the city on screen (said under
 * the list and on the privacy page). Our server, which adds nothing about the
 * reader, is the fallback.
 */
export async function loadCityPlaces(city: City, signal: AbortSignal): Promise<Extract<CityFeed, { state: "ready" }>> {
  const fetchedAt = new Date().toISOString();
  try {
    const elements = await fromOverpass(overpassQuery(city), { fromBrowser: true, signal, deadlineMs: BROWSER_DEADLINE_MS });
    return { state: "ready", places: normalizeOsm(elements, city, fetchedAt), fetchedAt, attribution: OSM_ATTRIBUTION, via: "browser" };
  } catch (error) {
    if (signal.aborted) throw error;
  }
  const response = await fetch(`/api/places/city/${encodeURIComponent(city.id)}`, { signal });
  if (!response.ok) throw new Error(`server: ${response.status}`);
  const body = (await response.json()) as { places: Place[]; fetchedAt: string; attribution: string };
  return { state: "ready", places: body.places, fetchedAt: body.fetchedAt, attribution: body.attribution, via: "server" };
}

/** Open-map records of a city outside Kyiv (Kyiv ships its checked set with the page). */
export function useCityPlaces(cityId: string | null): CityFeed {
  const [feed, setFeed] = useState<CityFeed>({ state: "idle", places: [] });
  useEffect(() => {
    const city = cityId && cityId !== KYIV_ID ? cityById(cityId) : undefined;
    if (!city) { setFeed({ state: "idle", places: [] }); return; }
    const controller = new AbortController();
    setFeed({ state: "loading", places: [] });
    loadCityPlaces(city, controller.signal).then(
      (ready) => { if (!controller.signal.aborted) setFeed(ready); },
      () => { if (!controller.signal.aborted) setFeed({ state: "error", places: [] }); },
    );
    return () => controller.abort();
  }, [cityId]);
  return feed;
}
