import type { Metadata } from "next";
import Link from "next/link";
import { CarePlate } from "@/components/AtlasScenes";
import { CareMatcher } from "@/components/care/CareMatcher";
import { FactPlates } from "@/components/care/FactPlates";
import { SpeciesIndex } from "@/components/care/SpeciesIndex";
import styles from "@/components/care/Care.module.css";
import { ALL_FACTS } from "@/lib/care/species";

export const metadata: Metadata = {
  title: "Догляд і вибір тварини",
  description: "Яка тварина вам підходить: персональний підбір, посібники з догляду за собаками, котами, кроликами, гризунами, птахами й рептиліями, адопція в Києві.",
  alternates: { canonical: "/care" },
};

export default function CarePage() {
  return (
    <div className={styles.wrap}>
      <header className={`${styles.intro} ${styles.introWithArt}`}>
        <div>
        <p className={styles.kicker}>Довідка атласу · догляд і вибір</p>
        <h1>Тварина, яка підійде вашому життю</h1>
        <p className={styles.lead}>
          Перш ніж брати кролика, агаму чи собаку, варто знати, що вони потребуватимуть щодня і впродовж років.
          Пройдіть короткий підбір — і посібники з догляду підкажуть саме вам, на що зважити.
        </p>
        </div>
        <div className={styles.introArt}><CarePlate /></div>
      </header>

      <section id="match" className={`${styles.section} scroll-mt-24`} aria-labelledby="match-title">
        <h2 id="match-title" className={styles.sectionTitle}>Яка тварина вам підходить</h2>
        <p className={styles.sectionLead}>Девʼять запитань про ваш дім, час і очікування. Ми не ставимо оцінок людям — лише чесно порівнюємо потреби тварин із вашим ритмом.</p>
        <CareMatcher />
      </section>

      <section className={styles.section} aria-labelledby="index-title">
        <h2 id="index-title" className={styles.sectionTitle}>Посібники з догляду</h2>
        <p className={styles.sectionLead}>Житло, харчування, щоденний догляд і тривожні ознаки — без діагнозів і доз, з посиланнями на джерела.</p>
        <SpeciesIndex />
      </section>

      <section className={styles.section} aria-labelledby="adopt-title">
        <h2 id="adopt-title" className={styles.sectionTitle}>Взяти з притулку</h2>
        <p className={styles.sectionLead}>У притулках Києва та області чекають тисячі тварин — і не лише коти й собаки. Як підготуватися, де шукати й що робити в перші тижні.</p>
        <Link href="/care/adoption" data-key="enamel" className={`${styles.primary} mt-4`}>Як узяти тварину з притулку →</Link>
      </section>

      <section className={styles.section} aria-labelledby="facts-title">
        <h2 id="facts-title" className={styles.sectionTitle}>Цікаві факти</h2>
        <FactPlates facts={ALL_FACTS} />
      </section>
    </div>
  );
}
