import { HomeSearch } from "./HomeSearch";
import { AtlasBook } from "@/components/AtlasBook";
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

/** Second-line ways in, printed as plain links under the search. */
const GUIDED: [string, string][] = [
  ["/nearby?openNow=1", "Відкрито зараз"],
  ["/help", "Не знаю, що обрати"],
  ["/lost-found", "Загубилася тварина"],
  ["/my-pets", "Медкартка"],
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

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={diagonal ? "M6 18 18 6M6 6h12v12" : "M4 12h15m-6-6 6 6-6 6"} />
    </svg>
  );
}

const branches = PLACES
  .filter(place => isSearchablePublicPlace(place) && !isDemoPlace(place) && cityIdOf(place) === KYIV_ID)
  .map(({ slug, name, address }) => ({ slug, name, address }));

function GuideIcon({ index }: { index: number }) {
  return <svg aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
    {[
      <g key="clock"><circle cx="14" cy="14" r="10.4" /><path d="M14 7v7l4.5 3M14 3v2m-11 9h2m18 0h2M14 23v2"/></g>,
      <g key="ask"><path d="M6 20a10.4 10.4 0 1 1 5.3 3.3L5 25zM10.8 10a3.3 3.3 0 1 1 5 3c-1.4.7-1.8 1.4-1.8 2.7m0 3v.25"/></g>,
      <g key="find"><circle cx="11.7" cy="11.7" r="9.3"/><path d="m18.6 18.6 6.2 6.2M9 13q2.7-4.9 5.4 0c2.1 3.6-.7 3.5-2.7 2.7-2 .8-4.8.9-2.7-2.7zM7.1 10l.2.6m2.7-3v.6m3.5-.6v.6m2.8 1.8-.2.6" strokeWidth="2"/></g>,
      <g key="book"><path d="M5 21V5a2 2 0 0 1 2-2h15v17H7a2.4 2.4 0 1 0 0 5h15m-2-5v5M9 3v17m3.3-8.5h6.4m-3.2-3v6"/></g>,
    ][index]}
  </svg>;
}

export function HomeHero() {
  return (
    <div className={styles.endpaper}>
    <div className={styles.wrap}>
      <section className={styles.cover} aria-labelledby="home-title">
        <div className={styles.heading}>
          {/* The no-break space keeps the dash with its word: a line never starts with "—". */}
          <h1 id="home-title"><span>Допомога для</span> тварини{"\u00a0"}— <em>поруч.</em></h1>
        </div>

        <div className={styles.tools}>
          <p className={styles.lead}>Знайдіть клініку, ветаптеку чи грумінг у своєму місті. Перед виїздом уточніть прийом телефоном.</p>
          <HomeCityChip />
          <div className={styles.helpActions}>
            <a href={URGENT_RESULTS_HREF} className={styles.urgentMain} data-press>
              <span className={styles.cross} aria-hidden="true">+</span>
              Терміново до ветклініки
            </a>
            <Link href="/nearby" className={styles.nearby} data-press>
              <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <circle cx="12" cy="12" r="9" /><path d="m16.1 7.9-2.4 5.8-5.8 2.4 2.4-5.8z" />
              </svg>
              Знайти поруч
            </Link>
          </div>
          <HomeSearch entries={branches} />
        </div>
        <nav className={styles.guidedRow} aria-label="Швидкі сценарії">
            {GUIDED.map(([href, label], index) => <Link key={href} href={href} className={styles.guided}><GuideIcon index={index} /><span>{label}</span> <Arrow diagonal /></Link>)}
        </nav>
        <AtlasBook />
      </section>
      <TrustSeal />
    </div>
    </div>
  );
}

export function HomeServices() {
  return (
    <div className={styles.wrap}>
      <section className={styles.categories} aria-labelledby="categories-title">
        <div className={styles.sectionHeader}>
          <h2 id="categories-title">Знайти поблизу</h2>
          <span className={styles.headerLinks}><SavedPlacesLink /><Link href="/nearby" className={styles.textLink}>Усі заклади <Arrow /></Link></span>
        </div>
        <ServiceTiles tiles={CATEGORIES.map((c) => ({ ...c, count: categoryCounts[c.category]?.count ?? 0, checked: categoryCounts[c.category]?.checked ?? 0 }))} />
      </section>
    </div>
  );
}

/** Entry to the care & choice module: three ways in, printed as an index strip. */
export function HomeCare() {
  return (
    <div className={styles.wrap}>
      <section className={styles.careStrip} aria-labelledby="care-title">
        <div className={styles.sectionHeader}>
          <h2 id="care-title">Догляд і вибір</h2>
          <Link href="/care" className={styles.textLink}>Усі посібники <Arrow /></Link>
        </div>
        <ul className={styles.careLinks} data-reveal-stagger>
          <li><Link href="/care#match" data-press><strong>Яка тварина вам підходить</strong><span>Девʼять запитань — і чесні поради під ваш ритм</span></Link></li>
          <li><Link href="/care" data-press><strong>Кролики, агами, папуги…</strong><span>Житло, харчування й тривожні ознаки для 10 видів</span></Link></li>
          <li><Link href="/care/adoption" data-press><strong>Взяти з притулку</strong><span>Як підготуватися й де шукати в Києві</span></Link></li>
        </ul>
      </section>
    </div>
  );
}
