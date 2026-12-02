import type { Metadata } from "next";
// Need-router uses per-user browser state (localStorage active pet). Render on
// demand rather than prerendering — matches the other interactive routes.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Підбір допомоги для тварини",
  description: "Що потрібно вашій тварині: термінова клініка, ветеринар, ветаптека, грумінг чи перетримка у Києві. Без діагнозів — лише куди звернутися.",
  alternates: { canonical: "/help" },
};


export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return children;
}
