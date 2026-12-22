// Visitor signals about a place "right now" (1.67). Pure, server-safe.
//
// A signal is a visitor's word about this evening, not a check. Rules:
//  • nobody else sees it before a moderator approves it;
//  • it fades after SIGNAL_TTL_HOURS — "now" does not last;
//  • it never changes a record's status, its order in the list or the
//    «Спершу телефонуйте сюди» group. An approved «працює» is not proof of
//    intake (AGENTS.md), and «не беруть» is not the clinic's refusal (charter).

export const SIGNAL_KINDS = ["closed_now", "not_admitting", "long_queue", "working"] as const;
export type SignalKind = (typeof SIGNAL_KINDS)[number];
export type SignalStatus = "pending" | "approved" | "rejected";

/** How long a signal about "now" stays on screen. */
export const SIGNAL_TTL_HOURS = 12;

export const SIGNAL_LABELS: Record<SignalKind, string> = {
  closed_now: "Зараз не працює",
  not_admitting: "Не беруть пацієнтів",
  long_queue: "Велика черга",
  working: "Підтверджую, що працює",
};

/** How the signal reads to others: a report, in the third person. */
export const SIGNAL_REPORTED: Record<SignalKind, string> = {
  closed_now: "зачинено",
  not_admitting: "не беруть пацієнтів",
  long_queue: "велика черга",
  working: "працює",
};

export interface PlaceSignal {
  id: string;
  placeId: string;
  kind: SignalKind;
  createdAt: string;
  status: SignalStatus;
}

export function isSignalKind(value: unknown): value is SignalKind {
  return typeof value === "string" && (SIGNAL_KINDS as readonly string[]).includes(value);
}

/** Inside the TTL and not from the future (a skewed clock is not "now"). */
export function isCurrentSignal(signal: Pick<PlaceSignal, "createdAt">, now = new Date()): boolean {
  const at = Date.parse(signal.createdAt);
  if (!Number.isFinite(at)) return false;
  const age = now.getTime() - at;
  return age >= -5 * 60_000 && age < SIGNAL_TTL_HOURS * 3_600_000;
}

export interface SignalGroup {
  kind: SignalKind;
  count: number;
  /** ISO time of the newest signal of this kind. */
  latest: string;
}

/** Approved, current signals for one place, one row per kind, newest first. */
export function groupSignals(signals: PlaceSignal[], placeId: string, now = new Date()): SignalGroup[] {
  const groups = new Map<SignalKind, SignalGroup>();
  for (const signal of signals) {
    if (signal.placeId !== placeId || signal.status !== "approved" || !isSignalKind(signal.kind) || !isCurrentSignal(signal, now)) continue;
    const group = groups.get(signal.kind);
    if (!group) groups.set(signal.kind, { kind: signal.kind, count: 1, latest: signal.createdAt });
    else {
      group.count += 1;
      if (signal.createdAt > group.latest) group.latest = signal.createdAt;
    }
  }
  return [...groups.values()].sort((a, b) => b.latest.localeCompare(a.latest));
}

const kyivTime = new Intl.DateTimeFormat("uk-UA", { timeZone: "Europe/Kyiv", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export function formatSignalTime(iso: string): string {
  const at = Date.parse(iso);
  return Number.isFinite(at) ? kyivTime.format(at) : "";
}

/** «Відвідувачі: велика черга (2), остання о 21:40». */
export function signalSummary(group: SignalGroup): string {
  const count = group.count > 1 ? ` (${group.count})` : "";
  return `${SIGNAL_REPORTED[group.kind]}${count}, о ${formatSignalTime(group.latest)}`;
}

/** Said under every visible signal. */
export const SIGNAL_DISCLAIMER = "Слова відвідувачів після модерації, а не перевірка. Статус картки вони не змінюють — уточніть дзвінком.";
