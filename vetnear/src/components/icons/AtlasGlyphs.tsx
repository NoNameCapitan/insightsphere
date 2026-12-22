// Atlas glyphs (1.66): one line-icon family, drawn on a 32-unit grid with the
// same pen as the map — round ends, one weight, an object set on a short
// ground rule, and a single ochre detail (--glyph-accent, the brand's north).
// 1.68: the services are solid silhouettes, the tools and records stay lines.
// They replace the raster engravings and the clay tiles: crisp at any size,
// in both themes, and their parts can move (see ServiceIcon).
import type { ReactNode } from "react";

export type GlyphName =
  | "clinic" | "pharmacy" | "store" | "grooming" | "boarding" | "shelter" | "emergency"
  | "training" | "walking" | "friendly" | "all"
  | "bomb-shelter" | "alert" | "location" | "phone" | "route" | "shield" | "verified"
  | "vaccine" | "treatment" | "visit" | "weight" | "document" | "reminder" | "microchip" | "pet";

const ground = <path className="glyph__ground" d="M8.5 29.5h15" />;

/** A paw print: cut out of a silhouette, or solid on its own. */
function Paw({ x, y, s, solid = false }: { x: number; y: number; s: number; solid?: boolean }) {
  return (
    <g className={solid ? "glyph__solid" : "glyph__cut"} transform={`translate(${x} ${y}) scale(${s})`} stroke="none">
      <path d="M0 .9c1.900 0 4 2 4 3.900 0 1.300-1 2-2.200 2C1 6.800.700 6.500 0 6.500s-1 .3-1.800.3C-3 6.800-4 6.100-4 4.800-4 2.900-1.900.9 0 .9z" />
      <ellipse cx="-4.200" cy="-.3" rx="1.250" ry="1.650" transform="rotate(-24 -4.200 -.3)" />
      <ellipse cx="-1.600" cy="-2.900" rx="1.300" ry="1.800" transform="rotate(-8 -1.600 -2.900)" />
      <ellipse cx="1.600" cy="-2.900" rx="1.300" ry="1.800" transform="rotate(8 1.600 -2.900)" />
      <ellipse cx="4.200" cy="-.3" rx="1.250" ry="1.650" transform="rotate(24 4.200 -.3)" />
    </g>
  );
}

const GLYPHS: Record<GlyphName, ReactNode> = {
  // ── Services (1.68): one solid silhouette each, so a kind is told apart by
  // its outline alone at 18 px on a map pin — a cross, a capsule, a bag,
  // scissors, a kennel, a heart. Cut-outs take the colour behind the glyph.
  clinic: (
    <g className="glyph__cross">
      <path className="glyph__solid" d="M12.6 3.5h6.8c1 0 1.8.8 1.8 1.8v5.5h5.5c1 0 1.8.8 1.8 1.8v6.8c0 1-.8 1.8-1.8 1.8h-5.5v5.5c0 1-.8 1.8-1.8 1.8h-6.8c-1 0-1.8-.8-1.8-1.8v-5.5H5.3c-1 0-1.8-.8-1.8-1.8v-6.8c0-1 .8-1.8 1.8-1.8h5.5V5.3c0-1 .8-1.8 1.8-1.8z" />
      <Paw x={16} y={15.2} s={1.12} />
    </g>
  ),
  pharmacy: (
    <>
      <g className="glyph__capsule">
        <g transform="rotate(-45 14.5 17.5)">
          <path className="glyph__solid" d="M14.5 11.3H8.2a6.2 6.2 0 0 0 0 12.4h6.3z" />
          <rect x="2" y="11.3" width="25" height="12.4" rx="6.2" strokeWidth="2.4" />
        </g>
      </g>
      <path className="glyph__accent" d="M25.6 19.8v8.4M21.4 24h8.4" strokeWidth="3" />
    </>
  ),
  store: (
    <>
      <path d="M11 11.5V9a5 5 0 0 1 10 0v2.5" strokeWidth="2.4" />
      <path className="glyph__solid" d="M6.9 10.2h18.2c.9 0 1.7.7 1.8 1.6l1.3 14c.1 1.2-.8 2.2-2 2.2H5.8c-1.2 0-2.1-1-2-2.2l1.3-14c.1-.9.9-1.6 1.8-1.6z" />
      <g className="glyph__kibble">
        <path className="glyph__cut" d="M12.2 17.7h7.6a2 2 0 1 1 2.7 1.5 2 2 0 1 1-2.7 1.5h-7.6a2 2 0 1 1-2.7-1.5 2 2 0 1 1 2.7-1.5z" />
      </g>
    </>
  ),
  grooming: (
    <>
      <circle cx="8.6" cy="24" r="3.7" strokeWidth="2.6" />
      <circle cx="23.4" cy="24" r="3.7" strokeWidth="2.6" />
      <path className="glyph__blade glyph__blade--a glyph__solid" d="M10.2 21.6 21.2 4.4c.7-1.1 2.3-.5 2.2.8-.1 1.2-.4 2.2-1 3.1L12.5 23z" />
      <path className="glyph__blade glyph__blade--b glyph__solid" d="M21.8 21.6 10.8 4.4c-.7-1.1-2.3-.5-2.2.8.1 1.2.4 2.2 1 3.1L19.5 23z" />
      <circle className="glyph__fill" cx="16" cy="15.9" r="1.7" />
    </>
  ),
  boarding: (
    <>
      <path className="glyph__solid" d="M14.7 7.3 4 15.9c-1.1.9-.5 2.7 1 2.7h1.2v7.8c0 1 .8 1.8 1.8 1.8h16c1 0 1.8-.8 1.8-1.8v-7.8H27c1.5 0 2.1-1.8 1-2.7L17.3 7.3a2.1 2.1 0 0 0-2.6 0z" />
      <path className="glyph__cut" d="M11.4 28.2v-5.6a4.6 4.6 0 0 1 9.2 0v5.6z" />
      <path className="glyph__lamp" d="M11.4 28.2v-5.6a4.6 4.6 0 0 1 9.2 0v5.6z" stroke="none" />
      <path className="glyph__fill glyph__moon" d="M26.3 1.9a3.9 3.9 0 1 0 4.2 5.5 3.2 3.2 0 0 1-4.2-5.5z" stroke="none" />
    </>
  ),
  shelter: (
    <>
      <path className="glyph__solid" d="M16 28.3S3.5 21.2 3.5 12.4a6.9 6.9 0 0 1 12.5-4 6.9 6.9 0 0 1 12.5 4C28.5 21.2 16 28.3 16 28.3z" />
      <Paw x={16} y={14.6} s={1.05} />
    </>
  ),
  training: (
    <>
      <path className="glyph__solid" d="M4.2 12.2a3.7 3.7 0 0 1 6.3-2.6 3.7 3.7 0 0 1 1 3.2h9a3.7 3.7 0 1 1 6.3 3.2 3.7 3.7 0 1 1-6.3 3.2h-9A3.7 3.7 0 1 1 5.2 16a3.7 3.7 0 0 1-1-3.8z" />
    </>
  ),
  walking: (
    <>
      <Paw x={10.5} y={20} s={1.25} solid />
      <Paw x={22} y={10} s={1.05} solid />
    </>
  ),
  friendly: (
    <>
      <path d="M23.5 12h1.7a3.8 3.8 0 0 1 0 7.6h-2" strokeWidth="2.4" />
      <path className="glyph__solid" d="M5 9.5h18.5v10.2a6 6 0 0 1-6 6H11a6 6 0 0 1-6-6z" />
      <Paw x={14.2} y={15.8} s={.95} />
      <path d="M5.5 28.7h17.5" strokeWidth="2" />
    </>
  ),
  all: (
    <>
      <rect className="glyph__solid" x="4.5" y="4.5" width="10" height="10" rx="3" />
      <circle className="glyph__solid" cx="22.5" cy="9.5" r="5" />
      <circle className="glyph__solid" cx="9.5" cy="22.5" r="5" />
      <rect className="glyph__accent glyph__fill" x="18.5" y="18.5" width="8" height="8" rx="2.5" />
    </>
  ),
  emergency: (
    <>
      <circle cx="16" cy="16" r="11.5" />
      <path className="glyph__urgent" d="M16 10v12M10 16h12" strokeWidth="2.6" />
    </>
  ),
  "bomb-shelter": (
    <>
      <path d="M4.5 26.5h23" />
      <path d="M8.5 26.5V14.5a7.5 7.5 0 0 1 15 0v12" />
      <path className="glyph__accent" d="M11.5 26.5V24h3v-2.5h3V19h3" />
    </>
  ),
  alert: (
    <>
      <path d="M16 4.8 28 26H4z" />
      <path className="glyph__accent" d="M16 12v7" strokeWidth="2.3" />
      <circle className="glyph__fill" cx="16" cy="22.4" r="1.3" stroke="none" />
    </>
  ),
  location: (
    <>
      <path d="M16 28s9-9.6 9-16a9 9 0 1 0-18 0c0 6.4 9 16 9 16z" />
      <circle className="glyph__fill" cx="16" cy="12" r="3.2" />
    </>
  ),
  phone: (
    <path d="m10.5 4.8 2.6 5.6c.3.6.1 1.3-.4 1.8l-2.3 2.1a20 20 0 0 0 6.8 6.9l2.2-2.5c.4-.5 1.2-.6 1.7-.4l5.7 2.6c.7.3 1 1 .9 1.7l-.8 4c-.1.8-.8 1.3-1.6 1.3C14 27.9 4.1 18 4.1 6.6c0-.8.5-1.4 1.3-1.6l3.6-.8c.7-.2 1.2.1 1.5.6z" />
  ),
  route: (
    <>
      <path d="M27.5 4.5 18 27.5l-4.2-9.6-9.3-4.3z" />
      <path className="glyph__accent" d="m13.8 17.9 7.6-7.6" />
    </>
  ),
  shield: (
    <>
      <path d="M16 3.8 26 7.6v7.6c0 6.3-4.3 10.8-10 13-5.7-2.2-10-6.7-10-13V7.6z" />
      <path className="glyph__accent" d="m11.4 15.8 3.3 3.3 6-6.4" />
    </>
  ),
  verified: (
    <>
      <circle cx="16" cy="16" r="11.5" />
      <path className="glyph__accent" d="m10.8 16.3 3.6 3.6 7-7.4" strokeWidth="2.2" />
    </>
  ),
  vaccine: (
    <>
      <g transform="rotate(-45 16 16)">
        <path className="glyph__fill" d="M10 13.6h5.4v4.8H10z" stroke="none" />
        <rect x="9" y="12.8" width="13" height="6.4" rx="1.2" />
        <path d="M22 16h6.5M5.2 12.4v7.2M5.2 16H9M13 12.8v2.3M16.4 12.8v2.3M19.8 12.8v2.3" />
      </g>
      {ground}
    </>
  ),
  treatment: (
    <>
      <rect x="5.5" y="8.5" width="21" height="15" rx="3" />
      <circle cx="11.2" cy="13.2" r="2.1" />
      <circle cx="20.8" cy="13.2" r="2.1" />
      <circle className="glyph__fill" cx="11.2" cy="18.8" r="2.1" />
      <circle cx="20.8" cy="18.8" r="2.1" />
      {ground}
    </>
  ),
  visit: (
    <>
      <path d="M8.5 4.5v7.2a5.5 5.5 0 0 0 11 0V4.5" />
      <path d="M6.8 4.5h3.4M17.8 4.5h3.4" />
      <path d="M14 17.2v3.3a5.6 5.6 0 0 0 11.2 0v-2.2" />
      <circle className="glyph__fill" cx="25.2" cy="15.6" r="2.6" />
    </>
  ),
  weight: (
    <>
      <path d="M5.5 26.5 8 12.5h16l2.5 14z" />
      <path d="M11.4 19.2a4.6 4.6 0 0 1 9.2 0" />
      <path className="glyph__accent" d="m16 19.2 2.6-2.8" />
      {ground}
    </>
  ),
  document: (
    <>
      <path d="M8.5 3.5h10.5l5.5 5.5v18.5h-16z" />
      <path className="glyph__fill" d="M19 3.5V9h5.5z" />
      <path d="M12 14.5h8.5M12 18.5h8.5M12 22.5h5" />
    </>
  ),
  reminder: (
    <>
      <path d="M9.4 21.2v-6a6.6 6.6 0 0 1 13.2 0v6l2.2 2.6H7.2z" />
      <path d="M13.8 26.6a2.3 2.3 0 0 0 4.4 0" />
      <circle className="glyph__fill" cx="16" cy="6.2" r="1.5" />
    </>
  ),
  microchip: (
    <>
      <rect x="9" y="9" width="14" height="14" rx="2" />
      <rect className="glyph__fill" x="13" y="13" width="6" height="6" rx="1" />
      <path d="M12.5 9V5.5M16 9V5.5M19.5 9V5.5M12.5 26.5V23M16 26.5V23M19.5 26.5V23M9 12.5H5.5M9 16H5.5M9 19.5H5.5M26.5 12.5H23M26.5 16H23M26.5 19.5H23" />
    </>
  ),
  pet: (
    <>
      <circle className="glyph__fill" cx="16" cy="20.6" r="4.6" />
      <circle cx="8.8" cy="14.2" r="2.4" />
      <circle cx="13.2" cy="8.8" r="2.4" />
      <circle cx="18.8" cy="8.8" r="2.4" />
      <circle cx="23.2" cy="14.2" r="2.4" />
    </>
  ),
};

export function AtlasGlyph({ name, className }: { name: GlyphName; className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className ? `glyph ${className}` : "glyph"}
      data-glyph={name}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {GLYPHS[name]}
    </svg>
  );
}
