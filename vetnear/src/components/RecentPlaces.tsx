"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CATEGORY_LABELS } from "@/lib/labels";
import { clearRecentPlaces, getRecentPlaces, onRecentPlacesChange, recordRecentPlace, type RecentPlace } from "@/lib/recent/store";
import styles from "./RecentPlaces.module.css";

/** Records a place view. Renders nothing. */
export function RecentPlaceRecorder({ place }: { place: Omit<RecentPlace, "viewedAt"> }) {
  const { id, slug, name, category, address } = place;
  useEffect(() => { recordRecentPlace({ id, slug, name, category, address }); }, [id, slug, name, category, address]);
  return null;
}

/** "Ви нещодавно дивились" — hidden until there is something to show. */
export function RecentPlaces({ className = "" }: { className?: string }) {
  const [items, setItems] = useState<RecentPlace[]>([]);

  useEffect(() => {
    const refresh = () => setItems(getRecentPlaces());
    refresh();
    return onRecentPlacesChange(refresh);
  }, []);

  if (!items.length) return null;

  return (
    <section className={`${styles.section} ${className}`} aria-labelledby="recent-title">
      <div className={styles.head}>
        <h2 id="recent-title">Ви нещодавно дивились</h2>
        <button type="button" className={styles.clear} onClick={clearRecentPlaces}>Очистити</button>
      </div>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.id}>
            <Link href={`/place/${encodeURIComponent(item.slug)}`} className={styles.item}>
              <small>{CATEGORY_LABELS[item.category] ?? "Заклад"}</small>
              <strong>{item.name}</strong>
              {item.address && <span>{item.address}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
