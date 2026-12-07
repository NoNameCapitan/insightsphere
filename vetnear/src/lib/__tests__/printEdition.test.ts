// 1.63, "one block, two inks; the number is the button": what the edition promises.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CallTicket } from "@/components/CallTicket";
import { PlaceCardStatic } from "@/components/PlaceCardStatic";
import { PLACES } from "@/lib/data/places";
import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { localPhone, sharedNumbers } from "@/lib/phone";
import { printedCount } from "@/lib/places/paging";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

describe("the number is the button", () => {
  it("prints a Ukrainian number the way it is read aloud, and never guesses", () => {
    expect(localPhone("+380975639279")).toBe("097 563 92 79");
    expect(localPhone("+380800351088")).toBe("0 800 351 088");
    expect(localPhone("(044) 123-45-67")).toBe("044 123 45 67");
    for (const other of ["103", "+48 22 123 45 67", "+38097563927"]) expect(localPhone(other)).toBe(other);
  });

  it("counts the branches that answer on one hotline", () => {
    const shared = sharedNumbers([{ phone: "1" }, { phone: "2" }, { phone: "1" }, {}]);
    expect([shared.get("1"), shared.get("2"), shared.size]).toEqual([2, 1, 2]);
  });

  it("shows the number it dials; only a confirmed intake gets the red stub", () => {
    const place = { id: "a", name: "Клініка", phone: "+380975639279" };
    const plain = renderToStaticMarkup(createElement(CallTicket, { place }));
    expect(plain).toContain('href="tel:+380975639279"');
    expect(plain).toContain(">097 563 92 79<");
    expect(plain).not.toContain("data-confirmed");
    expect(renderToStaticMarkup(createElement(CallTicket, { place, confirmed: true }))).toContain('data-confirmed="true"');
  });

  it("prints the number on every static card too", () => {
    const place = PLACES.find((p) => isSearchablePublicPlace(p) && p.phone)!;
    expect(renderToStaticMarkup(createElement(PlaceCardStatic, { place }))).toContain(`>${localPhone(place.phone!)}<`);
  });
});

describe("a long list is printed by the page", () => {
  it("whole pages, and always the record someone came back to", () => {
    expect(printedCount(20, -1, 20)).toBe(20);
    expect(printedCount(20, 19, 20)).toBe(20);
    expect(printedCount(20, 20, 20)).toBe(40);
    expect(printedCount(60, 5, 20)).toBe(60);
  });
});

describe("one block, two inks", () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const theme = read("src/app/theme.css");
  const night = theme.indexOf('html[data-theme="dark"] {');
  const token = (css: string, name: string) => css.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))![1];

  it.each([["day", theme.slice(0, night)], ["night", theme.slice(night)]])("the headline and the urgent button are readable on the %s print", (_, css) => {
    expect(contrast(token(css, "atlas-print"), token(css, "atlas-print-ink"))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token(css, "atlas-urgent"), "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });

  it("the night page and the night plate are the same pine", () => {
    const field = token(theme.slice(night), "atlas-print");
    const rgb = [1, 3, 5].map((i) => parseInt(field.slice(i, i + 2), 16)).join(", ");
    expect(read("scripts/atlas-prints.py")).toContain(`NIGHT = np.array([[${rgb}]`);
  });
});

it("a map pin carries its own picture size: Leaflet resets the width of every image in the marker pane", () => {
  expect(read("src/components/MapView.tsx")).toMatch(/<img src="\$\{art\}"[^>]*style="[^"]*width:\$\{imageSize\}px;height:\$\{imageSize\}px/);
});

it("the questionnaire sends an urgent case to the list with numbers, not to the filter that is empty until a clinic confirms", () => {
  const source = read("src/components/Questionnaire.tsx");
  expect(source).toContain("if (reco.emergencyFirst) { router.push(URGENT_RESULTS_HREF); return; }");
  expect(source).not.toContain('"emergency", "1"');
});
