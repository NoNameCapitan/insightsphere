import Link from "next/link";
import { DatasetSummary } from "@/components/DatasetSummary";
import { EmergencyReadinessRail } from "@/components/EmergencyReadinessRail";
import { FounderNote } from "@/components/FounderNote";
import { HomeCare, HomeHero, HomeServices } from "@/components/HomeHero";
import { NewsBand } from "@/components/NewsBand";
import { RecentPlaces } from "@/components/RecentPlaces";
import { WelcomeGuide } from "@/components/WelcomeGuide";
import { UkraineCityMap } from "@/components/ukraine/UkraineCityMap";
import styles from "@/components/Home.module.css";

export const revalidate = 3600;

export default function HomePage() {
  return (
    <>
      <HomeHero />
      <EmergencyReadinessRail />
      <HomeServices />
      {/* 1.60: the city is chosen on a relief of Ukraine; Kyiv and its oblast are the pilot. */}
      <div className={`${styles.wrap} ${styles.citySection}`} id="city"><UkraineCityMap compact /></div>
      <div className={styles.wrap}><RecentPlaces className={styles.recent} /></div>
      <div className={styles.wrap}><WelcomeGuide /></div>
      <HomeCare />
      <NewsBand />

      <section className={`${styles.wrap} ${styles.about}`} aria-label="Про довідник">
        <details>
          <summary>Як «Ветнір» перевіряє заклади <span aria-hidden="true">+</span></summary>
          <div className={styles.aboutContent} id="how-we-check">
            <DatasetSummary />
            <p>У картці закладу можна переглянути джерело та статус перевірки. Цілодобовий невідкладний прийом позначаємо після підтвердження дзвінком.</p>
            <p><Link href="/help">Потрібна допомога з вибором?</Link> Коротке опитування підкаже, який тип закладу шукати.</p>
            <FounderNote className="px-0 pt-1" />
          </div>
        </details>
        <Link href="/for-partners" className={styles.partnerEntry}>
          <span>Працюєте з тваринами?</span>
          <strong>Додати заклад безкоштовно <span aria-hidden="true">→</span></strong>
        </Link>
        <p className={styles.impact}>10% доходу від платних партнерських планів «Ветнір» спрямує на реабілітацію постраждалих від війни. <Link href="/for-partners">Партнерська програма</Link></p>
      </section>
    </>
  );
}
