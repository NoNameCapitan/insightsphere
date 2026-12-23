"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { askPosition, locationAllowed, readReaderPoint, saveReaderPoint } from "@/lib/geo/readerPoint";
import type { Coordinates } from "@/lib/types";

export type GeoStatus =
  | "idle"
  | "prompting"
  | "granted"
  | "denied"
  | "unavailable"
  | "manual";

export interface GeoState {
  status: GeoStatus;
  coords: Coordinates | null;
  error: string | null;
}

/**
 * Browser geolocation with graceful fallback:
 *  - request()        -> ask for permission
 *  - resume()         -> the same, but only when the reader has already said yes
 *                        to this site: no prompt, and a failure stays silent (1.68)
 *  - setManual(c)     -> use a manually chosen point (denied/unsupported)
 *  - persists the last known point to localStorage
 */
export function useGeolocation() {
  const [state, setState] = useState<GeoState>({
    status: "idle",
    coords: null,
    error: null,
  });

  // A manual selection or newer request takes precedence over a late GPS callback.
  const requestVersion = useRef(0);

  // Restore last known location on mount.
  useEffect(() => {
    const saved = readReaderPoint();
    if (saved) setState((s) => ({ ...s, coords: saved }));
    return () => { requestVersion.current += 1; };
  }, []);

  const request = useCallback(() => {
    const current = ++requestVersion.current;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setState((s) => ({ ...s, status: "unavailable" }));
      return;
    }
    setState((s) => ({ ...s, status: "prompting", error: null }));
    askPosition(
      (coords) => {
        if (current !== requestVersion.current) return;
        saveReaderPoint(coords);
        setState({ status: "granted", coords, error: null });
      },
      (why) => {
        if (current !== requestVersion.current) return;
        setState({ status: why === "denied" ? "denied" : "unavailable", coords: null, error: why });
      },
      { enableHighAccuracy: true, maximumAge: 60_000 },
    );
  }, []);

  const resume = useCallback((stillWanted: () => boolean = () => true) => {
    const current = requestVersion.current;
    void locationAllowed().then((allowed) => {
      if (!allowed || current !== requestVersion.current) return;
      navigator.geolocation.getCurrentPosition((pos) => {
        // The reader chose a place, asked again or started reading meanwhile: leave the page as it is.
        if (current !== requestVersion.current || !stillWanted()) return;
        const coords: Coordinates = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        saveReaderPoint(coords);
        setState({ status: "granted", coords, error: null });
      }, () => {}, { enableHighAccuracy: false, timeout: 8_000, maximumAge: 300_000 });
    });
  }, []);

  const setManual = useCallback(
    (coords: Coordinates) => {
      requestVersion.current += 1;
      saveReaderPoint(coords);
      setState({ status: "manual", coords, error: null });
    },
    [],
  );

  return { ...state, request, resume, setManual };
}
