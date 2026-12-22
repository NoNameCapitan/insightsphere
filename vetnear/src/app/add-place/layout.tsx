import type { Metadata } from "next";
// These routes depend on per-user browser state (localStorage / geolocation /
// Leaflet map). They are intentionally NOT pre-rendered: rendering them during
// `next build` adds no value (no stable static content) and unnecessarily loads
// the client graph into the static-generation workers. Rendering on demand keeps
// the build fast and deterministic across environments.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Додати або оновити заклад",
  description: "Знайдіть свою філію в атласі «Ветнір» і запропонуйте точні дані: адресу, телефон, графік. Ми перевіряємо джерело перед публікацією.",
  alternates: { canonical: "/add-place" },
};


export default function SegmentLayout({ children }: { children: React.ReactNode }) {
  return children;
}
