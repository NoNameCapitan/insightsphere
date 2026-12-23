// 1.66: every picture is drawn in code. The brand mark and wordmark, the home
// plate of Kyiv placed by real coordinates, the atlas glyphs that act out
// their trade, the inset plates, and the relief map's focus.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HandAndPaw } from "@/components/HandAndPaw";
import { KyivPlate } from "@/components/KyivPlate";
import { ServiceIcon } from "@/components/ServiceIcon";
import { BrandMark, Wordmark } from "@/components/brand/Brand";
import { markPoints } from "@/components/brand/mark";
import { cameraMatrix, worldOf } from "@/components/relief/reliefScene";
import { PLACES } from "@/lib/data/places";
import { DISTRICT_SHAPES, KYIV_MAP_VIEWBOX } from "@/lib/geo/kyivDistrictShapes";
import { projectKyiv, traceDnipro } from "@/lib/geo/kyivPlate";
import { insideRings, parseRings } from "@/lib/geo/kyivRelief";
import { project } from "@/lib/geo/mat4";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : sources(path);
    return /\.(tsx?|css)$/.test(name) ? [path] : [];
  });
}

describe("brand (1.66)", () => {
  it("draws a compass whose four points make a cross, north first", () => {
    const points = markPoints();
    expect(points).toHaveLength(4);
    expect(points.map((p) => p.north)).toEqual([true, false, false, false]);
    const html = renderToStaticMarkup(createElement(BrandMark, { size: 32 }));
    expect(html).toContain('aria-hidden="true"');
    expect(html.match(/<path /g)).toHaveLength(8);
  });

  it("names the product Ветнір everywhere it shows its name", () => {
    expect(renderToStaticMarkup(createElement(Wordmark, { title: "Ветнір" }))).toContain('aria-label="Ветнір"');
    expect(read("src/app/icon.svg")).toContain("Ветнір");
    for (const file of ["src/app/layout.tsx", "src/components/SiteDrawer.tsx", "src/lib/i18n.ts", "src/config/verticals/pet-care-kyiv.ts"]) {
      expect(read(file), file).not.toMatch(/«Поруч»|>Поруч<|"Поруч"/);
    }
  });

  // 1.69: public/props holds renders of our own 3D models (scripts/props/props.py), not generated pictures.
  it("ships no generated raster art in the interface", () => {
    const offenders = sources(join(process.cwd(), "src")).filter((file) => /["'(]\/(atlas|visuals)\//.test(readFileSync(file, "utf8")));
    expect(offenders).toEqual([]);
  });
});

describe("the home plate of Kyiv", () => {
  it("places listed Kyiv places inside their own district", () => {
    const kyiv = PLACES.filter((p) => p.district);
    const inside = kyiv.filter((p) => {
      const { x, y } = projectKyiv(p.latitude, p.longitude);
      return insideRings(parseRings(DISTRICT_SHAPES[p.district!].path), x, y);
    });
    // A handful sit on a district border in the simplified outlines.
    expect(inside.length / kyiv.length).toBeGreaterThan(0.9);
  });

  it("traces the Dnipro north to south through the middle of the city", () => {
    const line = traceDnipro();
    expect(line.length).toBeGreaterThan(20);
    for (let i = 1; i < line.length; i++) expect(line[i][1]).toBeGreaterThanOrEqual(line[i - 1][1] - 1e-9);
    const mid = line[Math.floor(line.length / 2)];
    expect(mid[0]).toBeGreaterThan(KYIV_MAP_VIEWBOX.width * 0.35);
    expect(mid[0]).toBeLessThan(KYIV_MAP_VIEWBOX.width * 0.75);
  });

  it("is one link to the map, with a text alternative and no raster", () => {
    const html = renderToStaticMarkup(createElement(KyivPlate));
    expect(html).toContain('href="/map?city=kyiv"');
    expect(html).toMatch(/aria-label="Відкрити мапу Києва: \d+ /);
    expect(html).not.toContain("<img");
  });
});

describe("the safe way", () => {
  it("is a drawn route from you past a shelter to a clinic", () => {
    const html = renderToStaticMarkup(createElement(HandAndPaw));
    expect(html).toContain('data-glyph="bomb-shelter"');
    expect(html).toContain('data-glyph="clinic"');
    expect(html).not.toContain("<img");
  });
});

describe("service icons", () => {
  it("act out their own trade with their own moving part", () => {
    const parts = { clinic: "glyph__cross", pharmacy: "glyph__capsule", store: "glyph__kibble", grooming: "glyph__blade", boarding: "glyph__lamp" } as const;
    for (const [icon, part] of Object.entries(parts)) {
      const html = renderToStaticMarkup(createElement(ServiceIcon, { icon: icon as keyof typeof parts }));
      expect(html, icon).toContain(`data-icon="${icon}"`);
      expect(html, icon).toContain("data-icon-managed");
      expect(html, icon).toContain(part);
      expect(html, icon).not.toContain("<img");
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
