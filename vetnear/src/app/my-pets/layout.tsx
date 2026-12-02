import type { Metadata } from "next";
import { PetsAccountGate } from "@/components/account/PetsAccountGate";

// These routes depend on per-user state (account session / browser cache).
// They are intentionally NOT pre-rendered, and the server HTML never contains
// personal data: cards are loaded by the browser from /api/pets, which
// enforces the session and Row Level Security.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Мої тварини",
  description: "Медична картка тварини на вашому пристрої: щеплення, обробки, візити, нагадування й експорт у календар.",
};


export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return <PetsAccountGate>{children}</PetsAccountGate>;
}
