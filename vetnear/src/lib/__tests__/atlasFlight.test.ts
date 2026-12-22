// 1.66: the atlas camera flies one smooth arc (van Wijk & Nuij) instead of
// gliding in two legs.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { easeFlight, nearestTurn, planFlight, type FlightView } from "@/components/ukraine/flight";

const SPAN = 2.2;
const lviv: FlightView = { fx: -0.82, fz: 0.05, zoom: 40, yaw: 0 };
const kharkiv: FlightView = { fx: 0.74, fz: -0.02, zoom: 40, yaw: 0 };

describe("atlas camera flight", () => {
  it("starts where the camera is and lands exactly on the goal", () => {
    const f = planFlight(lviv, kharkiv, SPAN);
    const a = f.at(0);
    expect(a.fx).toBeCloseTo(lviv.fx, 9);
    expect(a.fz).toBeCloseTo(lviv.fz, 9);
    expect(a.zoom).toBeCloseTo(lviv.zoom, 6);
    expect(f.at(1)).toEqual(kharkiv);
  });

  it("rises to see both ends on a long flight, and comes down again", () => {
    const f = planFlight(lviv, kharkiv, SPAN);
    const mid = f.at(0.5);
    expect(mid.zoom).toBeLessThan(lviv.zoom / 10);
    // Both cities fit on screen at the top of the arc.
    expect(SPAN / mid.zoom).toBeGreaterThan(Math.abs(kharkiv.fx - lviv.fx) * 0.5);
  });

  it("barely rises for a hop to the next street", () => {
    const here: FlightView = { fx: 0.1, fz: 0.1, zoom: 400, yaw: 0 };
    const next: FlightView = { ...here, fx: here.fx + 0.0008 };
    const f = planFlight(here, next, SPAN);
    for (let p = 0; p <= 1; p += 0.1) expect(f.at(p).zoom).toBeGreaterThan(here.zoom * 0.85);
  });

  it("moves towards the goal all the way, never back", () => {
    const f = planFlight(lviv, kharkiv, SPAN);
    let last = Infinity;
    for (let p = 0; p <= 1.0001; p += 0.05) {
      const c = f.at(easeFlight(p));
      const left = Math.hypot(kharkiv.fx - c.fx, kharkiv.fz - c.fz);
      expect(left).toBeLessThanOrEqual(last + 1e-12);
      last = left;
    }
  });

  it("takes longer for a longer path, within bounds", () => {
    const hop = planFlight(lviv, { ...lviv, fx: lviv.fx + 0.01 }, SPAN);
    const far = planFlight(lviv, kharkiv, SPAN);
    const dive = planFlight({ fx: 0, fz: 0, zoom: 1, yaw: 0 }, { fx: 0.18, fz: -0.12, zoom: 40, yaw: 0 }, SPAN);
    expect(far.duration).toBeGreaterThan(hop.duration);
    for (const f of [hop, far, dive]) {
      expect(f.duration).toBeGreaterThanOrEqual(420);
      expect(f.duration).toBeLessThanOrEqual(2200);
    }
    expect(dive.duration).toBeGreaterThan(800);
  });

  it("zooms straight in when the goal is right below", () => {
    const f = planFlight({ fx: 0.2, fz: 0.1, zoom: 2, yaw: 0 }, { fx: 0.2, fz: 0.1, zoom: 64, yaw: 0 }, SPAN);
    const half = f.at(0.5);
    expect(half.zoom).toBeCloseTo(Math.sqrt(2 * 64), 6);
    expect(half.fx).toBeCloseTo(0.2, 12);
  });

  it("turns the short way round", () => {
    expect(nearestTurn(0, 2 * Math.PI - 0.1)).toBeCloseTo(-0.1, 12);
    expect(nearestTurn(4 * Math.PI + 0.3, 0)).toBeCloseTo(4 * Math.PI, 12);
    const f = planFlight({ ...lviv, yaw: 0.2 }, { ...kharkiv, yaw: -2 * Math.PI }, SPAN);
    expect(f.to.yaw).toBeCloseTo(0, 12);
  });

  it("eases in and out", () => {
    expect(easeFlight(0)).toBe(0);
    expect(easeFlight(1)).toBe(1);
    expect(easeFlight(0.5)).toBeCloseTo(0.5, 12);
    expect(easeFlight(0.1)).toBeLessThan(0.1);
    expect(easeFlight(0.9)).toBeGreaterThan(0.9);
  });
});

describe("motion on the atlas (1.66)", () => {
  const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

  it("places markers and city pins with `translate`, so their own scale never pushes them off their point", () => {
    const atlas = read("src/components/ukraine/PlaceAtlas.tsx");
    expect(atlas).toContain("el.style.translate = `");
    expect(atlas).not.toMatch(/el\.style\.transform = `translate/);
    expect(read("src/components/ukraine/cityPins.ts")).toContain("el.style.translate = `");
    expect(read("src/components/ukraine/UkraineCityMap.module.css")).toMatch(/\.pin \{ transform: none !important; translate: none !important; \}/);
  });

  it("prints the sheet from the reader's city when it opens", () => {
    const scene = read("src/components/ukraine/ukraineScene.ts");
    expect(scene).toContain("uniform float uReveal; uniform vec2 uRevealAt;");
    expect(read("src/components/ukraine/PlaceAtlas.tsx")).toContain("scene.printFrom(origin.u, origin.v)");
  });

  it("keeps every new movement still for reduced motion, and no loop runs forever", () => {
    const css = read("src/components/ukraine/PlaceAtlas.module.css");
    const reduced = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    for (const rule of [".marker[data-enter]", ".marker[data-selected]", ".markerRing", ".you::after"]) expect(reduced, rule).toContain(rule);
    expect(css).not.toMatch(/animation:[^;]*infinite/);
    expect(read("src/components/ukraine/UkraineCityMap.module.css")).not.toMatch(/animation:[^;]*infinite/);
  });
});
