import { describe, expect, it } from "vitest";
import { PLACES } from "@/lib/data/places";
import {
  checkedWithin,
  formatDayRange,
  freshnessLines,
  freshnessSummary,
  kyivDaysSince,
  trustStatus,
} from "@/lib/data/freshness";
import { getRecommendedPlaces } from "@/lib/geo/ranking";
import { groupSignals, isCurrentSignal, SIGNAL_DISCLAIMER, SIGNAL_LABELS, signalSummary, type PlaceSignal } from "@/lib/signals/model";
import { buildCallScript, callScriptText } from "@/lib/triage/callScript";
import { SCENARIOS, scenarioById, scenarioHref, scenarioText } from "@/lib/urgent/scenarios";
import { makeFilters, makePet, makePlace } from "./fixtures";

const TODAY = new Date("2026-12-22T21:30:00+02:00");

describe("one status per card: method, date and what to do are separate", () => {
  it("names a call only for a dated, attributed call that is still fresh", () => {
    const call = makePlace({ sourceLabel: "Дзвінок", lastVerifiedAt: "2026-12-20", phoneConfirmedAt: "2026-12-20", phoneConfirmedBy: "moderator" });
    expect(trustStatus(call, TODAY)).toMatchObject({ tone: "call", label: "Підтверджено дзвінком", method: "call", checked: "20.12.2026" });
    const oldCall = { ...call, lastVerifiedAt: "2026-11-01", phoneConfirmedAt: "2026-11-01" };
    expect(trustStatus(oldCall, TODAY)).toMatchObject({ tone: "due", label: "Потребує перевірки", method: "call" });
    expect(trustStatus(oldCall, TODAY).reason).toContain("дзвінок");
  });

  it("calls a source check what it is", () => {
    const source = makePlace({ sourceLabel: "Офіційний сайт", lastVerifiedAt: "2026-12-02" });
    expect(trustStatus(source, TODAY)).toMatchObject({ tone: "source", label: "Лише за джерелом", methodText: "Офіційний сайт" });
  });

  it("never dresses an open-map record or an unchecked one as checked", () => {
    const osm = makePlace({ dataSource: "osm_external", verificationStatus: "unverified", lastVerifiedAt: undefined });
    expect(trustStatus(osm, TODAY)).toMatchObject({ tone: "unchecked", label: "Потребує перевірки", method: "open_map" });
    const unchecked = makePlace({ verificationStatus: "needs_review", lastVerifiedAt: undefined });
    expect(trustStatus(unchecked, TODAY).tone).toBe("unchecked");
  });

  it("every real Kyiv record gets one of the three statuses, and none claims a call", () => {
    const labels = new Set(PLACES.map((p) => trustStatus(p, TODAY).label));
    expect([...labels].every((label) => ["Лише за джерелом", "Потребує перевірки", "Підтверджено дзвінком"].includes(label))).toBe(true);
    expect(PLACES.filter((p) => trustStatus(p, TODAY).tone === "call")).toEqual([]);
  });
});

describe("the public freshness indicator tells the truth about December 2026", () => {
  it("counts Kyiv calendar days", () => {
    expect(kyivDaysSince("2026-12-22", TODAY)).toBe(0);
    expect(kyivDaysSince("2026-12-08", TODAY)).toBe(14);
    expect(kyivDaysSince("2026-12-30", TODAY)).toBeNull();
  });

  it("admits that nothing was checked in the last 14 days and says when the last batch was", () => {
    const summary = freshnessSummary(PLACES, TODAY);
    expect(summary.recent).toEqual({ call: 0, source: 0 });
    expect(summary.callConfirmed).toBe(0);
    expect(summary.latest).not.toBeNull();
    expect(summary.latest!.to.startsWith("2026-12-0")).toBe(true);
    const lines = freshnessLines(summary);
    expect(lines.headline).toBe("За 14 днів нових перевірок не було");
    expect(lines.detail).toContain("грудня");
    expect(lines.detail).toContain("підтверджень прийому дзвінком поки немає");
  });

  it("counts a fresh check once it happens", () => {
    const fresh = makePlace({ sourceLabel: "Сайт", lastVerifiedAt: "2026-12-20" });
    const summary = freshnessSummary([...PLACES, fresh], TODAY);
    expect(summary.recent.source).toBe(1);
    expect(freshnessLines(summary).headline).toBe("За 14 днів перевірено 1 місце");
  });

  it("formats day ranges in Ukrainian", () => {
    expect(formatDayRange("2026-12-01", "2026-12-02")).toBe("1–2 грудня");
    expect(formatDayRange("2026-11-28", "2026-12-02")).toBe("28 листопада – 2 грудня");
    expect(formatDayRange("2026-12-02", "2026-12-02")).toBe("2 грудня");
  });
});

describe("quick toggles: phone, 24/7, recently checked", () => {
  const silent = makePlace({ phone: "" });
  const claim = makePlace({ isOpen24_7: true, sourceLabel: "Сайт", lastVerifiedAt: "2026-12-20" });
  const osmClaim = makePlace({ dataSource: "osm_external", verificationStatus: "unverified", isOpen24_7: true });
  const old = makePlace({ sourceLabel: "Сайт", lastVerifiedAt: "2026-06-29" });
  const ids = (filters: ReturnType<typeof makeFilters>) =>
    getRecommendedPlaces([silent, claim, osmClaim, old], null, { filters, now: TODAY }).places.map((p) => p.id).sort();

  it("«З телефоном» drops records without a callable number", () => {
    expect(ids(makeFilters({ phone: true }))).not.toContain(silent.id);
  });

  it("«24/7» keeps the clinic's own claim and drops an open-map tag", () => {
    expect(ids(makeFilters({ allDay: true }))).toEqual([claim.id]);
  });

  it("«Перевірені нещодавно» keeps checks of the last 30 days only", () => {
    expect(checkedWithin(claim, 30, TODAY)).toBe(true);
    expect(checkedWithin(old, 30, TODAY)).toBe(false);
    expect(ids(makeFilters({ fresh: true }))).toEqual([claim.id]);
  });
});

describe("visitor signals are moderated words, never a check", () => {
  const at = (minutesAgo: number) => new Date(TODAY.getTime() - minutesAgo * 60_000).toISOString();
  const signal = (overrides: Partial<PlaceSignal>): PlaceSignal => ({ id: Math.random().toString(36), placeId: "p1", kind: "long_queue", createdAt: at(30), status: "approved", ...overrides });

  it("shows only approved, current signals for the place", () => {
    const groups = groupSignals([
      signal({}),
      signal({ createdAt: at(90) }),
      signal({ status: "pending", kind: "closed_now" }),
      signal({ status: "rejected", kind: "working" }),
      signal({ createdAt: at(13 * 60), kind: "not_admitting" }),
      signal({ placeId: "p2", kind: "working" }),
    ], "p1", TODAY);
    expect(groups).toEqual([{ kind: "long_queue", count: 2, latest: at(30) }]);
    expect(signalSummary(groups[0])).toMatch(/^велика черга \(2\), о \d\d:\d\d$/);
  });

  it("refuses signals from the future", () => {
    expect(isCurrentSignal({ createdAt: new Date(TODAY.getTime() + 3_600_000).toISOString() }, TODAY)).toBe(false);
  });

  it("labels say what visitors saw; the disclaimer says it is not a check", () => {
    expect(SIGNAL_LABELS.not_admitting).toBe("Не беруть пацієнтів");
    expect(SIGNAL_DISCLAIMER).toContain("не перевірка");
    expect(SIGNAL_DISCLAIMER).toContain("не змінюють");
  });
});

describe("«Що сталося?» scenarios", () => {
  it("has the five scenarios of the brief, short enough to read in seconds", () => {
    expect(SCENARIOS.map((s) => s.chip)).toEqual(["Отруєння", "Травма, кров", "Судоми, не ходить", "Загубилася", "Підозра на сказ"]);
    for (const scenario of SCENARIOS) {
      expect(scenario.steps.length).toBeLessThanOrEqual(4);
      expect(scenario.steps.every((step) => step.length <= 140)).toBe(true);
      expect(scenario.avoid.startsWith("Не ")).toBe(true);
    }
  });

  it("never doses or diagnoses", () => {
    const text = SCENARIOS.map(scenarioText).join("\n");
    expect(text).not.toMatch(/\b\d+\s?(мг|мл|таблет)/i);
    expect(text).not.toMatch(/діагноз[^у]/);
  });

  it("routes clinic scenarios to the urgent list and the lost pet to the poster", () => {
    expect(scenarioHref(scenarioById("poisoning")!)).toBe("/nearby?intent=urgent&need=poisoning");
    expect(scenarioHref(scenarioById("lost")!)).toBe("/lost-found");
    expect(scenarioById("nonsense")).toBeNull();
  });

  it("fills the crib sheet with the scenario's questions", () => {
    const lines = buildCallScript(makePet({ name: "Рекс", animalType: "dog" }), TODAY, scenarioById("poisoning"));
    expect(lines.find((l) => l.label === "Що сталося")!.value).toContain("отруєння");
    expect(lines.some((l) => l.label === "Що зʼїла чи лизнула")).toBe(true);
    expect(lines.some((l) => l.label === "Що зʼїла чи ковтнула")).toBe(false);
    const seizure = buildCallScript(null, TODAY, scenarioById("seizure"));
    expect(seizure.some((l) => l.label === "Тривалість нападу")).toBe(true);
    expect(callScriptText(seizure)).toContain("• Тривалість нападу: ____");
  });
});
