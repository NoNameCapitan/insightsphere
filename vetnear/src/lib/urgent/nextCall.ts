// Who the thumb-zone call bar offers (1.67). Pure, so it is tested without a DOM.
//
// It follows the list exactly as shown (first the priority group, then the
// rest) and the same rule as the follow-up card: after «Не відповіли» or
// «Зараз не приймуть», the next clinic not yet dialled tonight. A note the
// reader made never counts as verification and never re-ranks the list.
import type { CallEntry, CallOutcome } from "@/lib/calls/log";
import { followUpCall } from "@/lib/calls/nextClinic";
import type { KyivAlertStatus } from "@/lib/safety/types";
import type { UrgentEntry } from "./priority";

export interface NextCall {
  entry: UrgentEntry;
  /** Set when the bar moved on after the reader's own note. */
  after: Extract<CallOutcome, "no_answer" | "declined"> | null;
  fromPriority: boolean;
}

export function nextCall(
  log: CallEntry[],
  groups: { priority: UrgentEntry[]; others: UrgentEntry[] },
  alert: KyivAlertStatus | null,
  now = new Date(),
): NextCall | null {
  const ordered = [...groups.priority, ...groups.others];
  if (!ordered.length) return null;
  const inPriority = (id: string) => groups.priority.some((entry) => entry.place.id === id);
  const follow = followUpCall(log, ordered.map((entry) => entry.place), alert, now);
  if (follow) {
    const next = follow.next && ordered.find((entry) => entry.place.id === follow.next!.id);
    if (!next) return null;
    const after = follow.last.outcome === "declined" ? "declined" : "no_answer";
    return { entry: next, after, fromPriority: inPriority(next.place.id) };
  }
  return { entry: ordered[0], after: null, fromPriority: inPriority(ordered[0].place.id) };
}

/** The kicker above the clinic's name in the bar. */
export function nextCallLabel(call: NextCall, hasDistance: boolean): string {
  if (call.after === "no_answer") return "Не відповіли — наступна";
  if (call.after === "declined") return "Не приймуть — наступна";
  if (call.fromPriority) return "Спершу сюди";
  return hasDistance ? "Найближча з телефоном" : "Перша в списку";
}
