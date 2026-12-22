"use client";

import { useRouter } from "next/navigation";
import { KyivRelief } from "@/components/KyivRelief";
import styles from "./Home.module.css";

export function HomeDistricts() {
  const router = useRouter();
  return (
    <section id="districts" tabIndex={-1} className={`${styles.wrap} ${styles.districts}`} aria-labelledby="districts-title">
      <div className={styles.districtPanel} data-reveal="plate">
        <div>
          <h2 id="districts-title">Райони Києва</h2>
          <p>Правий берег на пагорбах, лівий — на рівнині, між ними Дніпро. Оберіть район на рельєфі або у списку, щоб переглянути заклади без геолокації.</p>
        </div>
        <KyivRelief onChange={(district) => router.push(`/nearby?district=${district}&radius=10000`)} />
      </div>
    </section>
  );
}
