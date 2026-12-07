import { HeroScene } from "@/components/HeroScene";
import { TrustSeal } from "@/components/TrustSeal";
import { SavedPlacesLink } from "@/components/SavedPlacesLink";
import type { ServiceIconName } from "@/components/ServiceIcon";
import { HomeCityChip, ServiceTiles } from "@/components/HomeCity";
import Link from "next/link";
import { cityIdOf, KYIV_ID } from "@/lib/cities";
import { PLACES } from "@/lib/data/places";
import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";
import { isCheckedRecord } from "@/components/ukraine/placeLayer";
import type { PlaceCategory } from "@/lib/types";
import styles from "./Home.module.css";

const CATEGORIES: { category: PlaceCategory; label: string; icon: ServiceIconName }[] = [
  { category: "veterinary_clinic", label: "Ветклініки", icon: "clinic" },
  { category: "vet_pharmacy", label: "Ветаптеки", icon: "pharmacy" },
  { category: "pet_store", label: "Зоомагазини", icon: "store" },
  { category: "grooming", label: "Грумінг", icon: "grooming" },
  { category: "pet_boarding", label: "Перетримка", icon: "boarding" },
];

/** Third-line ways in: plain links under the search. The medical card lives in the navigation, always in sight. */
const WAYS: [string, string][] = [
  ["/nearby?openNow=1", "Відкрито зараз"],
  ["/help", "Не знаю, що обрати"],
  ["/lost-found", "Загубилася тварина"],
];

/** Our own Kyiv records per kind, and how many of them are checked (the map's rule: a call or the sources).
 * Open-data records are added per city on the client. */
const categoryCounts = PLACES.reduce<Partial<Record<PlaceCategory, { count: number; checked: number }>>>((counts, place) => {
  if (isSearchablePublicPlace(place) && !isDemoPlace(place) && cityIdOf(place) === KYIV_ID) {
    const entry = (counts[place.category] ??= { count: 0, checked: 0 });
    entry.count += 1;
    if (isCheckedRecord(place)) entry.checked += 1;
  }
  return counts;
}, {});

/** The cover: the print with the headline in its sky, and the working corner of bare paper. */
export function HomeHero() {
  return (
    <>
      <div className={styles.shell}>
        <section className={styles.cover} aria-labelledby="home-title" data-hero>
          <div className={styles.heading}>
            {/* Three lines on a wide screen, two on a phone; the spaces keep it one sentence for a reader. */}
            <h1 id="home-title"><span>Допомога</span> <span>для тварини.</span> <span>Поруч.</span></h1>
          </div>
          <div className={styles.art}><HeroScene /></div>
          <div className={styles.tools}>
            <HomeCityChip />
            <a href={URGENT_RESULTS_HREF} className={styles.urgentMain} data-press>
              <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="10" strokeWidth="1.7" /><path d="M12 7.5v9M7.5 12h9" /></svg>
              Терміново до ветклініки
            </a>
            {/* The second action is the search itself: empty, it lists everything nearby. */}
            <form role="search" aria-label="Пошук закладів" method="get" action="/nearby" className={styles.search}>
              <label className="sr-only" htmlFor="home-query">Пошук закладу за назвою чи адресою</label>
              <input id="home-query" type="search" name="q" autoComplete="off" enterKeyHint="search" placeholder="Назва або вулиця" />
              <button type="submit">Знайти поруч</button>
            </form>
            <nav className={styles.ways} aria-label="Швидкі сценарії">
              {WAYS.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
            </nav>
          </div>
        </section>
      </div>
      <div className={styles.wrap}><TrustSeal /></div>
    </>
  );
}

export function HomeServices() {
  return (
    <div className={styles.wrap}>
      <section className={styles.categories} aria-labelledby="categories-title">
        <div className={styles.sectionHeader}>
          <h2 id="categories-title">Знайти поблизу</h2>
          <span className={styles.headerLinks}><SavedPlacesLink /><Link href="/nearby" className={styles.textLink}>Усі заклади</Link></span>
        </div>
        <ServiceTiles tiles={CATEGORIES.map((c) => ({ ...c, count: categoryCounts[c.category]?.count ?? 0, checked: categoryCounts[c.category]?.checked ?? 0 }))} />
      </section>
    </div>
  );
}

/** Entry to the care & choice module: three ways in. */
export function HomeCare() {
  return (
    <div className={styles.wrap}>
      <section className={styles.careStrip} aria-labelledby="care-title">
        <div className={styles.sectionHeader}>
          <h2 id="care-title">Догляд і вибір</h2>
          <Link href="/care" className={styles.textLink}>Усі посібники</Link>
        </div>
        <ul className={styles.careLinks}>
          <li><Link href="/care#match"><strong>Яка тварина вам підходить</strong><span>Девʼять запитань про дім, час і досвід</span></Link></li>
          <li><Link href="/care"><strong>Кролики, агами, папуги…</strong><span>Житло, харчування й тривожні ознаки для 10 видів</span></Link></li>
          <li><Link href="/care/adoption"><strong>Взяти з притулку</strong><span>Як підготуватися й де шукати в Києві</span></Link></li>
        </ul>
      </section>
    </div>
  );
}
