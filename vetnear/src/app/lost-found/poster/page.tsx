import type { Metadata } from "next";
import { Suspense } from "react";
import { LostPosterClient } from "@/components/LostPosterClient";

export const metadata: Metadata = {
  title: "Листівка «Загубилась тварина»",
  description: "Створіть листівку A4 з відривними смужками телефону та текст для груп свого району в Києві.",
  alternates: { canonical: "/lost-found/poster" },
};

export default function LostPosterPage() {
  // useSearchParams (prefill from a medical card) needs a Suspense boundary.
  return (
    <Suspense fallback={<div className="container-px mx-auto max-w-5xl py-10" aria-busy="true"><div className="skeleton h-40" /></div>}>
      <LostPosterClient />
    </Suspense>
  );
}
