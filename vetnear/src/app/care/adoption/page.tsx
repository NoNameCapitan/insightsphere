import type { Metadata } from "next";
import Link from "next/link";
import { careCalls } from "@/lib/care/places";
import { PLACES } from "@/lib/data/places";
import { displayPhone } from "@/lib/places/phone";
import styles from "@/components/care/Care.module.css";
import { ADOPTION_CHECKED_AT, ADOPTION_STEPS, FIRST_WEEKS, KYIV_ADOPTION_CHANNELS, SMALL_PET_NOTE } from "@/lib/care/adoption";

export const metadata: Metadata = {
  title: "Взяти тварину з притулку в Києві",
  description: "Як підготуватися до адопції, де шукати тварину в Києві («Київ Цифровий», дні адопції «Разом додому»), реєстрація в ЦНАП і перші тижні вдома.",
  alternates: { canonical: "/care/adoption" },
};

const [y, m, d] = ADOPTION_CHECKED_AT.split("-");

export default function AdoptionPage() {
  return (
    <div className={styles.wrap}>
      <Link href="/care" className={styles.back}>← Догляд і вибір</Link>
      <header className={styles.intro}>
        <p className={styles.kicker}>Довідка атласу · адопція</p>
        <h1>Взяти тварину з притулку</h1>
        <p className={styles.lead}>Адопція — це не порятунок за один день, а нова сімʼя на роки. Ось як підготуватися, де шукати в Києві й що робити, коли тварина вже вдома.</p>
      </header>

      <section className={styles.section} aria-labelledby="steps-title">
        <h2 id="steps-title" className={styles.sectionTitle}>Пʼять кроків</h2>
        <ol className={styles.steps}>
          {ADOPTION_STEPS.map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.text}</p></li>)}
        </ol>
        <p className={styles.note}>Не впевнені, кого шукати? <Link href="/care#match" className={styles.textLink}>Пройдіть підбір</Link> — він чесно покаже, хто підійде вашому ритму.</p>
      </section>

      <section className={styles.section} aria-labelledby="kyiv-title">
        <h2 id="kyiv-title" className={styles.sectionTitle}>Де шукати в Києві</h2>
        <p className={styles.sectionLead}>Офіційні канали міста. Перевірено {d}.{m}.{y} — дати подій і умови можуть змінюватися, тож уточнюйте в джерелі.</p>
        <div className={styles.channels}>
          {KYIV_ADOPTION_CHANNELS.map((c) => (
            <article key={c.title} className={styles.channel}>
              <h3>{c.title}</h3>
              <p>{c.text}</p>
              <a href={c.url} target="_blank" rel="noopener noreferrer">Джерело: {c.source} ↗</a>
            </article>
          ))}
        </div>
        <h3 className="mt-8 text-lg font-bold">Притулки, з якими можна домовитися напряму</h3>
        <ul className="mt-1 max-w-2xl">
          {careCalls(PLACES, "take").map(({ place, phone, note }) => <li key={place.id} className="border-b border-ink/15 py-3 leading-6">
            <Link href={`/place/${place.slug}`} className="font-bold underline underline-offset-4">{place.name}</Link>
            <p>{note}</p>
            <a href={`tel:${phone}`} className="inline-flex min-h-11 items-center font-bold tabular-nums underline underline-offset-4">{displayPhone(phone)}</a>
            {place.verificationStatus === "needs_review" && <span className="ml-3 text-sm">номер ще не звірено</span>}
          </li>)}
        </ul>
        <p className={styles.note}>{SMALL_PET_NOTE}</p>
      </section>

      <section className={styles.section} aria-labelledby="weeks-title">
        <h2 id="weeks-title" className={styles.sectionTitle}>Перші тижні вдома</h2>
        <ul className={`${styles.points} max-w-2xl`}>{FIRST_WEEKS.map((p) => <li key={p}>{p}</li>)}</ul>
        <div className={`${styles.actions} mt-4`}>
          <Link href="/my-pets/new" data-key="enamel" className={styles.primary}>Завести медкартку</Link>
          <Link href="/nearby?category=veterinary_clinic" data-key="paper" className={styles.secondary}>Ветклініки поруч</Link>
        </div>
      </section>
    </div>
  );
}
