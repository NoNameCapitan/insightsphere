import type { Metadata } from "next";
// These routes depend on per-user browser state (localStorage / geolocation /
// Leaflet map). They are intentionally NOT pre-rendered: rendering them during
// `next build` adds no value (no stable static content) and unnecessarily loads
// the client graph into the static-generation workers. Rendering on demand keeps
// the build fast and deterministic across environments.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Загублені та знайдені тварини",
  description: "Що робити, якщо тварина загубилась або ви знайшли чужу в Києві: реєстр чипів, листівка A4 з відривними телефонами, поширення в районні групи.",
  alternates: { canonical: "/lost-found" },
};


export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return children;
}
