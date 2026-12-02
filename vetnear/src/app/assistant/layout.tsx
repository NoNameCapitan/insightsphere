import type { Metadata } from "next";
// These routes depend on per-user browser state (localStorage / geolocation /
// Leaflet map). They are intentionally NOT pre-rendered: rendering them during
// `next build` adds no value (no stable static content) and unnecessarily loads
// the client graph into the static-generation workers. Rendering on demand keeps
// the build fast and deterministic across environments.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Помічник: куди звернутися",
  description: "Опишіть, що потрібно тварині, і помічник підкаже тип закладу та покаже місця поруч у Києві. Працює у браузері, без ШІ й без діагнозів.",
  alternates: { canonical: "/assistant" },
};


export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return children;
}
