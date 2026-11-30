import {describe, expect, it} from "vitest";
import {activeKyivInfo, kyivDay, KYIV_INFO_ITEMS, KYIV_OPERATIONAL_UPDATES, KYIV_UPDATES_AS_OF} from "@/lib/data/kyivUpdates";

describe("Kyiv owner updates", () => {
  it("keeps the batch dated and every card tied to a source", () => {
    expect(KYIV_UPDATES_AS_OF).toBe("2026-11-23");
    for (const record of [...KYIV_OPERATIONAL_UPDATES, ...KYIV_INFO_ITEMS]) {
      expect(record.summary).toBeTruthy();
      expect(record.sources.length).toBeGreaterThan(0);
      for (const source of record.sources) expect(source.url).toMatch(/^https:\/\//);
    }
    for (const item of KYIV_OPERATIONAL_UPDATES) {
      expect(item.area).toBeTruthy();
      expect(item.action).toBeTruthy();
      expect(item.date).toMatch(/^2026-11-\d{2}$/);
    }
  });

  it("dates the HAU notice instead of offering a call or rescue route", () => {
    const hau = KYIV_OPERATIONAL_UPDATES.find(x => x.id === "hau-temporarily-paused")!;
    expect(hau.summary).toContain("тимчасову зупинку");
    expect(hau.related?.href).toBe("/lost-found");
    expect(hau.sources.some(s => s.url === "https://hau.com.ua/303")).toBe(true);
  });

  it("uses Kyiv midnight rather than the device or UTC date", () => {
    expect(kyivDay(new Date("2026-11-28T21:59:59Z"))).toBe("2026-11-28");
    expect(kyivDay(new Date("2026-11-28T22:00:00Z"))).toBe("2026-11-29");
  });

  it.each([true, false])("keeps events through their own last day (compact=%s)", (compact) => {
    const shows = (day: string) => activeKyivInfo(day, compact).filter(x => x.kind === "event").map(x => x.id);
    expect(shows("2026-11-28")).toContain("kyiv-miniature-pinscher-show");
    expect(shows("2026-11-29")).toEqual(["kyiv-labrador-show"]);
    expect(shows("2026-11-30")).toEqual([]);
  });

  it("enforces both boundaries of the national campaign, including year rollover", () => {
    const warmth = (day: string) => activeKyivInfo(day).some(x => x.id === "happy-paw-warmth");
    expect(warmth("2026-11-11")).toBe(false);
    expect(warmth("2026-11-12")).toBe(true);
    expect(warmth("2027-01-06")).toBe(true);
    expect(warmth("2027-01-07")).toBe(false);
  });

  it("keeps the homepage short and useful even with no current date or after all listings end", () => {
    const featured = activeKyivInfo("2026-11-23", true);
    expect(featured).toHaveLength(3);
    expect(new Set(featured.map(i => i.kind)).size).toBe(3);
    expect(activeKyivInfo(null)).toEqual(activeKyivInfo("2028-01-01"));
    expect(activeKyivInfo(null).length).toBeGreaterThan(0);
    expect(activeKyivInfo(null).every(i => !i.activeFrom && !i.activeUntil)).toBe(true);
  });
});
