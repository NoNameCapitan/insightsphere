import { describe, expect, it, vi } from "vitest";
import { dayMoment, easterDate, isHoliday } from "@/lib/dayMoment";
import { PLACES } from "@/lib/data/places";
import { isDemoPlace } from "@/lib/data/provenance";
import { placeVerdict } from "@/lib/places/verdict";
import type { Place } from "@/lib/types";
import { askPosition, GEO_ANSWER_MS } from "@/lib/geo/readerPoint";

describe("day moment", () => {
  it("knows Easter by the Julian cycle", () => {
    expect([2024, 2025, 2026, 2027].map(easterDate)).toEqual(["2024-05-05", "2025-04-20", "2026-04-12", "2027-05-02"]);
  });
  it("counts the day in Kyiv, not in UTC", () => {
    expect(isHoliday(new Date("2026-12-31T21:59:00Z"))).toBe(true); // 23:59, the eve
    expect(isHoliday(new Date("2026-12-31T22:30:00Z"))).toBe(true); // already 1 January
    expect(isHoliday(new Date("2027-01-01T22:30:00Z"))).toBe(false); // 2 January
    expect(isHoliday(new Date("2026-12-23T12:00:00Z"))).toBe(false);
  });
  it("puts the night before the holiday, and says nothing on an ordinary day", () => {
    expect(dayMoment(new Date("2026-12-25T01:00:00Z"))).toBe("night");
    expect(dayMoment(new Date("2026-12-25T12:00:00Z"))).toBe("holiday");
    expect(dayMoment(new Date("2026-12-23T12:00:00Z"))).toBeNull();
    expect(dayMoment(null)).toBeNull();
  });
});

describe("a posted schedule on a holiday", () => {
  const real = PLACES.find((p) => p.category === "pet_store" && !isDemoPlace(p))!;
  const place = { ...real, isOpen24_7: false, reportedHours24: false, openSourceCheck: undefined, workingHours: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, open: "09:00", close: "20:00" })) } as unknown as Place;
  it("is called usual, never open", () => {
    expect(placeVerdict(place, "normal", false, new Date("2026-12-23T10:00:00Z"))).toBe("За графіком — до 20:00");
    expect(placeVerdict(place, "normal", false, new Date("2026-12-25T10:00:00Z"))).toBe("За звичайним графіком — до 20:00");
  });
});

describe("askPosition", () => {
  it("lets go when the browser's question is left unanswered, and still takes a late yes", () => {
    vi.useFakeTimers();
    let yes: PositionCallback = () => {};
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: (ok: PositionCallback) => { yes = ok; } } });
    const point = vi.fn(), fail = vi.fn();
    askPosition(point, fail);
    vi.advanceTimersByTime(GEO_ANSWER_MS - 1);
    expect(fail).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fail.mock.calls).toEqual([["silent"]]);
    yes({ coords: { latitude: 50.45, longitude: 30.52 } } as GeolocationPosition);
    expect(point).toHaveBeenCalledWith({ latitude: 50.45, longitude: 30.52 });
    vi.unstubAllGlobals(); vi.useRealTimers();
  });
  it("reports a refusal once and no silence after it", () => {
    vi.useFakeTimers();
    vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: (_: unknown, no: PositionErrorCallback) => no({ code: 1 } as GeolocationPositionError) } });
    const fail = vi.fn();
    askPosition(vi.fn(), fail);
    vi.advanceTimersByTime(GEO_ANSWER_MS * 2);
    expect(fail.mock.calls).toEqual([["denied"]]);
    vi.unstubAllGlobals(); vi.useRealTimers();
  });
});
