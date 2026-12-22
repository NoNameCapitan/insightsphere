import { preferLightAtlas } from "@/components/atlasDevice";
import { describe, expect, it } from "vitest";
import {
  bearingOf, DEFAULT_TILT, DEGREE, MAX_TILT, nearestNorth, pitchAt, reliefAt,
} from "@/components/ukraine/atlasCamera";
import { groundAt, screenOf, uaCamera } from "@/components/ukraine/ukraineScene";

describe("Atlas controls", () => {
  it("uses the light version for data saving or limited hardware, without guessing missing values", () => {
    expect(preferLightAtlas({ connection: { saveData: true } })).toBe(true);
    expect(preferLightAtlas({ hardwareConcurrency: 2 })).toBe(true);
    expect(preferLightAtlas({ deviceMemory: 1 })).toBe(true);
    expect(preferLightAtlas({ hardwareConcurrency: 8 })).toBe(false);
    expect(preferLightAtlas({})).toBe(false);
  });

  it("keeps the overhead camera stable, including at the ends of the tilt slider", () => {
    expect(pitchAt(-1)).toBe(pitchAt(0));
    expect(pitchAt(0)).toBeLessThan(Math.PI / 2);
    expect(pitchAt(0)).toBeGreaterThan(pitchAt(DEFAULT_TILT));
    expect(pitchAt(91)).toBeCloseTo((90 - MAX_TILT) * DEGREE);
  });

  it("normalises westward turns and resets to north by the shortest turn", () => {
    expect(bearingOf(-15 * DEGREE)).toBe(345);
    expect(bearingOf((360 * 4 + 45) * DEGREE)).toBe(45);
    for (const angle of [-784, -345, -2, 47, 359, 735]) {
      const yaw = angle * DEGREE;
      expect(bearingOf(nearestNorth(yaw))).toBe(0);
      expect(Math.abs(nearestNorth(yaw) - yaw)).toBeLessThanOrEqual(Math.PI);
    }
  });

  it("flattens schematic heights for streets and the 2D view", () => {
    expect(reliefAt(1, 0)).toBe(0);
    expect(reliefAt(1, DEFAULT_TILT)).toBeGreaterThan(reliefAt(9, DEFAULT_TILT));
    expect(reliefAt(13, MAX_TILT)).toBe(0);
    expect(reliefAt(2400, MAX_TILT)).toBe(0);
  });

  it.each([0, DEFAULT_TILT, MAX_TILT])("keeps a tapped point aligned after projecting at %i°", tilt => {
    const view = { width: 375, height: 730, yaw: -35 * DEGREE, pitch: pitchAt(tilt), fx: .2, fz: -.12, zoom: 14, lift: 0 };
    const ground = groundAt(view, 123, 267)!;
    const screen = screenOf(uaCamera(view), view, [ground.x, 0, ground.z]);
    expect(screen.behind).toBe(false);
    expect(Math.abs(screen.x - 123)).toBeLessThan(.25);
    expect(Math.abs(screen.y - 267)).toBeLessThan(.25);
  });
});
