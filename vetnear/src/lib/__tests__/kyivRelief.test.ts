import { describe, expect, it } from "vitest";
import { DISTRICT_SHAPES, KYIV_MAP_VIEWBOX } from "@/lib/geo/kyivDistrictShapes";
import { buildKyivRelief, districtAt, insideRings, LEFT_BANK, parseRings, RELIEF_DISTRICTS, sampleRelief, WATER_LEVEL } from "@/lib/geo/kyivRelief";

const relief = buildKyivRelief();
const { width: W, height: H } = KYIV_MAP_VIEWBOX;

function meanHeight(test: (d: (typeof RELIEF_DISTRICTS)[number]) => boolean): number {
  let sum = 0, count = 0;
  relief.district.forEach((id, i) => {
    if (id && !relief.water[i] && test(RELIEF_DISTRICTS[id - 1])) { sum += relief.heights[i]; count++; }
  });
  return sum / count;
}

describe("schematic relief of Kyiv", () => {
  it("parses the OSM district outlines, holes included", () => {
    const rings = parseRings("M0,0 10,0 10,10 0,10Z M3,3 7,3 7,7 3,7Z");
    expect(rings).toHaveLength(2);
    expect(insideRings(rings, 1, 1)).toBe(true);
    expect(insideRings(rings, 5, 5)).toBe(false);
  });

  it("puts every district at its own centre", () => {
    for (const d of RELIEF_DISTRICTS) {
      const { cx, cy } = DISTRICT_SHAPES[d];
      expect(districtAt(relief, cx / W, cy / H), d).toBe(d);
    }
  });

  it("tells the city's true shape: high right bank, low left bank, Pechersk above Obolon", () => {
    expect(meanHeight((d) => !LEFT_BANK.has(d))).toBeGreaterThan(meanHeight((d) => LEFT_BANK.has(d)) + 0.2);
    expect(meanHeight((d) => d === "pecherskyi")).toBeGreaterThan(meanHeight((d) => d === "obolonskyi"));
    expect(meanHeight((d) => d === "podilskyi")).toBeLessThan(meanHeight((d) => d === "shevchenkivskyi"));
  });

  it("runs the Dnipro through the city from north to south, below the land", () => {
    const rows = new Set<number>();
    relief.water.forEach((w, i) => { if (w) rows.add(Math.floor(i / relief.size)); });
    const covered = [...rows].sort((a, b) => a - b);
    expect(covered[0]).toBeLessThan(relief.size * 0.3);
    expect(covered.at(-1)!).toBeGreaterThan(relief.size * 0.85);
    relief.water.forEach((w, i) => { if (w) expect(relief.heights[i]).toBeCloseTo(WATER_LEVEL, 6); });
    // Between Podil and the left bank there is water, not land.
    const { cx: px, cy: py } = DISTRICT_SHAPES.podilskyi;
    const { cx: lx } = DISTRICT_SHAPES.dniprovskyi;
    let foundWater = false;
    for (let x = px; x < lx; x += 1) if (districtAt(relief, x / W, py / H) === null) foundWater = true;
    expect(foundWater).toBe(true);
  });

  it("is deterministic and bounded", () => {
    const again = buildKyivRelief();
    expect(Array.from(again.heights.slice(0, 500))).toEqual(Array.from(relief.heights.slice(0, 500)));
    expect(Math.max(...relief.heights)).toBeLessThan(1.2);
    expect(sampleRelief(relief, -1, 2)).toBeTypeOf("number");
  });
});
