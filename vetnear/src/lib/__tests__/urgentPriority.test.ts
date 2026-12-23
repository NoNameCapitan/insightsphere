import { describe, expect, it } from "vitest";
import { PLACES } from "@/lib/data/places";
import { withDistances } from "@/lib/distance";
import { formatTravel, travelMinutes } from "@/lib/route/eta";
import {
  BASIS_LABEL,
  hasRoundTheClockEvidence,
  isMunicipalClinic,
  urgentGroups,
  urgentScore,
  urgentStanding,
} from "@/lib/urgent/priority";
import { KYIV_CENTER, makePlace } from "./fixtures";

// Winter in Kyiv is UTC+2.
const NOON = new Date("2026-12-22T12:00:00+02:00");
const EVENING = new Date("2026-12-22T21:30:00+02:00");
const NIGHT = new Date("2026-12-23T02:10:00+02:00");

const aVet = PLACES.find((p) => p.name === "А-Вет (Оболонь)")!;
const municipal = PLACES.filter((p) => p.alertPolicy === "municipal_severity_based");
const clinics = PLACES.filter((p) => p.category === "veterinary_clinic");

describe("travel time is an estimate and says so", () => {
  it("rounds honestly and grows with distance", () => {
    const near = travelMinutes(800, "driving", NOON)!;
    const far = travelMinutes(9000, "driving", NOON)!;
    expect(near).toBeGreaterThanOrEqual(1);
    expect(far).toBeGreaterThan(near);
    expect(far % 5).toBe(0);
    // A shelter outside the city: highway pace, not three hours; no made-up time for a suburban bus.
    expect(travelMinutes(47000, "driving", NOON)!).toBeLessThan(110);
    expect(travelMinutes(47000, "driving", NOON)!).toBeGreaterThan(60);
    expect(travelMinutes(47000, "transit", NOON)).toBeNull();
    expect(travelMinutes(null, "driving", NOON)).toBeNull();
    expect(travelMinutes(-5, "walking", NOON)).toBeNull();
  });

  it("is faster by car at night and invents no public transport after midnight", () => {
    expect(travelMinutes(6000, "driving", NIGHT)!).toBeLessThan(travelMinutes(6000, "driving", NOON)!);
    expect(travelMinutes(3000, "transit", NIGHT)).toBeNull();
    expect(travelMinutes(3000, "transit", NOON)).not.toBeNull();
  });

  it("prints the approximation sign and the mode", () => {
    expect(formatTravel(12, "driving")).toBe("≈\u00a012 хв авто");
    expect(formatTravel(65, "walking")).toBe("≈\u00a01 год 5 хв пішки");
    expect(formatTravel(null, "driving")).toBeNull();
  });
});

describe("who is called first: evidence, then minutes, never a claim we cannot back", () => {
  it("never gives an open-map record a reason to be called first, whatever its tags say", () => {
    const osm = makePlace({ dataSource: "osm_external", verificationStatus: "unverified", isOpen24_7: true, nightDoctorOnSite: true });
    expect(hasRoundTheClockEvidence(osm, NIGHT)).toBe(false);
    expect(urgentStanding(osm, NIGHT).basis).toBeNull();
    expect(urgentStanding(osm, NIGHT).trust).toBe("open_map");
  });

  it("lifts a clinic's own 24/7 claim, labelled as its words, not as confirmed intake", () => {
    const standing = urgentStanding(aVet, NIGHT);
    expect(standing.basis).toBe("round_clock_stated");
    expect(BASIS_LABEL.round_clock_stated).toBe("24/7 — зі слів закладу");
    expect(Object.values(BASIS_LABEL).filter((label) => /прийма/.test(label))).toEqual([]);
  });

  it("uses a checked daytime schedule only while it is open, and never at night", () => {
    for (const clinic of municipal) {
      expect(isMunicipalClinic(clinic)).toBe(true);
      expect(urgentStanding(clinic, NOON).basis).toBe("open_by_schedule");
      expect(urgentStanding(clinic, EVENING).basis).toBeNull();
      expect(urgentStanding(clinic, EVENING).closedBySchedule).toBe(true);
    }
  });

  it("does not let an outdated or contradicted record jump the queue", () => {
    const outdated = makePlace({ isOpen24_7: true, sourceLabel: "Сайт", lastVerifiedAt: "2025-01-10" });
    const contradicted = makePlace({ isOpen24_7: true, sourceLabel: "Сайт", lastVerifiedAt: "2026-12-01", openSourceCheck: { checkedAt: "2026-12-01", outcome: "unconfirmed", note: "Сайт не підтвердив цілодобовий графік." } });
    expect(urgentStanding(outdated, NIGHT).basis).toBeNull();
    expect(urgentStanding(contradicted, NIGHT).basis).toBeNull();
  });

  it("a dated call outranks a claim; a claim outranks a schedule; minutes still count", () => {
    const call = urgentStanding(makePlace({ emergencyAvailable: true, sourceLabel: "Дзвінок", lastVerifiedAt: "2026-12-20", phoneConfirmedAt: "2026-12-20", phoneConfirmedBy: "moderator" }), NOON);
    expect(call.basis).toBe("call_confirmed");
    const claim = urgentStanding(aVet, NOON);
    expect(urgentScore(call, 10)).toBeLessThan(urgentScore(claim, 10));
    // A stated 24/7 clinic 30 minutes away is not worth more than a confirmed call 10 minutes away …
    expect(urgentScore(call, 10)).toBeLessThan(urgentScore(claim, 30));
    // Inside the first group a claim is worth a few minutes over a schedule, not a quarter of an hour.
    const schedule = urgentStanding(makePlace({ sourceLabel: "Сайт", lastVerifiedAt: "2026-12-01" }), NOON);
    expect(schedule.basis).toBe("open_by_schedule");
    expect(urgentScore(claim, 13)).toBeLessThan(urgentScore(schedule, 10));
    expect(urgentScore(claim, 20)).toBeGreaterThan(urgentScore(schedule, 10));
  });

  it("among the others, a checked record a little further beats an unchecked one next door", () => {
    const checked = urgentStanding(makePlace({ sourceLabel: "Сайт", lastVerifiedAt: "2026-12-01", workingHours: [] }), NOON);
    const unchecked = urgentStanding(makePlace({ verificationStatus: "needs_review", lastVerifiedAt: undefined, workingHours: [] }), NOON);
    expect(checked.basis).toBeNull();
    expect(unchecked.basis).toBeNull();
    expect(urgentScore(checked, 10)).toBeLessThan(urgentScore(unchecked, 5));
    expect(urgentScore(checked, 25)).toBeGreaterThan(urgentScore(unchecked, 5));
  });
});

describe("the two urgent groups", () => {
  it("at night in Kyiv only the clinic that states 24/7 is in «Спершу телефонуйте сюди»", () => {
    const groups = urgentGroups(withDistances(clinics, KYIV_CENTER), { now: NIGHT });
    expect(groups.priority.map((entry) => entry.place.name)).toEqual([aVet.name]);
    expect(groups.others.length).toBeGreaterThan(10);
    expect(groups.others.every((entry) => entry.standing.callable)).toBe(true);
  });

  it("at noon the open municipal clinics join it, each with its minutes", () => {
    const groups = urgentGroups(withDistances(clinics, KYIV_CENTER), { now: NOON });
    const names = groups.priority.map((entry) => entry.place.name);
    for (const clinic of municipal) expect(names).toContain(clinic.name);
    expect(names).toContain(aVet.name);
    expect(groups.priority.every((entry) => entry.minutes !== null)).toBe(true);
    const scores = groups.priority.map((entry) => entry.score);
    expect([...scores].sort((a, b) => a - b)).toEqual(scores);
  });

  it("leaves out clinics without a number to dial and counts them", () => {
    const silent = makePlace({ phone: "" });
    const groups = urgentGroups(withDistances([silent, aVet], KYIV_CENTER), { now: NIGHT });
    expect(groups.withoutPhone).toBe(1);
    expect([...groups.priority, ...groups.others].map((entry) => entry.place.id)).not.toContain(silent.id);
  });

  it("switching to walking changes the minutes, not the order under the thumb", () => {
    const list = withDistances(clinics, KYIV_CENTER);
    const byCar = urgentGroups(list, { now: NOON, mode: "driving" });
    const onFoot = urgentGroups(list, { now: NOON, mode: "walking" });
    expect(onFoot.others.map((entry) => entry.place.id)).toEqual(byCar.others.map((entry) => entry.place.id));
    expect(onFoot.others[0].minutes!).toBeGreaterThan(byCar.others[0].minutes!);
  });

  it("ignores shops, pharmacies and demo records", () => {
    const groups = urgentGroups(withDistances(PLACES, KYIV_CENTER), { now: NOON });
    const all = [...groups.priority, ...groups.others];
    expect(all.every((entry) => entry.place.category === "veterinary_clinic" || entry.place.category === "emergency_vet")).toBe(true);
  });
});
