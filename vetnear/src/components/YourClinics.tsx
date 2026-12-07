"use client";

import { track } from "@/lib/analytics";
import { feedback } from "@/lib/feedback";
import { yourClinics } from "@/lib/favorites/yourClinics";
import { useFavoritePlaces } from "@/lib/favorites/useFavoritePlaces";
import { reportLead } from "@/lib/leads/report";
import type { Place } from "@/lib/types";
import { CallTicket } from "./CallTicket";
import styles from "./YourClinics.module.css";

/** Saved clinics as one quiet row above the urgent results. Ranking below is untouched. */
export function YourClinics({ places }: { places: Place[] }) {
  const { ids, loaded, issue } = useFavoritePlaces();
  if (!loaded || issue) return null;
  const clinics = yourClinics(places, ids);
  if (!clinics.length) return null;

  return (
    <section className={styles.mine} aria-labelledby="your-clinics">
      <h2 id="your-clinics">{clinics.length === 1 ? "Ваша клініка" : "Ваші клініки"}</h2>
      <ul>
        {clinics.map((place) => (
          <li key={place.id}>
            <CallTicket place={{ id: place.id, name: place.name, phone: place.phone! }} onClick={() => {
              track("call_clicked", { placeId: place.id, source: "your_clinic" });
              reportLead(place.id, "call");
              feedback.call(place.name, place.phone!);
            }} />
            {place.address && <p className={styles.address}>{place.address}</p>}
          </li>
        ))}
      </ul>
      <p className={styles.note}>Ви зберегли їх раніше. Нижче інші клініки у звичайному порядку.</p>
    </section>
  );
}
