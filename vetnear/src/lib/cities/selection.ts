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
  | { state: "idle"; places: Place[] }
  | { state: "loading"; places: Place[]; direct?: true }
  | { state: "ready"; places: Place[]; fetchedAt: string; attribution: string; direct?: true }
  | {
      state: "error";
      places: Place[];
      /** The reader's own request failed too. */
      direct?: true;
      /** Ask the open map from this browser instead. Call only after the reader pressed the button for it. */
      loadDirect?: () => void;
    };

/**
 * Open-map records of a city outside Kyiv (Kyiv ships its checked set with the page).
 *
 * Our server asks first. If it gets no answer, the feed offers `loadDirect`:
 * only after the reader agrees does this browser ask Overpass itself, which
 * shows that server the reader's IP address and the city on screen (privacy
 * page, «Сторонні сервіси»). The agreement is for this city and this visit.
 */
export function useCityPlaces(cityId: string | null): CityFeed {
  const [feed, setFeed] = useState<CityFeed>({ state: "idle", places: [] });
  const [direct, setDirect] = useState<string | null>(null);
  useEffect(() => {
    const city = cityId && cityId !== KYIV_ID ? cityById(cityId) : undefined;
    if (!city) { setFeed({ state: "idle", places: [] }); return; }
    const controller = new AbortController();
    if (direct === city.id) {
      setFeed({ state: "loading", places: [], direct: true });
      const fetchedAt = new Date().toISOString();
      fromOverpass(overpassQuery(city), { fromBrowser: true, signal: controller.signal })
        .then((elements) => setFeed({ state: "ready", places: normalizeOsm(elements, city, fetchedAt), fetchedAt, attribution: OSM_ATTRIBUTION, direct: true }))
        .catch(() => { if (!controller.signal.aborted) setFeed({ state: "error", places: [], direct: true }); });
      return () => controller.abort();
    }
    setFeed({ state: "loading", places: [] });
    fetch(`/api/places/city/${encodeURIComponent(city.id)}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((body: { places: Place[]; fetchedAt: string; attribution: string }) =>
        setFeed({ state: "ready", places: body.places, fetchedAt: body.fetchedAt, attribution: body.attribution }))
      .catch(() => {
        if (!controller.signal.aborted) setFeed({ state: "error", places: [], loadDirect: () => setDirect(city.id) });
      });
    return () => controller.abort();
  }, [cityId, direct]);
  return feed;
}
