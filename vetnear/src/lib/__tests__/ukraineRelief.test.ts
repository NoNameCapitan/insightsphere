import { describe, expect, it } from "vitest";
import { buildUkraineRelief, insideUkraine, latLngOf, sampleUkraine, UA_ASPECT, UA_RING, UA_RIVERS, uvOf } from "@/lib/geo/ukraine";
import { UKRAINE_OUTLINE } from "@/lib/geo/ukraineOutline";

const inside = (lat: number, lng: number) => { const { u, v } = uvOf(lat, lng); return insideUkraine(u, v); };

describe("Ukraine plate (1.60)", () => {
  it("uses the real border, Crimea included", () => {
    expect(UKRAINE_OUTLINE.length).toBeGreaterThan(200);
    expect(UA_RING.length).toBe(UKRAINE_OUTLINE.length);
    expect(inside(50.45, 30.52)).toBe(true); // Kyiv
    expect(inside(48.62, 22.29)).toBe(true); // Uzhhorod
    expect(inside(48.02, 37.8)).toBe(true); // Donetsk
    expect(inside(44.95, 34.1)).toBe(true); // Simferopol
    expect(inside(45.04, 35.38)).toBe(true); // Feodosia's hills
    expect(inside(45.3, 36.47)).toBe(true); // Kerch
  });

  it("leaves the neighbours and the sea outside", () => {
    expect(inside(47.01, 28.86)).toBe(false); // Chișinău
    expect(inside(53.9, 27.56)).toBe(false); // Minsk
    expect(inside(52.23, 21.01)).toBe(false); // Warsaw
    expect(inside(44.0, 32.0)).toBe(false); // the Black Sea
  });

  it("round-trips sheet coordinates", () => {
    const { u, v } = uvOf(49.5, 31.2);
    const back = latLngOf(u, v);
    expect(back.latitude).toBeCloseTo(49.5, 9);
    expect(back.longitude).toBeCloseTo(31.2, 9);
  });

  it("draws the rivers mostly through Ukraine (the Dniester crosses Moldova, the Donets rises and ends in Russia)", () => {
    for (const river of UA_RIVERS) {
      const onLand = river.points.filter(([lat, lng]) => inside(lat, lng)).length;
      expect(onLand / river.points.length, river.name).toBeGreaterThan(0.6);
    }
    const dnipro = UA_RIVERS.find((r) => r.name === "Дніпро")!;
    // Only where it enters from Belarus and meets the estuary may the 10 km border disagree.
    expect(dnipro.points.filter(([lat, lng]) => inside(lat, lng)).length).toBeGreaterThanOrEqual(dnipro.points.length - 2);
  });

  it("builds a relief in true proportions, flat on the margin and highest in the Carpathians", () => {
    const relief = buildUkraineRelief(48);
    expect(relief.cols).toBe(Math.round(48 * UA_ASPECT));
    expect(relief.heights.length).toBe(relief.cols * relief.rows);
    let landCells = 0;
    for (let i = 0; i < relief.heights.length; i++) {
      if (relief.land[i]) { landCells++; expect(relief.heights[i]).toBeGreaterThan(0); } else expect(relief.heights[i]).toBe(0);
    }
    expect(landCells / relief.heights.length).toBeGreaterThan(0.35);
    const at = (lat: number, lng: number) => { const { u, v } = uvOf(lat, lng); return sampleUkraine(relief, u, v); };
    expect(at(48.4, 24.3)).toBeGreaterThan(at(50.45, 30.52) * 3); // Carpathians vs Kyiv
    expect(at(44.7, 34.3)).toBeGreaterThan(at(45.6, 34.2)); // Crimean Mountains vs the steppe
  });

  it("is deterministic", () => {
    const a = buildUkraineRelief(24), b = buildUkraineRelief(24);
    expect(Array.from(a.heights)).toEqual(Array.from(b.heights));
  });
});
