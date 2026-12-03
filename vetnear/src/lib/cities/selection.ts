"use client";
// The city a reader chose (1.60). Kept on this device only; nothing is sent.
// GPS is asked for only when the reader presses "Визначити моє місто".
import { useCallback, useEffect, useState } from "react";
import type { Place } from "@/lib/types";
import { cityById, KYIV_ID, type City } from "./index";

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
  | { state: "idle" | "loading"; places: Place[] }
  | { state: "ready"; places: Place[]; fetchedAt: string; attribution: string }
  | { state: "error"; places: Place[] };

/** Open-map records of a city outside Kyiv (Kyiv ships its checked set with the page). */
export function useCityPlaces(cityId: string | null): CityFeed {
  const [feed, setFeed] = useState<CityFeed>({ state: "idle", places: [] });
  useEffect(() => {
    if (!cityId || cityId === KYIV_ID) { setFeed({ state: "idle", places: [] }); return; }
    const controller = new AbortController();
    setFeed({ state: "loading", places: [] });
    fetch(`/api/places/city/${encodeURIComponent(cityId)}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((body: { places: Place[]; fetchedAt: string; attribution: string }) =>
        setFeed({ state: "ready", places: body.places, fetchedAt: body.fetchedAt, attribution: body.attribution }))
      .catch((error: unknown) => { if (!controller.signal.aborted) setFeed({ state: "error", places: [] }); void error; });
    return () => controller.abort();
  }, [cityId]);
  return feed;
}
