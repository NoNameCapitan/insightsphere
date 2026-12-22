import { AtlasGlyph, type GlyphName } from "@/components/icons/AtlasGlyphs";
import type { PlaceCategory } from "@/lib/types";

const SERVICE_GLYPH: Partial<Record<PlaceCategory, GlyphName>> = {
  veterinary_clinic: "clinic",
  emergency_vet: "emergency",
  vet_pharmacy: "pharmacy",
  pet_store: "store",
  grooming: "grooming",
  pet_boarding: "boarding",
  shelter: "shelter",
};

/** Small inline SVG for map pins built as HTML strings (Leaflet). Same pen as the glyphs. */
const PIN_GLYPH: Partial<Record<GlyphName, string>> = {
  clinic: '<rect x="4.5" y="11" width="23" height="15.5" rx="3"/><path d="M12 11V8.2c0-.94.76-1.7 1.7-1.7h4.6c.94 0 1.7.76 1.7 1.7V11"/><path d="M16 14.6v8M12 18.6h8" stroke-width="2.4"/>',
  emergency: '<circle cx="16" cy="16" r="11.5"/><path d="M16 10v12M10 16h12" stroke-width="2.6"/>',
  pharmacy: '<path d="M7.5 10.5h11v14.8c0 1.2-1 2.2-2.2 2.2H9.7c-1.2 0-2.2-1-2.2-2.2z"/><rect x="6.5" y="5.5" width="13" height="5" rx="1.2"/><path d="M13 15.2v6.4M9.8 18.4h6.4"/>',
  store: '<path d="M4.5 17.5h23"/><path d="M6.5 17.5 8.6 24c.3 1.1 1.3 1.9 2.4 1.9h10c1.1 0 2.1-.8 2.4-1.9l2.1-6.5"/><circle cx="11.6" cy="14.3" r="1.6"/><circle cx="16.2" cy="12.6" r="1.7"/><circle cx="20.8" cy="14.4" r="1.6"/>',
  grooming: '<circle cx="7.8" cy="9.4" r="3.4"/><circle cx="7.8" cy="22.6" r="3.4"/><path d="M10.6 11.4 27 24.6M10.6 20.6 27 7.4"/>',
  boarding: '<path d="M4.5 15 16 6l11.5 9"/><path d="M7.5 13v13.5h17V13"/><path d="M12.8 26.5v-5.3a3.2 3.2 0 0 1 6.4 0v5.3"/>',
  shelter: '<path d="M4.5 15 16 6l11.5 9"/><path d="M7.5 13v13.5h17V13"/><path d="M16 24s-4.5-2.7-4.5-5.7a2.35 2.35 0 0 1 4.5-1 2.35 2.35 0 0 1 4.5 1c0 3-4.5 5.7-4.5 5.7z"/>',
};

/** The glyph for a place's category as SVG markup, for HTML-string map pins. */
export function serviceGlyphMarkup(category: PlaceCategory, size: number): string | null {
  const name = SERVICE_GLYPH[category];
  const body = name ? PIN_GLYPH[name] : undefined;
  if (!body) return null;
  return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function ServiceEngraving({ category }: { category: PlaceCategory }) {
  const glyph = SERVICE_GLYPH[category];
  if (glyph) return <AtlasGlyph name={glyph} />;
  return <AtlasGlyph name="location" />;
}

export function AtlasActionIcon({ name }: { name: "phone" | "route" }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === "phone" ? <path d="m7.9 3.6 2 4.3c.2.5.1 1-.3 1.4l-1.8 1.6a15.3 15.3 0 0 0 5.2 5.3l1.7-1.9c.3-.4.9-.5 1.3-.3l4.4 2c.5.2.8.8.7 1.3l-.6 3.1c-.1.6-.6 1-1.2 1C10.6 21.4 2.6 13.4 2.6 4.8c0-.6.5-1.2 1.1-1.3l2.9-.6c.6-.1 1.1.2 1.3.7Z"/>
        : <path d="m21 3-7.3 18-3.2-7.5L3 10.3 21 3ZM10.5 13.5l6-6" />}
    </svg>
  );
}
