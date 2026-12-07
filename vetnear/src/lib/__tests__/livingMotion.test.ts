// Motion since 1.49: the home engraving as one living plate in depth (1.50),
// the hand meeting the paw, service icons that act out their trade, and a
// relief map that leans towards the district in focus.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HandAndPaw } from "@/components/HandAndPaw";
import { HeroScene } from "@/components/HeroScene";
import { ServiceIcon } from "@/components/ServiceIcon";
import { LivingSceneView } from "@/components/living/LivingSceneView";
import { cameraMatrix, worldOf } from "@/components/relief/reliefScene";
import { DISTRICT_SHAPES, KYIV_MAP_VIEWBOX } from "@/lib/geo/kyivDistrictShapes";
import { project } from "@/lib/geo/mat4";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

/** Width × height of a WebP (VP8, VP8L or VP8X), read from its header. */
function webpSize(file: string): [number, number] {
  const b = readFileSync(join(process.cwd(), file));
  const kind = b.toString("ascii", 12, 16);
  if (kind === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === "VP8L") {
    const bits = b.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

describe("living engravings", () => {
  it("ship clean plates and flow maps registered with the engraving", () => {
    // The day and the night edition of the same block (scripts/atlas-prints.py).
    for (const plate of ["bg-day", "bg-night", "animals-day", "animals-night", "print", "print-night"]) {
      expect(webpSize(`public/atlas/hero/${plate}.webp`), plate).toEqual([1100, 880]);
      expect(webpSize(`public/atlas/hero/${plate}-sm.webp`), plate).toEqual([620, 496]);
    }
    for (const plate of ["bg", "dial", "animals"]) {
      expect(webpSize(`public/atlas/hero/${plate}.webp`), plate).toEqual([1100, 880]);
      expect(webpSize(`public/atlas/hero/${plate}-sm.webp`), plate).toEqual([620, 496]);
    }
    for (const flow of ["flow-fur", "flow-scene"]) {
      expect(webpSize(`public/atlas/hero/${flow}.webp`), flow).toEqual([550, 440]);
      expect(webpSize(`public/atlas/hero/${flow}-sm.webp`), flow).toEqual([275, 220]);
    }
    expect(webpSize("public/atlas/care-hands-flow.webp")).toEqual([385, 152]);
    for (const layer of ["hand", "shadow", "paw", "fingers"]) expect(webpSize(`public/atlas/care-hands-${layer}.webp`), layer).toEqual([770, 305]);
    for (const part of ["pharmacy-base", "pharmacy-capsule", "grooming-base", "grooming-blade", "store-kibble-a", "store-kibble-b"]) {
      expect(webpSize(`public/atlas/service-${part}.webp`), part).toEqual([240, 240]);
    }
  });

  it("paint the engraving itself first, and move nothing at rest", () => {
    const html = renderToStaticMarkup(createElement(HeroScene));
    expect(html).toContain("hero/print.webp");
    expect(html).toContain("hero/print-night.webp");
    expect(html).toContain('data-live="false"');
    const shader = read("src/components/living/heroPlate.ts");
    // Every displacement is scaled by uLive, so the first frame is the picture.
    for (const term of ["* uLive / SIZE", "uBreath * uLive", "FUR_PX * uLive", "uSniff * uLive"]) expect(shader, term).toContain(term);
    expect(shader).toMatch(/depthShift\(float depth\) \{ return uTilt \* \(depth - 0\.6\) \* DEPTH_PX \/ SIZE \* uLive; \}/);
  });

  it("stay still for reduced motion and keep the plain picture until a frame is drawn", () => {
    const living = read("src/components/living/LivingImg.tsx");
    expect(living).toContain('matchMedia("(prefers-reduced-motion: reduce)")');
    const hero = read("src/components/HeroScene.tsx");
    expect(hero).toContain('matchMedia("(prefers-reduced-motion: reduce)")');
    expect(hero).toContain("IntersectionObserver");
    expect(read("src/components/HeroScene.module.css")).toMatch(/\.plate \{ visibility: hidden; \}/);
    expect(living).toContain("IntersectionObserver");
    expect(read("src/app/motion.css")).toMatch(/canvas\[data-living="idle"\] \{ visibility: hidden; \}/);
  });
});

describe("living scenes of /help, /care and the 404 page", () => {
  const scenes = ["night-call", "lost-way", "care-plate"] as const;
  it("ship flow and depth maps registered with each engraving", () => {
    for (const name of scenes) {
      expect(webpSize(`public/atlas/scenes/${name}.webp`), name).toEqual([1100, 883]);
      for (const map of ["flow", "map"]) expect(webpSize(`public/atlas/scenes/${name}-${map}.webp`), `${name}-${map}`).toEqual([550, 441]);
    }
  });

  it("paint the engraving first, wait for the screen, and stay still for reduced motion", () => {
    for (const name of scenes) {
      const html = renderToStaticMarkup(createElement(LivingSceneView, { name }));
      expect(html, name).toContain(`/atlas/scenes/${name}.webp`);
      expect(html, name).toContain('data-live="false"');
      expect(html, name).toContain("<canvas");
    }
    const view = read("src/components/living/LivingSceneView.tsx");
    expect(view).toContain('matchMedia("(prefers-reduced-motion: reduce)")');
    expect(view).toContain('rootMargin: "300px 0px"');
    const shader = read("src/components/living/livingScene.ts");
    // Every move is scaled by uLive, so the first frame is the engraving itself.
    for (const term of ["(1.0 + 0.022 * uLive)", "uDepthPx / SIZE * uLive", "length(n))) * uLive", "off * uLive / SIZE"]) expect(shader, term).toContain(term);
  });

  it("keep calm pages still", () => {
    for (const file of ["src/app/lost-found/page.tsx", "src/app/offline/page.tsx"]) expect(read(file), file).not.toContain("LivingSceneView");
  });
});

describe("the hand meets the paw", () => {
  it("is drawn from four registered layers and waits on the server", () => {
    const html = renderToStaticMarkup(createElement(HandAndPaw));
    expect(html).toContain('data-meet="waiting"');
    for (const layer of ["hand", "shadow", "paw", "fingers"]) expect(html).toContain(`care-hands-${layer}.webp`);
  });

  it("shows them together without scripts or with reduced motion", () => {
    const css = read("src/components/Readiness.module.css");
    // The parted pose exists only where it will be animated.
    const parted = css.indexOf('[data-meet="waiting"] .hand');
    expect(css.lastIndexOf("@media (prefers-reduced-motion: no-preference) and (scripting: enabled)", parted)).toBeGreaterThan(-1);
  });
});

describe("service icons", () => {
  it("act out their own trade with clipped parts of the engraving", () => {
    const parts = { clinic: "cross", pharmacy: "capsule", store: "kibble", grooming: "blade", boarding: "lamp" } as const;
    for (const [icon, part] of Object.entries(parts)) {
      const html = renderToStaticMarkup(createElement(ServiceIcon, { icon: icon as keyof typeof parts }));
      expect(html, icon).toContain(`data-icon="${icon}"`);
      expect(html, icon).toContain("data-icon-managed");
      expect(html, icon).toMatch(new RegExp(`class="[^"]*${part}`));
    }
  });

  it("never cut a gesture short when the pointer leaves", () => {
    const css = read("src/app/motion.css");
    expect(css).toContain("[data-icon-motion]:not([data-icon-managed])");
    expect(read("src/components/ServiceIcon.tsx")).toContain("setTimeout(() => el.removeAttribute(\"data-play\")");
  });
});

describe("relief map focus", () => {
  const base = { yaw: -0.2, pitch: 0.93, lift: 1, width: 800, height: 750 };

  it("keeps the old camera when nothing is in focus", () => {
    expect(Array.from(cameraMatrix({ ...base, fx: 0, fz: 0, zoom: 1 }))).toEqual(Array.from(cameraMatrix(base)));
  });

  it("brings the district in focus closer and towards the middle of the plate", () => {
    const { cx, cy } = DISTRICT_SHAPES.holosiivskyi;
    const centre = worldOf(cx / KYIV_MAP_VIEWBOX.width, cy / KYIV_MAP_VIEWBOX.height, 0, 1);
    const screen = (view: typeof base & { fx?: number; fz?: number; zoom?: number }) => {
      const p = project(cameraMatrix(view), centre);
      return { x: p.x, y: p.y };
    };
    const rest = screen(base);
    const focused = screen({ ...base, fx: centre[0] * 0.42, fz: centre[2] * 0.42, zoom: 1.22 });
    expect(Math.hypot(focused.x, focused.y)).toBeLessThan(Math.hypot(rest.x, rest.y));
    // Zooming in spreads the plate: two districts end up further apart on screen.
    const other = DISTRICT_SHAPES.darnytskyi;
    const otherPoint = worldOf(other.cx / KYIV_MAP_VIEWBOX.width, other.cy / KYIV_MAP_VIEWBOX.height, 0, 1);
    const gap = (zoom: number) => {
      const m = cameraMatrix({ ...base, zoom });
      const a = project(m, centre), b = project(m, otherPoint);
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    expect(gap(1.22)).toBeGreaterThan(gap(1));
  });
});
