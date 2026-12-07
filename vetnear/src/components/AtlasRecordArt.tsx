import Image from "next/image";
import type { PlaceCategory } from "@/lib/types";

const SERVICE_ART: Partial<Record<PlaceCategory, string>> = {
  veterinary_clinic: "clinic",
  emergency_vet: "clinic",
  vet_pharmacy: "pharmacy",
  pet_store: "store",
  grooming: "grooming",
  pet_boarding: "boarding",
  shelter: "boarding",
};

export function serviceArtPath(category: PlaceCategory): string | null {
  const art = SERVICE_ART[category];
  return art ? `/atlas/service-${art}.webp` : null;
}

export function ServiceEngraving({ category }: { category: PlaceCategory }) {
  const art = serviceArtPath(category);
  if (art) {
    return <Image src={art} alt="" width={96} height={96} sizes="64px" unoptimized />;
  }
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden>
      <path d="M20 35s11-12.7 11-21a11 11 0 1 0-22 0c0 8.3 11 21 11 21Z" stroke="currentColor" strokeWidth="2"/>
      <circle cx="20" cy="14" r="4" fill="currentColor"/>
    </svg>
  );
}

/** `shelter`: the way down, a doorway with steps. */
export function AtlasActionIcon({ name }: { name: "phone" | "route" | "shelter" }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === "shelter" ? <path d="M3 21V9.5L12 3l9 6.5V21M7.5 12.5v3H11v3h3.5V21H18" /> : name === "phone" ? <path d="m7.9 3.6 2 4.3c.2.5.1 1-.3 1.4l-1.8 1.6a15.3 15.3 0 0 0 5.2 5.3l1.7-1.9c.3-.4.9-.5 1.3-.3l4.4 2c.5.2.8.8.7 1.3l-.6 3.1c-.1.6-.6 1-1.2 1C10.6 21.4 2.6 13.4 2.6 4.8c0-.6.5-1.2 1.1-1.3l2.9-.6c.6-.1 1.1.2 1.3.7Z"/>
        : <path d="m21 3-7.3 18-3.2-7.5L3 10.3 21 3ZM10.5 13.5l6-6" />}
    </svg>
  );
}
