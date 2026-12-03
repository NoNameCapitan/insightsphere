import { HeroScene } from "@/components/HeroScene";
import { TrustSeal } from "@/components/TrustSeal";
import { SavedPlacesLink } from "@/components/SavedPlacesLink";
import type { ServiceIconName } from "@/components/ServiceIcon";
import { HomeCityChip, ServiceTiles } from "@/components/HomeCity";
import Link from "next/link";
import { PLACES } from "@/lib/data/places";
import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";
import type { PlaceCategory } from "@/lib/types";
import styles from "./Home.module.css";

const CATEGORIES: { category: PlaceCategory; label: string; icon: ServiceIconName }[] = [
  { category: "veterinary_clinic", label: "Ветклініки", icon: "clinic" },
  { category: "vet_pharmacy", label: "Ветаптеки", icon: "pharmacy" },
  { category: "pet_store", label: "Зоомагазини", icon: "store" },
  { category: "grooming", label: "Грумінг", icon: "grooming" },
  { category: "pet_boarding", label: "Перетримка", icon: "boarding" },
];

const QUICK: [string, string][] = [
  ["/nearby?openNow=1", "Відкрито зараз"],
  ["/nearby?category=vet_pharmacy", "Ветаптеки"],
  ["/my-pets", "Медкартка"],
];

const categoryCounts = PLACES.reduce<Partial<Record<PlaceCategory, number>>>((counts, place) => {
  if (isSearchablePublicPlace(place) && !isDemoPlace(place)) {
    counts[place.category] = (counts[place.category] ?? 0) + 1;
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

export function HomeHero() {
  return (
    <div className={styles.wrap}>
      <section className={styles.cover} aria-labelledby="home-title">
        <div className={styles.heading}>
          <p className={styles.kicker}>Пілот: Київ і Київщина · далі великі міста</p>
          <h1 id="home-title">Допомога для тварини — <em>поруч.</em></h1>
        </div>

        <div className={styles.tools}>
          <p className={styles.lead}>Терміново — найближча ветклініка й дзвінок одним дотиком. Щодня — ветаптеки, зоомагазини й грумінг. Що перевірено, видно ще до виїзду.</p>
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
          <div className="flex flex-wrap items-center gap-x-5">
            <Link href="/help" className={styles.guided}>Не знаю, що обрати <Arrow /></Link>
            <Link href="/lost-found" className={styles.guided}>Загубилася тварина <Arrow /></Link>
          </div>
          <details className={styles.lookup}>
            <summary>Пошук за назвою чи адресою <span aria-hidden="true">+</span></summary>
            <form role="search" aria-label="Пошук закладів" method="get" action="/nearby" className={styles.search}>
              <label className="sr-only" htmlFor="home-query">Пошук закладу</label>
              <input id="home-query" type="search" name="q" autoComplete="off" enterKeyHint="search" placeholder="Назва, вулиця або район…" />
              <button type="submit">Знайти <Arrow /></button>
            </form>
            <nav className={styles.quick} aria-label="Швидкі сценарії">
              {QUICK.map(([href, label]) => <Link key={href} href={href} data-press>{label}</Link>)}
            </nav>
          </details>
        </div>
        <a href="#city" className={styles.illustration} aria-label="Обрати місто на мапі України">
          <HeroScene />
          <span className={styles.mapLink}>Обрати місто <Arrow diagonal /></span>
        </a>
      </section>
      <TrustSeal />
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
        <ServiceTiles tiles={CATEGORIES.map((c) => ({ ...c, count: categoryCounts[c.category] ?? 0 })).filter((c) => c.count > 0)} />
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
