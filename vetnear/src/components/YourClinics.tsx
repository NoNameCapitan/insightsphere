"use client";

import { track } from "@/lib/analytics";
import { feedback } from "@/lib/feedback";
import { yourClinics } from "@/lib/favorites/yourClinics";
import { useFavoritePlaces } from "@/lib/favorites/useFavoritePlaces";
import { reportLead } from "@/lib/leads/report";
import type { Place } from "@/lib/types";
import { AtlasActionIcon } from "./AtlasRecordArt";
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
            <div className={styles.who}>
              <p className={styles.name}>{place.name}</p>
              {place.address && <p className={styles.address}>{place.address}</p>}
            </div>
            <a
              href={`tel:${place.phone}`} data-call-place={place.id} data-call-name={place.name}
              data-key="enamel" className={styles.call}
              aria-label={`Зателефонувати у ${place.name}`}
              onClick={() => {
                track("call_clicked", { placeId: place.id, source: "your_clinic" });
                reportLead(place.id, "call");
                feedback.call(place.name, place.phone!);
              }}
            >
              <AtlasActionIcon name="phone" />
              Зателефонувати
            </a>
          </li>
        ))}
      </ul>
      <p className={styles.note}>Збережені вами. Нижче — інші клініки за звичайним порядком.</p>
    </section>
  );
}
