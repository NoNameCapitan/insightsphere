import { describe, it, expect } from "vitest";
import {
  calculateDistance,
  formatDistance,
  getOpenNowStatus,
  withDistances,
  filterPlacesByRadius,
} from "@/lib/distance";
import { makePlace, KYIV_CENTER, NOON, LATE_NIGHT } from "./fixtures";

describe("calculateDistance", () => {
  it("returns 0 for identical points", () => {
    expect(calculateDistance(KYIV_CENTER, KYIV_CENTER)).toBe(0);
  });

  it("is symmetric", () => {
    const a = KYIV_CENTER;
    const b = { latitude: 50.4547, longitude: 30.5238 }; // ~Khreshchatyk north
    expect(calculateDistance(a, b)).toBe(calculateDistance(b, a));
  });

  it("matches a known Kyiv distance within tolerance", () => {
    // Maidan → Obolon metro is roughly 8.5–9.5 km great-circle.
    const obolon = { latitude: 50.5016, longitude: 30.4981 };
    const d = calculateDistance(KYIV_CENTER, obolon);
    expect(d).toBeGreaterThan(5000);
    expect(d).toBeLessThan(10000);
  });

  it("1 degree of latitude ≈ 111 km", () => {
    const d = calculateDistance(
      { latitude: 50, longitude: 30 },
      { latitude: 51, longitude: 30 },
    );
    expect(d).toBeGreaterThan(110_000);
    expect(d).toBeLessThan(112_500);
  });
});

describe("formatDistance", () => {
  it("shows meters under 1 km", () => {
    expect(formatDistance(450)).toBe("450 м");
  });
  it("shows km with one decimal from 1 km", () => {
    expect(formatDistance(1500)).toBe("1.5 км");
  });
  it("handles null", () => {
    expect(formatDistance(null)).toBe("—");
  });
});

describe("getOpenNowStatus", () => {
  it("a separately confirmed 24/7 schedule can be labeled open by schedule", () => {
    const p = makePlace({ isOpen24_7: true, workingHours: [], hours24ConfirmedAt: "2026-06-25", hours24ConfirmedBy: "moderator" });
    expect(getOpenNowStatus(p, LATE_NIGHT)).toBe(true);
  });

  it("open inside working hours", () => {
    expect(getOpenNowStatus(makePlace(), NOON)).toBe(true);
  });

  it("closed outside working hours", () => {
    expect(getOpenNowStatus(makePlace(), LATE_NIGHT)).toBe(false);
  });

  it("respects closed flag for the day", () => {
    const wed = 3;
    const p = makePlace({
      workingHours: [{ day: wed, open: "08:00", close: "20:00", closed: true }],
    });
    expect(getOpenNowStatus(p, NOON)).toBe(false);
  });

  it("handles closing after midnight (e.g. 20:00–02:00)", () => {
    const wed = 3;
    const p = makePlace({
      workingHours: [{ day: wed, open: "20:00", close: "02:00" }],
    });
    expect(getOpenNowStatus(p, LATE_NIGHT)).toBeNull(); // a clinical overnight shift is not public admission
    expect(getOpenNowStatus({ ...p, category: "pet_store" }, LATE_NIGHT)).toBe(true);
    expect(getOpenNowStatus(p, NOON)).toBe(false);
    expect(getOpenNowStatus(p, new Date("2026-07-01T22:59:00Z"))).toBeNull(); // Thu 01:59 Kyiv
    expect(getOpenNowStatus({ ...p, category: "pet_store" }, new Date("2026-07-01T22:59:00Z"))).toBe(true);
    expect(getOpenNowStatus(p, new Date("2026-07-01T23:00:00Z"))).toBeNull(); // Thu 02:00: no hours later today
  });

  it("uses Kyiv winter time even when the device or server uses another timezone", () => {
    const p = makePlace({ workingHours: [{ day: 1, open: "09:00", close: "18:00" }] });
    expect(getOpenNowStatus(p, new Date("2026-11-23T06:59:00Z"))).toBe(false);
    expect(getOpenNowStatus(p, new Date("2026-11-23T07:00:00Z"))).toBe(true);
  });
});

describe("withDistances / filterPlacesByRadius", () => {
  it("attaches null distance without origin and passes filter through", () => {
    const list = withDistances([makePlace()], null);
    expect(list[0].distanceMeters).toBeNull();
    // No origin → radius filter is a no-op (can't measure).
    expect(filterPlacesByRadius(list, 1000, null)).toHaveLength(1);
  });

  it("filters places outside the radius", () => {
    const near = makePlace(); // at origin
    const far = makePlace({ latitude: 50.5016, longitude: 30.4981 }); // ~8 km
    const list = withDistances([near, far], KYIV_CENTER);
    const within2km = filterPlacesByRadius(list, 2000, KYIV_CENTER);
    expect(within2km.map((p) => p.id)).toEqual([near.id]);
  });
});
