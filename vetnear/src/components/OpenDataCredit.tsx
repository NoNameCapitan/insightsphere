import Link from "next/link";
import type { City } from "@/lib/cities";
import { OSM_ATTRIBUTION } from "@/lib/cities/osm";
import { OVERTURE_ATTRIBUTION, OVERTURE_SOURCES_NOTE } from "@/lib/cities/overture";
import type { CityFeed } from "@/lib/cities/selection";

const day = (iso: string) => new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));

/** Where a city's open-data records come from, as of when, and that we have not checked them (1.61). */
export function OpenDataCredit({ city, feed, kyiv = false, className = "mt-4" }: {
  city: City;
  feed: Extract<CityFeed, { state: "ready" }>;
  kyiv?: boolean;
  className?: string;
}) {
  return (
    <p className={`${className} text-xs leading-5 text-ink/70`}>
      {kyiv ? "Окрім перевірених закладів, у пошуку є записи з відкритих даних" : `Заклади ${city.locative} — з відкритих даних`}:{" "}
      <a href="https://www.openstreetmap.org/copyright" className="underline underline-offset-2" target="_blank" rel="noopener noreferrer">{OSM_ATTRIBUTION}</a>, станом на {day(feed.osmAt)};{" "}
      <a href="https://docs.overturemaps.org/attribution/" className="underline underline-offset-2" target="_blank" rel="noopener noreferrer">{OVERTURE_ATTRIBUTION}</a> ({OVERTURE_SOURCES_NOTE}), випуск {day(`${feed.overtureRelease.slice(0, 10)}T00:00:00Z`)}.{" "}
      Ми їх ще не перевіряли: телефонуйте перед виїздом. Знайшли помилку чи закритий заклад? <Link href="/add-place" className="underline underline-offset-2">Повідомте нам</Link>.
    </p>
  );
}
