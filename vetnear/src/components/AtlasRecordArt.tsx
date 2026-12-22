import { AtlasGlyph, type GlyphName } from "@/components/icons/AtlasGlyphs";
import { glyphOf } from "@/components/icons/ServiceIcons";
import type { PlaceCategory } from "@/lib/types";

/** Small inline SVG for map pins built as HTML strings (Leaflet): the same silhouettes as the glyphs (1.68). */
const PIN_GLYPH: Partial<Record<GlyphName, string>> = {
  clinic: '<path fill="currentColor" d="M12.6 3.5h6.8c1 0 1.8.8 1.8 1.8v5.5h5.5c1 0 1.8.8 1.8 1.8v6.8c0 1-.8 1.8-1.8 1.8h-5.5v5.5c0 1-.8 1.8-1.8 1.8h-6.8c-1 0-1.8-.8-1.8-1.8v-5.5H5.3c-1 0-1.8-.8-1.8-1.8v-6.8c0-1 .8-1.8 1.8-1.8h5.5V5.3c0-1 .8-1.8 1.8-1.8z"/><g fill="var(--glyph-cut-on, #fffcf4)" stroke="none" transform="translate(16 15.2) scale(1.12)"><path d="M0 .9c1.9 0 4 2 4 3.9 0 1.3-1 2-2.2 2C1 6.8.7 6.5 0 6.5s-1 .3-1.8.3C-3 6.8-4 6.1-4 4.8-4 2.9-1.9.9 0 .9z"/><circle cx="-4.2" cy="-.3" r="1.45"/><circle cx="-1.6" cy="-2.9" r="1.55"/><circle cx="1.6" cy="-2.9" r="1.55"/><circle cx="4.2" cy="-.3" r="1.45"/></g>',
  emergency: '<circle cx="16" cy="16" r="11.5"/><path d="M16 10v12M10 16h12" stroke-width="2.6"/>',
  pharmacy: '<g transform="rotate(-45 14.5 17.5)"><path fill="currentColor" d="M14.5 11.3H8.2a6.2 6.2 0 0 0 0 12.4h6.3z"/><rect x="2" y="11.3" width="25" height="12.4" rx="6.2" stroke-width="2.4"/></g><path d="M25.6 19.8v8.4M21.4 24h8.4" stroke-width="3"/>',
  store: '<path d="M11 11.5V9a5 5 0 0 1 10 0v2.5" stroke-width="2.4"/><path fill="currentColor" d="M6.9 10.2h18.2c.9 0 1.7.7 1.8 1.6l1.3 14c.1 1.2-.8 2.2-2 2.2H5.8c-1.2 0-2.1-1-2-2.2l1.3-14c.1-.9.9-1.6 1.8-1.6z"/><path fill="var(--glyph-cut-on, #fffcf4)" stroke="none" d="M12.2 17.7h7.6a2 2 0 1 1 2.7 1.5 2 2 0 1 1-2.7 1.5h-7.6a2 2 0 1 1-2.7-1.5 2 2 0 1 1 2.7-1.5z"/>',
  grooming: '<circle cx="8.6" cy="24" r="3.7" stroke-width="2.6"/><circle cx="23.4" cy="24" r="3.7" stroke-width="2.6"/><path fill="currentColor" d="M10.2 21.6 21.2 4.4c.7-1.1 2.3-.5 2.2.8-.1 1.2-.4 2.2-1 3.1L12.5 23zM21.8 21.6 10.8 4.4c-.7-1.1-2.3-.5-2.2.8.1 1.2.4 2.2 1 3.1L19.5 23z"/>',
  boarding: '<path fill="currentColor" d="M14.7 7.3 4 15.9c-1.1.9-.5 2.7 1 2.7h1.2v7.8c0 1 .8 1.8 1.8 1.8h16c1 0 1.8-.8 1.8-1.8v-7.8H27c1.5 0 2.1-1.8 1-2.7L17.3 7.3a2.1 2.1 0 0 0-2.6 0z"/><path fill="var(--glyph-cut-on, #fffcf4)" stroke="none" d="M11.4 28.2v-5.6a4.6 4.6 0 0 1 9.2 0v5.6z"/>',
  shelter: '<path fill="currentColor" d="M16 28.3S3.5 21.2 3.5 12.4a6.9 6.9 0 0 1 12.5-4 6.9 6.9 0 0 1 12.5 4C28.5 21.2 16 28.3 16 28.3z"/><g fill="var(--glyph-cut-on, #fffcf4)" stroke="none" transform="translate(16 14.6) scale(1.05)"><path d="M0 .9c1.9 0 4 2 4 3.9 0 1.3-1 2-2.2 2C1 6.8.7 6.5 0 6.5s-1 .3-1.8.3C-3 6.8-4 6.1-4 4.8-4 2.9-1.9.9 0 .9z"/><circle cx="-4.2" cy="-.3" r="1.45"/><circle cx="-1.6" cy="-2.9" r="1.55"/><circle cx="1.6" cy="-2.9" r="1.55"/><circle cx="4.2" cy="-.3" r="1.45"/></g>',
};

/** The glyph for a place's category as SVG markup, for HTML-string map pins. */
export function serviceGlyphMarkup(category: PlaceCategory, size: number): string | null {
  const body = PIN_GLYPH[glyphOf(category)];
  if (!body) return null;
  return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function ServiceEngraving({ category }: { category: PlaceCategory }) {
  return <AtlasGlyph name={glyphOf(category)} />;
}

export function AtlasActionIcon({ name }: { name: "phone" | "route" }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === "phone" ? <path d="m7.9 3.6 2 4.3c.2.5.1 1-.3 1.4l-1.8 1.6a15.3 15.3 0 0 0 5.2 5.3l1.7-1.9c.3-.4.9-.5 1.3-.3l4.4 2c.5.2.8.8.7 1.3l-.6 3.1c-.1.6-.6 1-1.2 1C10.6 21.4 2.6 13.4 2.6 4.8c0-.6.5-1.2 1.1-1.3l2.9-.6c.6-.1 1.1.2 1.3.7Z"/>
        : <path d="m21 3-7.3 18-3.2-7.5L3 10.3 21 3ZM10.5 13.5l6-6" />}
    </svg>
  );
}
