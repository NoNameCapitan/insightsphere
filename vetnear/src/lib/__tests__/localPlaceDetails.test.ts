import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlaceCard } from "@/components/PlaceCard";
import { makePlace } from "./fixtures";

const local = {
  ...makePlace({ id: "local-record", slug: "local-record", phone: undefined,
    description: "Архівний опис", services: ["Догляд", "Купання", "Гігієна", "Стрижка"] }),
  distanceMeters: null,
};

describe("place profile actions", () => {
  it("reveals all local details without inventing a public permalink or a phone", () => {
    const markup = renderToStaticMarkup(createElement(PlaceCard, { place: local, publicSlug: null }));
    expect(markup).toContain("Деталі локального запису");
    expect(markup).toContain("Архівний опис");
    expect(markup).toContain("Стрижка");
    expect(markup).toContain("https://www.google.com/maps/dir/");
    expect(markup).not.toContain('href="/place/');
    expect(markup).not.toContain('href="tel:');
  });
  it("links the real canonical slug when a locally known id also has a public profile", () => {
    const markup = renderToStaticMarkup(createElement(PlaceCard, { place: local, publicSlug: "official-profile" }));
    expect(markup).toContain('href="/place/official-profile"');
    expect(markup).not.toContain('href="/place/local-record"');
    expect(markup).not.toContain("Деталі локального запису");
  });
});
