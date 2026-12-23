"use client";

import { useEffect, useState } from "react";
import { readCityBooks, type CityBook } from "@/lib/offline/cityBook";
import { displayPhone } from "@/lib/places/phone";
import styles from "./Offline.module.css";

function savedLabel(iso: string): string {
  return new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Kyiv" }).format(new Date(iso));
}

/** In sight at once; the rest of the twenty wait behind one tap. */
const FIRST = 5;

const entryRow = (entry: CityBook["entries"][number]) => (
  <li key={entry.id} className={styles.entry}>
    <div>
      <p className={styles.name}>{entry.name}</p>
      <p className={styles.bookNote} data-priority={entry.priority || undefined}>
        {entry.note}{entry.municipal && " · комунальна"}
      </p>
      {entry.address && <p className={styles.address}>{entry.address}</p>}
    </div>
    <a href={`tel:${entry.phone.replace(/[^\d+]/g, "")}`} data-key="enamel" className={styles.call} aria-label={`Зателефонувати у ${entry.name}: ${displayPhone(entry.phone)}`}>
      <span>Зателефонувати</span>
      <span className={styles.number}>{displayPhone(entry.phone)}</span>
    </a>
  </li>
);

/**
 * 1.67 · The first 20 urgent numbers of each city the reader opened with the
 * network (up to three cities). Read from this device only; nothing to load.
 */
export function OfflineCityBooks() {
  const [books, setBooks] = useState<CityBook[] | null>(null);
  useEffect(() => { setBooks(readCityBooks()); }, []);
  if (!books) return null;
  if (!books.length) {
    return <p className={styles.bookHint}>Відкрийте «Знайти» у своєму місті, поки є мережа, — 20 найважливіших номерів збережуться тут.</p>;
  }
  return <>{books.map((book) => (
    <section key={book.cityId} className={styles.book} aria-labelledby={`book-${book.cityId}`}>
      <div className={styles.sectionHead}>
        <h2 id={`book-${book.cityId}`}>Перші номери · {book.cityName}</h2>
        <p>Збережено на цьому пристрої {savedLabel(book.savedAt)} · у порядку термінового пошуку</p>
      </div>
      <ol className={styles.bookList}>{book.entries.slice(0, FIRST).map(entryRow)}</ol>
      {book.entries.length > FIRST && <details className={styles.more}>
        <summary>Ще номери: {book.entries.length - FIRST}</summary>
        <ol className={styles.bookList} start={FIRST + 1}>{book.entries.slice(FIRST).map(entryRow)}</ol>
      </details>}
    </section>
  ))}</>;
}
