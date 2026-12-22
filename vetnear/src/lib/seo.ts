import { categoryMap } from "@/config/vertical";
import { VERTICAL } from "@/config/verticals/pet-care-kyiv";
import { confirmedAllDayHours } from "@/lib/distance";
import type { Place, PlaceCategory } from "./types";

/**
 * The site's own address for canonical links, link previews, the sitemap and
 * sign-in redirects. An explicit setting wins; on Vercel the project's
 * production domain is used, so previews and shared links never point at the
 * placeholder (1.67).
 */
export function siteUrl(env: Record<string, string | undefined>): string {
  const own = env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (own) return own;
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL?.trim().replace(/\/$/, "");
  return vercel ? `https://${vercel}` : "https://vetnear.example.com";
}

export const SITE = {
  name: VERTICAL.productName,
  // Named one by one: Next inlines only literal process.env.NAME reads.
  url: siteUrl({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
  }),
  locale: "uk_UA",
  /** No social handle is claimed until one is registered (set NEXT_PUBLIC_TWITTER_HANDLE). */
  twitter: process.env.NEXT_PUBLIC_TWITTER_HANDLE?.trim() || undefined,
  /** Public contact for privacy / data requests. Set before launch. */
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "",
};

/** The preview picture. A page's own `openGraph` replaces the layout's whole object, so each page spreads this in. */
export const OG_BASE = {
  type: "website" as const,
  siteName: SITE.name,
  locale: SITE.locale,
  images: [{ url: "/og.png", width: 1200, height: 630, alt: SITE.name }],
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
