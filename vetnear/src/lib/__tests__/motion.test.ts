// Motion must never slow down help: urgent links cut, calm routes stay still,
// reduced motion turns everything off.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PAGE_TRANSITION, URGENT_TRANSITION, isCalmRoute } from "@/lib/motion";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

describe("motion system", () => {
  it("urgent navigation is a near-instant cut", () => {
    expect(PAGE_TRANSITION.urgent).toBe("page-cut");
    const css = read("src/app/motion.css");
    const cut = css.match(/::view-transition-new\(\.page-cut\)\s*\{[^}]*\}/)![0];
    expect(Number(cut.match(/(\d+)ms/)![1])).toBeLessThanOrEqual(100);
  });

  it("the primary emergency entrance requests a document; client-side alternatives use a near-instant cut", () => {
    expect(read("src/components/HomeHero.tsx")).toContain('<a href={URGENT_RESULTS_HREF}');
    for (const file of ["src/components/HeaderNav.tsx", "src/components/TabBar.tsx", "src/components/NeedRouter.tsx", "src/components/WelcomeGuide.tsx", "src/app/error.tsx", "src/app/not-found.tsx"]) {
      expect(read(file), file).toContain("URGENT_TRANSITION");
    }
    expect(URGENT_TRANSITION).toEqual(["urgent"]);
  });

  it("search, urgent help, clinic pages and found-pet passports stay calm", () => {
    for (const path of ["/nearby", "/emergency-vet-near-me", "/place/alden-vet", "/p/abcdefgh12345678", "/offline", "/lost-found"]) expect(isCalmRoute(path), path).toBe(true);
    for (const path of ["/", "/care", "/my-pets", "/kyiv-updates", "/placement", "/care/adoption"]) expect(isCalmRoute(path), path).toBe(false);
  });

  it("reduced motion switches off page transitions and the progress thread", () => {
    const css = read("src/app/motion.css");
    const reduced = css.slice(css.lastIndexOf("prefers-reduced-motion: reduce"));
    expect(reduced).toMatch(/::view-transition-group\(\*\)[\s\S]*animation: none !important/);
    expect(reduced).toContain(".nav-progress");
    // Decorative reveals and presses exist only under no-preference.
    expect(css).toMatch(/no-preference\)[\s\S]*\[data-reveal\]/);
  });

  it("printing shows every revealed element in its final state", () => {
    const css = read("src/app/motion.css");
    const print = css.slice(css.lastIndexOf("@media print"));
    expect(print).toMatch(/animation: none !important/);
    expect(print).toMatch(/\[data-reveal\][\s\S]*opacity: 1 !important/);
  });
});
