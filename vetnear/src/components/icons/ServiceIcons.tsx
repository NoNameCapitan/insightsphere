import { AtlasGlyph, type GlyphName } from "@/components/icons/AtlasGlyphs";
import type { PlaceCategory } from "@/lib/types";

// Icons by meaning (1.68): every place category and record has one atlas glyph,
// the same on a map pin, a chip, a card and in the menu.
type IconProps = { className?: string };

export type TileIconName = GlyphName;

export function TileIcon({ name, className }: IconProps & { name: TileIconName }) {
  return <AtlasGlyph name={name} className={`icon-raster ${className ?? ""}`} />;
}

const CATEGORY_GLYPHS: Record<PlaceCategory, GlyphName> = {
  veterinary_clinic: "clinic", emergency_vet: "emergency", pet_store: "store",
  vet_pharmacy: "pharmacy", grooming: "grooming", pet_boarding: "boarding", shelter: "shelter",
  dog_training: "training", dog_walking: "walking", pet_friendly_place: "friendly", animal_volunteer_help: "shelter",
  other_pet_service: "location",
};

/** The glyph of a category; "all" stands for every kind at once. */
export function glyphOf(category: PlaceCategory | "all"): GlyphName {
  return category === "all" ? "all" : CATEGORY_GLYPHS[category] ?? "location";
}

export function ServiceIcon({ category, className }: IconProps & { category: PlaceCategory }) {
  return <TileIcon name={glyphOf(category)} className={className} />;
}

export function PetProfileIcon({ className }: IconProps) {
  return <TileIcon name="pet" className={className} />;
}
export const PawIcon = PetProfileIcon;

/** Air-raid shelter (safety layer) — not the animal-shelter category. */
export function BombShelterIcon({ className }: IconProps) {
  return <TileIcon name="bomb-shelter" className={className} />;
}
