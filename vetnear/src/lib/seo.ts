import { categoryMap } from "@/config/vertical";
import { VERTICAL } from "@/config/verticals/pet-care-kyiv";
import { confirmedAllDayHours } from "@/lib/distance";
import type { Place, PlaceCategory } from "./types";

export const SITE = {
  name: VERTICAL.productName,
  url:
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://vetnear.example.com",
  locale: "uk_UA",
  /** No social handle is claimed until one is registered (set NEXT_PUBLIC_TWITTER_HANDLE). */
  twitter: process.env.NEXT_PUBLIC_TWITTER_HANDLE?.trim() || undefined,
  /** Public contact for privacy / data requests. Set before launch. */
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "",
};

const SCHEMA_TYPES: Record<PlaceCategory, string> = categoryMap(
  VERTICAL,
  (c) => c.schemaType,
);

/** Map place categories to schema.org @type values (from the vertical config). */
export function schemaTypeFor(category: PlaceCategory): string {
  return SCHEMA_TYPES[category] ?? "LocalBusiness";
}

export function placeJsonLd(place: Place) {
  return {
    "@context": "https://schema.org",
    "@type": schemaTypeFor(place.category),
    name: place.name,
    description: place.description,
    telephone: place.phone,
    url: place.website,
    address: place.openSourceCheck?.outcome === "not_found" ? undefined : {
      "@type": "PostalAddress",
      streetAddress: place.address,
      addressLocality: VERTICAL.city.name,
      addressCountry: "UA",
    },
    geo: place.openSourceCheck?.outcome === "not_found" ? undefined : {
      "@type": "GeoCoordinates",
      latitude: place.latitude,
      longitude: place.longitude,
    },
    // A rating without a sourced review count is not an aggregate for SEO.
    aggregateRating: undefined,
    openingHours: confirmedAllDayHours(place) ? "Mo-Su 00:00-23:59" : undefined,
  };
}

export function itemListJsonLd(places: Place[], pageUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    url: pageUrl,
    numberOfItems: places.length,
    itemListElement: places.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      // Landing/district pages can outlive a 30-day phone check.
      item: { ...placeJsonLd(p), openingHours: undefined },
    })),
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE.name,
    url: SITE.url,
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE.url}/nearby?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}
