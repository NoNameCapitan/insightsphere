import { describe, expect, it } from "vitest";
import { addCall, setOutcome, type CallEntry } from "@/lib/calls/log";
import { nextCall, nextCallLabel } from "@/lib/urgent/nextCall";
import { urgentGroups, type UrgentGroups } from "@/lib/urgent/priority";
import type { PlaceWithDistance } from "@/lib/types";
import { makePlace } from "./fixtures";

const NIGHT = new Date("2026-12-23T02:10:00+02:00");

/** Checked clinics with a number; the first states round-the-clock hours. */
function clinics(): PlaceWithDistance[] {
  const base = { category: "veterinary_clinic" as const, sourceLabel: "Сайт клініки", lastVerifiedAt: "2026-12-18" };
  return [
    { ...makePlace({ ...base, id: "allday", name: "Цілодобова", phone: "+380441110001", isOpen24_7: true }), distanceMeters: 4000 },
    { ...makePlace({ ...base, id: "near", name: "Ближня", phone: "+380441110002", workingHours: [] }), distanceMeters: 900 },
    { ...makePlace({ ...base, id: "far", name: "Дальня", phone: "+380441110003", workingHours: [] }), distanceMeters: 7000 },
  ];
}

function called(placeId: string, phone: string, outcome?: "no_answer" | "declined" | "accepted"): CallEntry[] {
  const { log, entry } = addCall([], { placeId, name: placeId, phone }, NIGHT.getTime() - 60_000);
  return outcome ? setOutcome(log, entry.id, outcome) : log;
}

describe("the call bar follows the list as shown", () => {
  const groups = urgentGroups(clinics(), { now: NIGHT });

  it("offers the first clinic of the priority group before anything else", () => {
    expect(groups.priority.map((e) => e.place.id)).toEqual(["allday"]);
    const call = nextCall([], groups, null, NIGHT)!;
    expect(call.entry.place.id).toBe("allday");
    expect(call.after).toBeNull();
    expect(nextCallLabel(call, true)).toBe("Спершу сюди");
  });

  it("without a priority group names the nearest with a phone — or just the first in the list", () => {
    const rest: UrgentGroups = { ...groups, priority: [] };
    const call = nextCall([], rest, null, NIGHT)!;
    expect(call.entry.place.id).toBe("near");
    expect(nextCallLabel(call, true)).toBe("Найближча з телефоном");
    expect(nextCallLabel(call, false)).toBe("Перша в списку");
  });

  it("moves on after «Не відповіли» to the next clinic not dialled tonight", () => {
    const call = nextCall(called("allday", "+380441110001", "no_answer"), groups, null, NIGHT)!;
    expect(call.entry.place.id).toBe("near");
    expect(call.after).toBe("no_answer");
    expect(nextCallLabel(call, true)).toBe("Не відповіли — наступна");
  });

  it("says so after «Зараз не приймуть»", () => {
    const call = nextCall(called("allday", "+380441110001", "declined"), groups, null, NIGHT)!;
    expect(nextCallLabel(call, true)).toBe("Не приймуть — наступна");
  });

  it("stays on a clinic that said yes, or a tap with no note yet", () => {
    expect(nextCall(called("allday", "+380441110001", "accepted"), groups, null, NIGHT)!.entry.place.id).toBe("allday");
    expect(nextCall(called("allday", "+380441110001"), groups, null, NIGHT)!.entry.place.id).toBe("allday");
  });

  it("offers nothing once every number has been tried", () => {
    let log = called("allday", "+380441110001", "no_answer");
    for (const [id, phone] of [["near", "+380441110002"], ["far", "+380441110003"]]) {
      const added = addCall(log, { placeId: id, name: id, phone }, NIGHT.getTime() - 30_000);
      log = setOutcome(added.log, added.entry.id, "no_answer");
    }
    expect(nextCall(log, groups, null, NIGHT)).toBeNull();
  });

  it("offers nothing for an empty list", () => {
    expect(nextCall([], { priority: [], others: [] }, null, NIGHT)).toBeNull();
  });
});
