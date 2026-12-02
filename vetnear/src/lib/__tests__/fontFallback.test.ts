// Text must not jump when the web fonts arrive: every stack that names Manrope
// or Source Serif 4 lists its metric-matched local fallback right after it.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const walk = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : [path];
});

describe("font fallbacks (layout shift)", () => {
  const globals = readFileSync("src/app/globals.css", "utf8");

  it("declares metric-matched fallback faces", () => {
    for (const family of ["Manrope Fallback", "Source Serif Fallback"]) {
      const face = globals.match(new RegExp(`@font-face \\{[^}]*font-family: "${family}"[^}]*\\}`))?.[0];
      expect(face, family).toBeTruthy();
      expect(face).toMatch(/src: local\(/);
      expect(face).toMatch(/ascent-override: [\d.]+%/);
      expect(face).toMatch(/descent-override: [\d.]+%/);
    }
  });

  it("puts the fallback right after the web font in every stack", () => {
    const files = [...walk("src").filter((f) => f.endsWith(".css")), "tailwind.config.ts"];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      expect(source.match(/["']Manrope Variable["'](?!["']?,\s*["']{1,2}Manrope Fallback)/g), file).toBeNull();
      expect(source.match(/"Source Serif 4 Variable"(?!,\s*"Source Serif Fallback")/g), file).toBeNull();
    }
  });
});
