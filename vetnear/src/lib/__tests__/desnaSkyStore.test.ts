import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlaceActions } from "@/components/PlaceActions";
import { PlaceCard } from "@/components/PlaceCard";
import { PlaceCardStatic } from "@/components/PlaceCardStatic";
import { PLACES } from "@/lib/data/places";
import { DEFAULT_FILTERS, getRecommendedPlaces } from "@/lib/geo/ranking";

const place = PLACES.find((p) => p.slug === "pukhnasti-spravy-desna-sky")!;
const origin = { latitude: place.latitude, longitude: place.longitude };
const filters = { ...DEFAULT_FILTERS, category: "pet_store", district: "desnianskyi" } as const;

describe("Троєщина — магазин із невідомими контактами", () => {
  it("is discoverable near its address but never as open-now or emergency", () => {
    const search = (flags = {}) => getRecommendedPlaces(PLACES, origin, { pet: null, filters: { ...filters, ...flags } }).places.some((p) => p.id === place.id);
    expect(search()).toBe(true);
    expect(search({ openNow: true })).toBe(false);
    expect(search({ emergency: true })).toBe(false);
  });

  it("renders directions but no fake call or phone-verification actions on cards and sticky actions", () => {
    const nearby = renderToStaticMarkup(createElement(PlaceCard, { place: { ...place, distanceMeters: 0 } }));
    expect(nearby).toContain("Графік не підтверджено");
    for (const html of [
      nearby,
      renderToStaticMarkup(createElement(PlaceCardStatic, { place })),
      renderToStaticMarkup(createElement(PlaceActions, { place })),
    ]) {
      expect(html).not.toContain('href="tel:');
      expect(html).not.toContain("Підтверджено дзвінком");
      expect(html).toContain("https://www.google.com/maps/dir/");
    }
  });
});
