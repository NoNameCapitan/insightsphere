"use client";

import { useEffect, useState } from "react";
import { isTravelMode, type TravelMode } from "@/lib/maps";

export const TRAVEL_MODE_KEY = "vetnear:travel-mode";
const CHANGE_EVENT = "vetnear:travel-mode-changed";

/** The owner's usual way to travel; driving until they choose otherwise. */
export function readTravelMode(): TravelMode {
  if (typeof window === "undefined") return "driving";
  try {
    const value = localStorage.getItem(TRAVEL_MODE_KEY);
    return isTravelMode(value) ? value : "driving";
  } catch {
    return "driving";
  }
}

export function writeTravelMode(mode: TravelMode): void {
  if (!isTravelMode(mode)) return;
  try { localStorage.setItem(TRAVEL_MODE_KEY, mode); } catch { /* the choice still applies to this page */ }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: mode }));
}

/** Shared across every route button on the page; survives reloads when storage works. */
export function useTravelMode(): [TravelMode, (mode: TravelMode) => void] {
  const [mode, setMode] = useState<TravelMode>("driving");
  useEffect(() => {
    setMode(readTravelMode());
    const onChange = (event: Event) => {
      const next = (event as CustomEvent<unknown>).detail;
      setMode(isTravelMode(next) ? next : readTravelMode());
    };
    const onStorage = (event: StorageEvent) => { if (event.key === TRAVEL_MODE_KEY) setMode(readTravelMode()); };
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener(CHANGE_EVENT, onChange); window.removeEventListener("storage", onStorage); };
  }, []);
  return [mode, writeTravelMode];
}
