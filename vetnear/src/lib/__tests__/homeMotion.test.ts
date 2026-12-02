// The home page's new pieces: the folded news band and the trust seal.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { PLACES } from "@/lib/data/places";
import { KYIV_OPERATIONAL_UPDATES } from "@/lib/data/kyivUpdates";

describe("news & events band", () => {
  it("is folded by default: one toggle, content inert until opened", async () => {
    const { NewsBand } = await import("@/components/NewsBand");
    const html = renderToStaticMarkup(createElement(NewsBand));
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("Новини та події");
    expect(html).toContain('data-open="false"');
    const css = (await import("node:fs")).readFileSync("src/components/NewsBand.module.css", "utf8");
    expect(css).toMatch(/\.inner \{[^}]*visibility: hidden/);
    expect(css).toMatch(/data-open="true"\] \.inner \{[^}]*visibility: visible/);
    // The offline/server shell must not announce historical dispatches as current.
    for (const item of KYIV_OPERATIONAL_UPDATES) expect(html).not.toContain(item.title);
    expect(html).toContain('href="/kyiv-updates"');
    expect(html).toContain("Звірено з джерелами");
  });
});

describe("trust seal", () => {
  it("claims exactly what the data holds", async () => {
    const { TrustSeal } = await import("@/components/TrustSeal");
    const html = renderToStaticMarkup(createElement(TrustSeal));
    const publicPlaces = PLACES.filter(isSearchablePublicPlace);
    const verified = publicPlaces.filter((p) => p.verificationStatus === "verified").length;
    expect(html).toContain(`${verified} із ${publicPlaces.length} місць`);
    expect(html).toContain('href="#how-we-check"');
  });
});
