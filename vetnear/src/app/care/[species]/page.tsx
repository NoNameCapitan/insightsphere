import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FactPlates } from "@/components/care/FactPlates";
import { SpeciesForYou } from "@/components/care/SpeciesForYou";
import { speciesTags } from "@/components/care/SpeciesIndex";
import styles from "@/components/care/Care.module.css";
import { isSpeciesId, SPECIES, SPECIES_BY_ID } from "@/lib/care/species";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";

export function generateStaticParams() {
  return SPECIES.map((s) => ({ species: s.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ species: string }> }): Promise<Metadata> {
  const { species } = await params;
  if (!isSpeciesId(species)) return {};
  const s = SPECIES_BY_ID[species];
  return {
    title: `${s.name}: догляд, харчування, чи підійде вам`,
    description: s.lead,
    alternates: { canonical: `/care/${s.id}` },
  };
}

const LEVEL = ["", "низькі", "помірні", "високі"];

export default async function SpeciesPage({ params }: { params: Promise<{ species: string }> }) {
  const { species } = await params;
  if (!isSpeciesId(species)) notFound();
  const s = SPECIES_BY_ID[species];
  const t = s.traits;
  const facts = s.facts.map((text) => ({ species: s.id, short: s.short, text }));

  return (
    <div className={styles.wrap}>
      <Link href="/care" className={styles.back}>← Догляд і вибір</Link>
      <header className={styles.intro}>
        <p className={styles.kicker}>Посібник атласу · {s.group}</p>
        <h1>{s.name}</h1>
        <p className={styles.lead}>{s.lead}</p>
        <div className={`${styles.tags} mt-3`}>{speciesTags(s).map((tag) => <span key={tag} className={styles.tag}>{tag}</span>)}</div>
      </header>

      <dl className={styles.traits}>
        <div className={styles.trait}><dt>Живе</dt><dd>{t.lifespan[0]}–{t.lifespan[1]} років</dd></div>
        <div className={styles.trait}><dt>Сам без вас</dt><dd>до {t.aloneHours} год</dd></div>
        <div className={styles.trait}><dt>Щоденний час</dt><dd>{LEVEL[t.dailyTime]}</dd></div>
        <div className={styles.trait}><dt>Витрати</dt><dd>{LEVEL[t.cost]}</dd></div>
      </dl>

      <div className={styles.guide}>
        <div>
          <section className={styles.block} aria-labelledby="fit-title">
            <h2 id="fit-title">Чи для вас це</h2>
            <ul className={styles.points}>{s.fit.map((p) => <li key={p}>{p}</li>)}</ul>
          </section>
          <section className={styles.block} aria-labelledby="housing-title">
            <h2 id="housing-title">{s.housing.title}</h2>
            <ul className={styles.points}>{s.housing.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </section>
          <section className={styles.block} aria-labelledby="feeding-title">
            <h2 id="feeding-title">{s.feeding.title}</h2>
            <ul className={styles.points}>{s.feeding.points.map((p) => <li key={p}>{p}</li>)}</ul>
            <p className={styles.avoid}><strong>Не давайте:</strong> {s.feeding.avoid.join(", ")}.</p>
          </section>
          <section className={styles.block} aria-labelledby="routine-title">
            <h2 id="routine-title">{s.routine.title}</h2>
            <ul className={styles.points}>{s.routine.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </section>
          <section className={styles.block} aria-labelledby="facts-title">
            <h2 id="facts-title">Цікаве про цю тварину</h2>
            <FactPlates facts={facts} label={false} />
          </section>
        </div>

        <aside className={styles.aside}>
          <SpeciesForYou id={s.id} />
          <section className={`${styles.panel} ${styles.vet}`} aria-labelledby="vet-title">
            <h2 id="vet-title">Телефонуйте ветеринару сьогодні, якщо</h2>
            <ul className={styles.points}>{s.vetNow.map((p) => <li key={p}>{p}</li>)}</ul>
            <Link href={URGENT_RESULTS_HREF} className={styles.vetCall}>Терміново до ветклініки</Link>
            <p className={`${styles.small} ${styles.vetSmall}`}>Це не діагноз, а сигнал звернутися до лікаря.{t.exoticVet ? " Не кожна клініка приймає таких тварин — запитайте телефоном, чи є лікар, що з ними працює." : ""}</p>
          </section>
          <section className={styles.panel} aria-labelledby="next-title">
            <h2 id="next-title">Далі</h2>
            <ul className={styles.points}>
              <li><Link href="/my-pets/new" className={styles.textLink}>Завести медкартку</Link> — щеплення, вага, нагадування.</li>
              <li><Link href="/care/adoption" className={styles.textLink}>Взяти з притулку</Link></li>
              <li><Link href="/nearby?category=veterinary_clinic" className={styles.textLink}>Ветклініки поруч</Link></li>
            </ul>
            <p className={styles.small}>Джерела:</p>
            <ul className={styles.sources}>{s.sources.map((src) => <li key={src.url}><a href={src.url} target="_blank" rel="noopener noreferrer">{src.label} ↗</a></li>)}</ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
