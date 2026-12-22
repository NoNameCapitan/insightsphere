import type { Metadata } from "next";
import { PlaceAtlas } from "@/components/ukraine/PlaceAtlas";

// 1.61 · The place map: the relief of Ukraine down to the streets, with every
// record of the cities in view. Static: the city, place and filter come from the
// link and are read in the browser, so the page itself never waits on a request.
export const metadata: Metadata = {
  title: "Мапа закладів — ветклініки, ветаптеки й грумінг у містах України",
  description:
    "Тривимірна мапа «Ветнір»: ветклініки, ветаптеки, грумінг і зоомагазини Києва, Київщини та великих міст України. Наблизьте мапу, оберіть місто й заклад. Перевірені записи позначено окремо від відкритих даних.",
  alternates: { canonical: "/map" },
};

export default function MapPage() {
  return (
    <div className="place-map-page">
      <h1 className="sr-only">Мапа закладів</h1>
      <PlaceAtlas />
    </div>
  );
}
