import Link from "next/link";
import { DatasetSummary } from "@/components/DatasetSummary";
import { EmergencyReadinessRail } from "@/components/EmergencyReadinessRail";
import { FounderNote } from "@/components/FounderNote";
import { HomeDistricts } from "@/components/HomeDistricts";
import { HomeHero, HomeServices } from "@/components/HomeHero";
import { HomeUpdatesStrip } from "@/components/HomeUpdatesStrip";
import styles from "@/components/Home.module.css";

export default function HomePage() {
  return (
    <>
      <HomeHero />
      <EmergencyReadinessRail />
      <HomeServices />
      <HomeDistricts />
      <HomeUpdatesStrip />

      <section className={`${styles.wrap} ${styles.about}`} aria-label="Про довідник">
        <details>
          <summary>Як VetNear перевіряє заклади <span aria-hidden="true">+</span></summary>
          <div className={styles.aboutContent}>
            <DatasetSummary />
            <p>У картці закладу можна переглянути джерело та статус перевірки. Цілодобовий невідкладний прийом позначаємо після підтвердження дзвінком.</p>
            <p><Link href="/help">Потрібна допомога з вибором?</Link> Коротке опитування підкаже, який тип закладу шукати.</p>
            <FounderNote className="px-0 pt-1" />
          </div>
        </details>
        <p className={styles.impact}>10% доходу від платних партнерських планів VetNear спрямує на реабілітацію постраждалих від війни. <Link href="/for-partners">Партнерська програма</Link></p>
      </section>
    </>
  );
}
