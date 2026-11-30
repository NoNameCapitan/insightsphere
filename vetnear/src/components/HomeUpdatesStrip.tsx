import Link from "next/link";
import { KyivInfoCards } from "@/components/KyivInfoCards";
import { KYIV_UPDATES_AS_OF } from "@/lib/data/kyivUpdates";
import styles from "./Home.module.css";

const issueDate = new Intl.DateTimeFormat("uk-UA", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Kyiv",
}).format(new Date(KYIV_UPDATES_AS_OF));

export function HomeUpdatesStrip() {
  return (
    <section className={`${styles.wrap} ${styles.updates}`} aria-labelledby="kyiv-now-title">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="kyiv-now-title">Міські новини</h2>
          <p className={styles.edition}>Оновлено <time dateTime={KYIV_UPDATES_AS_OF}>{issueDate}</time></p>
        </div>
        <Link href="/kyiv-updates" className={styles.textLink}>Усі новини <span aria-hidden="true">→</span></Link>
      </div>
      <KyivInfoCards compact />
    </section>
  );
}
