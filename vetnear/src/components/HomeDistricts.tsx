"use client";

import { useRouter } from "next/navigation";
import { DistrictMap3D } from "@/components/DistrictMap3D";
import styles from "./Home.module.css";

export function HomeDistricts() {
  const router = useRouter();
  return (
    <section id="districts" tabIndex={-1} className={`${styles.wrap} ${styles.districts}`} aria-labelledby="districts-title">
      <div className={styles.districtPanel}>
        <div>
          <h2 id="districts-title">Райони Києва</h2>
          <p>Оберіть район на схемі або у списку, щоб переглянути заклади без геолокації.</p>
        </div>
        <DistrictMap3D value={null} allowAll={false} showBearing onChange={(district) => {
          if (district !== "all") router.push(`/nearby?district=${district}&radius=10000`);
        }} />
      </div>
    </section>
  );
}
