import type { Metadata } from "next";
import { UkraineCityMap } from "@/components/ukraine/UkraineCityMap";
import { safeNextPath } from "@/lib/cities";

export const metadata: Metadata = {
  title: "Оберіть місто — Київ, Київщина й великі міста",
  description:
    "Мапа міст «Ветнір»: у Києві — перевірені заклади, на Київщині й у великих містах України — відкриті дані з позначкою. Наблизьте мапу, торкніться міста або визначте своє місто.",
  alternates: { canonical: "/cities" },
};

export default async function CitiesPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-6 sm:px-6">
      <UkraineCityMap next={safeNextPath(next)} />
    </div>
  );
}
