// A night of calls, remembered on this device only.
// When a pet needs help at night, people dial one clinic after another and
// lose track of who did not answer. This log keeps that chain: which place,
// when, and what the person themselves noted. It never leaves the browser,
// is never sent to VetNear or a clinic, and is never evidence about a place
// (PRODUCT_CHARTER_UK: an unanswered call is not a refusal, an "accepted"
// note is not proof of night intake).

export type CallOutcome = "accepted" | "no_answer" | "declined" | "referred";

export interface CallEntry {
  id: string;
  placeId: string;
  name: string;
  phone: string;
  at: string; // ISO time of the tap
  outcome?: CallOutcome;
}

export const CALL_LOG_KEY = "vetnear:call-log";
export const CALL_LOG_EVENT = "vetnear:call-log-changed";
/** A night: older entries are not shown and are dropped on the next write. */
export const CALL_WINDOW_MS = 12 * 60 * 60 * 1000;
const MAX_ENTRIES = 40;

export const OUTCOME_LABEL: Record<CallOutcome, string> = {
  accepted: "кажуть, приймуть",
  no_answer: "не відповіли",
  declined: "зараз не приймуть",
  referred: "порадили інше місце",
};

const OUTCOMES = new Set<CallOutcome>(["accepted", "no_answer", "declined", "referred"]);

/** Rebuilds the log from untrusted storage, keeping only well-formed recent entries. */
export function parseLog(raw: unknown, now: number = Date.now()): CallEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: CallEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const e = item as Record<string, unknown>;
    if (typeof e.id !== "string" || typeof e.placeId !== "string" || typeof e.at !== "string") continue;
    const at = Date.parse(e.at);
    if (!Number.isFinite(at) || now - at > CALL_WINDOW_MS || at - now > 60_000) continue;
    out.push({
      id: e.id.slice(0, 40),
      placeId: e.placeId.slice(0, 120),
      name: typeof e.name === "string" ? e.name.slice(0, 120) : "",
      phone: typeof e.phone === "string" ? e.phone.slice(0, 32) : "",
      at: new Date(at).toISOString(),
      outcome: OUTCOMES.has(e.outcome as CallOutcome) ? (e.outcome as CallOutcome) : undefined,
    });
  }
  return out.sort((a, b) => a.at.localeCompare(b.at)).slice(-MAX_ENTRIES);
}

export function addCall(log: CallEntry[], call: Omit<CallEntry, "id" | "at" | "outcome">, now: number = Date.now()): { log: CallEntry[]; entry: CallEntry } {
  const entry: CallEntry = { ...call, id: `c${now.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, at: new Date(now).toISOString() };
  return { log: parseLog([...log, entry], now), entry };
}

export function setOutcome(log: CallEntry[], id: string, outcome: CallOutcome | undefined): CallEntry[] {
  return log.map((entry) => (entry.id === id ? { ...entry, outcome } : entry));
}

/** The latest call to a place in this window, if any. */
export function lastCallTo(log: CallEntry[], placeId: string): CallEntry | undefined {
  for (let i = log.length - 1; i >= 0; i -= 1) if (log[i].placeId === placeId) return log[i];
  return undefined;
}

/** A place still worth dialling: never called, or called with no note yet. */
export function stillToTry(log: CallEntry[], placeId: string): boolean {
  const last = lastCallTo(log, placeId);
  return !last || !last.outcome;
}

/**
 * The next place to ring, in the order the list already has (we never re-rank
 * the results): the first one not yet tried tonight.
 */
export function nextToTry<T extends { id: string; phone?: string | null }>(log: CallEntry[], places: T[]): T | undefined {
  if (!log.some((entry) => entry.outcome && entry.outcome !== "accepted")) return undefined;
  const digits = (value:string) => value.replace(/\D/g,"").replace(/^380(?=\d{9}$)/,"0");
  const tried = new Set(log.map(entry => digits(entry.phone)).filter(Boolean));
  return places.find(p => p.phone && !lastCallTo(log, p.id) && !tried.has(digits(p.phone)));
}

// ── Browser storage (wrapped: private windows and full storage must not break a call) ──

let volatileLog: CallEntry[] | undefined;
export function readLog(now: number = Date.now()): CallEntry[] {
  if (volatileLog) return parseLog(volatileLog, now);
  try {
    return parseLog(JSON.parse(window.localStorage.getItem(CALL_LOG_KEY) ?? "[]"), now);
  } catch {
    return [];
  }
}

export function writeLog(log: CallEntry[]): void {
  try {
    if (log.length) window.localStorage.setItem(CALL_LOG_KEY, JSON.stringify(log));
    else window.localStorage.removeItem(CALL_LOG_KEY);
    volatileLog = undefined;
  } catch {
    volatileLog = log;
  }
  window.dispatchEvent(new Event(CALL_LOG_EVENT));
}

export function clearLog(): void {
  writeLog([]);
}

export function formatCallTime(iso: string): string {
  return new Intl.DateTimeFormat("uk-UA", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Kyiv" }).format(new Date(iso));
}
