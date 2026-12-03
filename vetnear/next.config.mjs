import path from "node:path";

const STANDALONE = process.env.NEXT_OUTPUT === "standalone";
const isProd = process.env.NODE_ENV === "production";

// Content-Security-Policy.
// Notes on relaxed directives (documented in SECURITY.md):
// - 'unsafe-inline' (script/style): Next.js injects inline bootstrap scripts and
//   Leaflet injects inline styles; without a nonce pipeline these are required.
// - 'unsafe-eval' (dev only): React Fast Refresh needs it in development.
// - img-src https: and connect-src https:: required for OpenStreetMap raster
//   tiles + OSRM routing + Nominatim geocoding (all third-party HTTPS hosts).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  // v1.26: explicit allowlists instead of blanket `https:` so an injected
  // script cannot exfiltrate data to an arbitrary host.
  "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://tile.openstreetmap.org",
  // 1.60.1: the three Overpass servers (OSM_ENDPOINTS in src/lib/cities/osm.ts), asked by the
  // reader's browser only after they press «Завантажити напряму з OpenStreetMap».
  "connect-src 'self' https://nominatim.openstreetmap.org https://router.project-osrm.org https://*.tile.openstreetmap.org https://overpass-api.de https://overpass.private.coffee https://overpass.kumi.systems",
  "frame-src 'none'",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(self), payment=()",
  },
  { key: "Content-Security-Policy", value: csp },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  // HSTS only in production (HTTPS). Harmless to send; gated to avoid local HTTP pain.
  ...(isProd
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false, // do not advertise the framework

  // No next/image optimizer — plain <img>/Leaflet only.
  images: { remotePatterns: [], unoptimized: true, qualities: [75, 92] },

  // Build worker pool capped to 1 (memory/IPC) for constrained CI.
  experimental: { cpus: 1 },

  // 1.52: demo surfaces retired. /pet-scan analysed nothing; /products-nearby
  // showed invented prices and stock at real shops. Old links land somewhere useful.
  async redirects() {
    return [
      { source: "/pet-scan", destination: "/care", permanent: true },
      { source: "/products-nearby", destination: "/nearby?category=pet_store", permanent: true },
      { source: "/city/kyiv/shelters", destination: "/care/adoption", permanent: true },
    ];
  },

  async headers() {
    const privateHeaders = [
      { key: "Cache-Control", value: "no-store" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ];
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      // Internal tools must never be cached by proxies or indexed.
      { source: "/admin/:path*", headers: privateHeaders },
      { source: "/partner/:path*", headers: privateHeaders },
      { source: "/api/admin/:path*", headers: privateHeaders },
      { source: "/api/partner/:path*", headers: privateHeaders },
      // Account area and its APIs carry personal data: never cache or index.
      { source: "/auth/:path*", headers: privateHeaders },
      { source: "/account/:path*", headers: privateHeaders },
      { source: "/my-pets/:path*", headers: privateHeaders },
      { source: "/api/auth/:path*", headers: privateHeaders },
      { source: "/api/pets/:path*", headers: privateHeaders },
      { source: "/api/account", headers: privateHeaders },
      { source: "/api/invites", headers: privateHeaders },
      // Invitation links and public passports: the URL itself is the secret,
      // so it never leaves in a Referer, and nothing is kept once revoked.
      { source: "/share/:path*", headers: [...privateHeaders, { key: "Referrer-Policy", value: "no-referrer" }] },
      { source: "/p/:path*", headers: [...privateHeaders, { key: "Referrer-Policy", value: "no-referrer" }] },
    ];
  },

  ...(STANDALONE
    ? { output: "standalone", outputFileTracingRoot: path.join(import.meta.dirname) }
    : {}),
};

export default nextConfig;
