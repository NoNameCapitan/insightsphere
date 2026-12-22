"use client";
// Visitor signals on this device (1.67). The device keeps the reader's own
// signals so they can see what they sent; with a server, the signal also goes
// to moderation. Without one, the interface says plainly that it stayed here.
import { useCallback, useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import { fetchPublicSignals, syncSignalToServer } from "@/lib/api/backendClient";
import { makeId, nowIso, readJSON, writeJSON } from "@/lib/storage";
import { isCurrentSignal, isSignalKind, type PlaceSignal, type SignalKind } from "./model";

const KEY = "vetnear:signals";
const EVENT = "vetnear:signals-changed";

/** The reader's own signal: where it went is part of the record. */
export interface OwnSignal {
  id: string;
  placeId: string;
  kind: SignalKind;
  createdAt: string;
  /** "pending": sent to moderation. "device": kept only on this device. */
  delivery: "pending" | "device" | "sending";
}

function readOwn(): OwnSignal[] {
  const list = readJSON<unknown>(KEY, []);
  return Array.isArray(list)
    ? list.filter((row): row is OwnSignal => Boolean(row) && typeof row === "object"
      && typeof (row as OwnSignal).placeId === "string" && isSignalKind((row as OwnSignal).kind)
      && typeof (row as OwnSignal).createdAt === "string")
    : [];
}

function writeOwn(list: OwnSignal[]) {
  // Old signals are of no use to anyone: keep a day's worth, at most 40.
  const fresh = list.filter((row) => isCurrentSignal(row)).slice(0, 40);
  writeJSON(KEY, fresh);
  window.dispatchEvent(new Event(EVENT));
}

export async function sendSignal(placeId: string, kind: SignalKind): Promise<OwnSignal> {
  const signal: OwnSignal = { id: makeId("sig"), placeId, kind, createdAt: nowIso(), delivery: "sending" };
  writeOwn([signal, ...readOwn()]);
  track("place_signal_sent", { placeId, kind });
  const delivery = await syncSignalToServer(placeId, kind);
  const done = { ...signal, delivery };
  writeOwn(readOwn().map((row) => (row.id === signal.id ? done : row)));
  return done;
}

/** The reader's own current signals for one place, newest first. */
export function useOwnSignals(placeId: string): OwnSignal[] {
  const [list, setList] = useState<OwnSignal[]>([]);
  const load = useCallback(() => setList(readOwn().filter((row) => row.placeId === placeId && isCurrentSignal(row))), [placeId]);
  useEffect(() => {
    load();
    window.addEventListener(EVENT, load);
    window.addEventListener("storage", load);
    return () => { window.removeEventListener(EVENT, load); window.removeEventListener("storage", load); };
  }, [load]);
  return list;
}

/** Approved signals from other visitors; empty while there is no server. */
export function usePublicSignals(placeId: string): PlaceSignal[] {
  const [signals, setSignals] = useState<PlaceSignal[]>([]);
  useEffect(() => {
    let live = true;
    void fetchPublicSignals(placeId).then((rows) => { if (live) setSignals(rows); });
    return () => { live = false; };
  }, [placeId]);
  return signals;
}
