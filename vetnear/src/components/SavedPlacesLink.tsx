"use client";

import Link from "next/link";
import { useFavoritePlaces } from "@/lib/favorites/useFavoritePlaces";
import styles from "./SavedPlaces.module.css";

/** Entry to /saved; the count appears only after the browser list has been read (never on the server). */
export function SavedPlacesLink({ label = "Збережені" }: { label?: string }) {
  const { ids, loaded, issue } = useFavoritePlaces();
  const count = loaded && !issue && ids.length > 0 ? ids.length : null;
  return (
    <Link href="/saved" className={styles.entry} aria-label={count ? `Збережені місця: ${count}` : "Збережені місця"}>
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M6 3h12v18l-6-4-6 4V3Z" /></svg>
      {label}{count ? <span className={styles.entryCount}>{count}</span> : null}
    </Link>
  );
}
