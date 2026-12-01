import { HeroScene } from "@/components/HeroScene";
import { TrustSeal } from "@/components/TrustSeal";
import { SavedPlacesLink } from "@/components/SavedPlacesLink";
import Image from "next/image";
import Link from "next/link";
import { PLACES } from "@/lib/data/places";
import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";
import type { PlaceCategory } from "@/lib/types";
import styles from "./Home.module.css";
import { URGENT_TRANSITION } from "@/lib/motion";

const CATEGORIES: { category: PlaceCategory; label: string; icon: string }[] = [
  { category: "veterinary_clinic", label: "Ветклініки", icon: "clinic" },
  { category: "vet_pharmacy", label: "Ветаптеки", icon: "pharmacy" },
  { category: "pet_store", label: "Зоомагазини", icon: "store" },
  { category: "grooming", label: "Грумінг", icon: "grooming" },
  { category: "pet_boarding", label: "Перетримка", icon: "boarding" },
];

const QUICK: [string, string][] = [
  ["/nearby?openNow=1", "Відкрито зараз"],
  ["/nearby?category=vet_pharmacy", "Ветаптеки"],
  ["/lost-found", "Загубилась тварина"],
  ["/my-pets", "Медкартка"],
];

const categoryCounts = PLACES.reduce<Partial<Record<PlaceCategory, number>>>((counts, place) => {
  if (isSearchablePublicPlace(place) && !isDemoPlace(place)) {
    counts[place.category] = (counts[place.category] ?? 0) + 1;
  }
  return counts;
}, {});

const plurals = new Intl.PluralRules("uk");
function countLabel(number: number) {
  const form = plurals.select(number);
  return `${number} ${form === "one" ? "заклад" : form === "few" ? "заклади" : "закладів"}`;
}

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
          <p className={styles.kicker}>Ветеринарний атлас Києва</p>
          <h1 id="home-title">Київ на <em>чотирьох лапах.</em></h1>
        </div>

        <div className={styles.tools}>
          <div className={styles.helpActions}>
          <Link href={URGENT_RESULTS_HREF} className={styles.urgent} transitionTypes={URGENT_TRANSITION}>
            <span className={styles.cross} aria-hidden="true">+</span>
            <strong>Терміново до ветклініки</strong>
            <Arrow />
          </Link>
            <Link href="/help" className={styles.guided}>Підібрати допомогу <Arrow /></Link>
          </div>
          <p className={styles.lead}>Знайдіть клініку, аптеку або догляд у своєму районі. Перед візитом зателефонуйте.</p>
          <form role="search" aria-label="Пошук закладів у Києві" method="get" action="/nearby" className={styles.search}>
            <label className="sr-only" htmlFor="home-query">Пошук закладу</label>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" />
            </svg>
            <input id="home-query" type="search" name="q" autoComplete="off" enterKeyHint="search" placeholder="Назва, вулиця або район…" />
            <button type="submit">Знайти <Arrow /></button>
          </form>
          <nav className={styles.quick} aria-label="Швидкі сценарії">
            {QUICK.map(([href, label]) => <Link key={href} href={href} data-press>{label}</Link>)}
          </nav>

        </div>
        <a href="#districts" className={styles.illustration} aria-label="Обрати район Києва">
          <HeroScene />
          <span className={styles.mapLink}>Обрати район <Arrow diagonal /></span>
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
          <h2 id="categories-title">Повсякденний догляд</h2>
          <span className={styles.headerLinks}><SavedPlacesLink /><Link href="/nearby" className={styles.textLink}>Усі заклади <Arrow /></Link></span>
        </div>
        <ul className={styles.services} data-reveal-stagger>
          {CATEGORIES.map(({ category, label, icon }) => {
            const count = categoryCounts[category] ?? 0;
            if (!count) return null;
            return (
              <li key={category}>
                <Link href={`/nearby?category=${category}`} className={styles.service} data-press>
                  <Image src={`/atlas/service-${icon}.webp`} width={64} height={64} alt="" className={styles.serviceIcon} data-icon-motion={icon} unoptimized />
                  <span><strong>{label}</strong><small>{countLabel(count)}</small></span>
                  <Arrow diagonal />
                </Link>
              </li>
            );
          })}
        </ul>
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
