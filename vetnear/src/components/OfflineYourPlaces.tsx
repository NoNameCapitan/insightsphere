"use client";

import { useEffect, useState } from "react";
import { CallScript } from "@/components/CallScript";
import { getFavoritePlaceIds } from "@/lib/favorites/store";
import { personalOfflinePlaces, type OfflinePlace } from "@/lib/offline/directory";
import { getActivePet } from "@/lib/pets/store";
import { displayPhone } from "@/lib/places/phone";
import { getRecentPlaces } from "@/lib/recent/store";
import type { PetProfile } from "@/lib/types";
import styles from "./Offline.module.css";

/** The owner's own numbers first: saved places, then recently viewed, then the crib sheet. */
export function OfflineYourPlaces({ book }: { book: OfflinePlace[] }) {
  const [state, setState] = useState<{ saved: OfflinePlace[]; recent: OfflinePlace[]; pet: PetProfile | null } | null>(null);

  useEffect(() => {
    const mine = personalOfflinePlaces(book, getFavoritePlaceIds(), getRecentPlaces().map((place) => place.id));
    setState({ ...mine, pet: getActivePet() });
  }, [book]);

  if (!state) return <CallScript pet={null} compact />;
  const rows = [...state.saved.map((p) => ({ ...p, tag: "Збережено" })), ...state.recent.map((p) => ({ ...p, tag: "Нещодавно" }))];

  return (
    <section className={styles.mine} aria-labelledby="offline-mine">
      <h2 id="offline-mine" className={rows.length ? undefined : "sr-only"}>Ваші місця</h2>
      {rows.length ? (
        <ul>
          {rows.map((place) => (
            <li key={place.id} className={styles.entry}>
              <div>
                <p className={styles.tag}>{place.tag}</p>
                <p className={styles.name}>{place.name}</p>
                {place.address && <p className={styles.address}>{place.address}</p>}
                <p className={styles.address}>{place.lastVerifiedAt ? "Остання перевірка: " + place.lastVerifiedAt : "Дата перевірки невідома"}</p>
                {place.underReview && <p className={styles.reviewMark}>Дані ще на перевірці</p>}
              </div>
              <a href={`tel:${place.phone}`} data-call-place={place.id} data-call-name={place.name} data-key="enamel" className={styles.call} aria-label={`Зателефонувати у ${place.name}: ${displayPhone(place.phone)}`}>
                <span>Зателефонувати</span>
                <span className={styles.number}>{displayPhone(place.phone)}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <CallScript pet={state.pet} compact />
    </section>
  );
}
