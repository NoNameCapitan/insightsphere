import Link from "next/link";
import { careMapsSearch, HAPPY_PAW } from "@/lib/care/places";
import { EXTERNAL_LINK_PROPS } from "@/lib/security/url";
import { plural } from "@/lib/text/plural";
import type { PlaceCategory } from "@/lib/types";
import s from "./CareNeeds.module.css";

/** Under shelters and boarding: how few records we stand behind, where else to look, how to add one. */
export function CareMore({ category, checked, cityName, cityLocative, empty = false }: { category: PlaceCategory; checked: number; cityName: string; cityLocative: string; /** Not even an open-map record to show. */ empty?: boolean }) {
  const boarding = category === "pet_boarding";
  const [one, few, many] = boarding ? ["перетримку", "перетримки", "перетримок"] : ["притулок", "притулки", "притулків"];
  return <section className={s.more} aria-label="Де шукати ще">
    <h2>{checked ? `Ми звірили з джерелом лише ${checked} ${plural(checked, one, few, many)}` : `Звірених ${many} ${cityLocative} поки немає`}</h2>
    <p>{empty ? "На відкритій мапі їх теж немає." : checked ? "Інші записи не звірені: зателефонуйте, перш ніж їхати." : "Записи вище взято з відкритої мапи, їх ніхто не перевіряв."} Ось де шукати далі:</p>
    <ul>
      {!boarding && <li><a href={HAPPY_PAW.directory} {...EXTERNAL_LINK_PROPS}>Притулки й волонтери на Happy Paw</a></li>}
      <li><a href={careMapsSearch(category, cityName)} {...EXTERNAL_LINK_PROPS}>Пошук у Google Maps</a></li>
      <li><Link href={`/add-place?new=${category}`}>Запропонувати місце</Link></li>
    </ul>
  </section>;
}
