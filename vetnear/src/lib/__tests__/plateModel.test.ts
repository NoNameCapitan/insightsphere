// 1.68: the standing model of Kyiv on the home page, and the one icon set.
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KyivPlate } from "@/components/KyivPlate";
import { AtlasGlyph } from "@/components/icons/AtlasGlyphs";
import { glyphOf } from "@/components/icons/ServiceIcons";
import { MAP_CATEGORIES } from "@/components/ukraine/placeLayer";
import { DISTRICT_SHAPES } from "@/lib/geo/kyivDistrictShapes";
import { DISTRICT_HEIGHT, fitModel, MODEL_TILT, planeMatrix, projectModel, shadowAt } from "@/lib/geo/plateModel";

const flat = { yaw: 0, tilt: 0, scale: 1, width: 400, height: 401 };

describe("the plate as a model", () => {
  it("starts exactly on the print and lifts height straight up the screen", () => {
    expect(planeMatrix(flat)).toEqual([1, 0, -0, 1, 0, 0]);
    const tilted = { ...flat, tilt: MODEL_TILT, yaw: 0.6 };
    const foot = projectModel(tilted, 120, 90), head = projectModel(tilted, 120, 90, 30);
    expect(head.x).toBeCloseTo(foot.x, 9);
    expect(head.y).toBeLessThan(foot.y);
  });
  it("fits its box whichever way it is turned", () => {
    const points = [[0, 0, 34], [400, 0, 8], [400, 401, 8], [0, 401, 28]] as const;
    for (let yaw = -3; yaw <= 3; yaw += 0.5) {
      const view = fitModel({ ...flat, yaw, tilt: MODEL_TILT }, points, 380, 360);
      for (const [x, y, z] of points) {
        const p = projectModel(view, x, y, z);
        expect(Math.abs(p.x - 200)).toBeLessThanOrEqual(190.001);
        expect(Math.abs(p.y - 200.5)).toBeLessThanOrEqual(180.001);
      }
    }
  });
  it("knows a height for every district, the right bank above the left", () => {
    expect(Object.keys(DISTRICT_HEIGHT).sort()).toEqual(Object.keys(DISTRICT_SHAPES).sort());
    expect(DISTRICT_HEIGHT.pecherskyi).toBeGreaterThan(DISTRICT_HEIGHT.darnytskyi);
  });
  it("throws shadows west in the morning, north at noon, east in the evening", () => {
    expect(shadowAt(7).x).toBeLessThan(0);
    expect(shadowAt(13).y).toBeLessThan(0);
    expect(Math.abs(shadowAt(13).x)).toBeLessThan(1e-9);
    expect(shadowAt(19).x).toBeGreaterThan(0);
    expect(shadowAt(2).night).toBe(true);
  });
  it("leaves the whole print in the page: the model reads it, and says its heights are schematic", () => {
    const html = renderToStaticMarkup(h(KyivPlate));
    expect(html.match(/data-district="/g)).toHaveLength(10);
    expect(html.match(/data-place="(checked|open)"/g)!.length).toBeGreaterThan(20);
    expect(html).toContain("висоти умовні");
    expect(html).toMatch(/<canvas[^>]*aria-hidden="true"/);
  });
});

it("gives every kind on the map its own silhouette", () => {
  const drawn = MAP_CATEGORIES.map((c) => renderToStaticMarkup(h(AtlasGlyph, { name: glyphOf(c.id) })));
  expect(new Set(drawn).size).toBe(MAP_CATEGORIES.length);
  for (const svg of drawn) expect(svg).toContain("glyph__solid");
});
