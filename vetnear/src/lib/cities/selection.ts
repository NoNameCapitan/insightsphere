"use client";
// The city a reader chose (1.60). The choice itself stays on this device.
// GPS is asked for only when the reader presses "Визначити моє місто".
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Place } from "@/lib/types";
import { cityById, type City } from "./index";
import { openSnapshotUrl } from "./openSnapshot";
import { normalizeOsm, type OsmElement } from "./osm";
import { normalizeOverture, type OvertureRecord } from "./overture";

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
  | { state: "ready"; places: Place[]; osmAt: string; overtureRelease: string };

/** One city's file of the open-data snapshot (scripts/build-open-snapshot.mts). */
export interface OpenCityFile {
  v: 1;
  city: string;
  osm: { at: string; attribution: string; license: string; elements: OsmElement[] };
  overture: { release: string; attribution: string; license: string; records: OvertureRecord[] };
}

/** Public records from a snapshot file, built by the same rules as every other open-data record. */
export function placesFromSnapshot(file: OpenCityFile, city: City): Place[] {
  if (file?.v !== 1 || file.city !== city.id || !Array.isArray(file.osm?.elements) || !Array.isArray(file.overture?.records)) {
    throw new Error(`open data: not the file of ${city.id}`);
  }
  const overtureAt = `${file.overture.release.slice(0, 10)}T00:00:00.000Z`;
  return [...normalizeOsm(file.osm.elements, city, file.osm.at), ...normalizeOverture(file.overture.records, city, overtureAt)]
    .sort((a, b) => a.name.localeCompare(b.name, "uk"));
}

/**
 * Open-data records of one city (1.61). They ship with the site as one file
 * per city, so the browser asks only our own server: nobody else learns which
 * city the reader looks at, and an Overpass outage no longer empties the list.
 * The file's name changes with its content; the service worker may keep it
 * for offline use without ever serving an old snapshot as new.
 */
export async function loadCityPlaces(city: City, signal?: AbortSignal): Promise<Extract<CityFeed, { state: "ready" }>> {
  const response = await fetch(openSnapshotUrl(city.id), { signal });
  if (!response.ok) throw new Error(`open data: ${response.status}`);
  const file = (await response.json()) as OpenCityFile;
  return { state: "ready", places: placesFromSnapshot(file, city), osmAt: file.osm.at, overtureRelease: file.overture.release };
}

/** Open-data records of a city; for Kyiv, the ones beside its checked set. */
export function useCityPlaces(cityId: string | null): CityFeed {
  const [feed, setFeed] = useState<CityFeed>({ state: "idle", places: [] });
  useEffect(() => {
    const city = cityById(cityId);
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

// 1.61: the place map shows every city whose circle reaches into the view, so
// it asks for several files at once. Each is fetched once per page; a failed
// one is asked again the next time it comes into view.
const onceByCity = new Map<string, Promise<Place[]>>();

export function cityPlacesOnce(city: City): Promise<Place[]> {
  let pending = onceByCity.get(city.id);
  if (!pending) {
    pending = loadCityPlaces(city).then((feed) => feed.places);
    pending.catch(() => onceByCity.delete(city.id));
    onceByCity.set(city.id, pending);
  }
  return pending;
}

/**
 * Open-data records of the given cities, as they arrive; `failed` names the cities whose file did not load.
 * A record near two towns is in both files: `places` lists each city's records in turn (the map keeps the
 * first copy), `byCity` keeps every file whole, so a city's count is the same here as on its pin.
 */
export function useOpenPlaces(cityIds: readonly string[]): { places: Place[]; byCity: Readonly<Record<string, Place[]>>; loading: boolean; failed: string[] } {
  const key = [...new Set(cityIds)].sort().join(",");
  const [byCity, setByCity] = useState<Record<string, Place[]>>({});
  const [failed, setFailed] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    for (const id of key ? key.split(",") : []) {
      const city = cityById(id);
      if (!city) continue;
      cityPlacesOnce(city).then(
        (places) => {
          if (!live) return;
          setByCity((all) => (all[id] === places ? all : { ...all, [id]: places }));
          setFailed((list) => (list.includes(id) ? list.filter((f) => f !== id) : list));
        },
        () => { if (live) setFailed((list) => (list.includes(id) ? list : [...list, id])); },
      );
    }
    return () => { live = false; };
  }, [key]);
  return useMemo(() => {
    const ids = key ? key.split(",") : [];
    return {
      places: ids.flatMap((id) => byCity[id] ?? []),
      byCity,
      loading: ids.some((id) => !byCity[id] && !failed.includes(id)),
      failed: failed.filter((id) => ids.includes(id)),
    };
  }, [key, byCity, failed]);
}
