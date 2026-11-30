"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

const STORAGE_KEY = "vetnear:coords";

/**
 * Browser geolocation with graceful fallback:
 *  - request()        -> ask for permission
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
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Coordinates;
        if (
          Number.isFinite(parsed?.latitude) && Math.abs(parsed.latitude) <= 90 &&
          Number.isFinite(parsed?.longitude) && Math.abs(parsed.longitude) <= 180
        ) {
          setState((s) => ({ ...s, coords: parsed }));
        }
      }
    } catch {
      /* ignore corrupt storage */
    }
    return () => { requestVersion.current += 1; };
  }, []);

  const persist = useCallback((coords: Coordinates) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(coords));
    } catch {
      /* storage may be unavailable */
    }
  }, []);

  const request = useCallback(() => {
    const current = ++requestVersion.current;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setState((s) => ({ ...s, status: "unavailable" }));
      return;
    }
    setState((s) => ({ ...s, status: "prompting", error: null }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (current !== requestVersion.current) return;
        const coords: Coordinates = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        persist(coords);
        setState({ status: "granted", coords, error: null });
      },
      (err) => {
        if (current !== requestVersion.current) return;
        setState({
          status: err.code === err.PERMISSION_DENIED ? "denied" : "unavailable",
          coords: null,
          error: err.message,
        });
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }, [persist]);

  const setManual = useCallback(
    (coords: Coordinates) => {
      requestVersion.current += 1;
      persist(coords);
      setState({ status: "manual", coords, error: null });
    },
    [persist],
  );

  return { ...state, request, setManual };
}
