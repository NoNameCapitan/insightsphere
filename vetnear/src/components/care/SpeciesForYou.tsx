"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fitLabel, matchSpecies, readProfile, type MatchResult } from "@/lib/care/match";
import { SPECIES_BY_ID } from "@/lib/care/species";
import type { SpeciesId } from "@/lib/care/types";
import styles from "./Care.module.css";

/** Personal notes on a species guide, from the owner's saved answers. */
export function SpeciesForYou({ id }: { id: SpeciesId }) {
  const [result, setResult] = useState<MatchResult | null | undefined>(undefined);
  useEffect(() => {
    const profile = readProfile();
    setResult(profile ? matchSpecies(SPECIES_BY_ID[id], profile) : null);
  }, [id]);

  if (result === undefined) return null;
  if (result === null) {
    return (
      <section className={styles.panel} aria-labelledby="for-you">
        <h2 id="for-you">Чи підійде вам?</h2>
        <p className={styles.small}>Дайте відповідь на девʼять коротких запитань — і тут зʼявляться поради саме для вашого способу життя.</p>
        <Link href="/care#match" className={styles.textLink}>Пройти підбір →</Link>
      </section>
    );
  }
  return (
    <section className={styles.panel} aria-labelledby="for-you">
      <h2 id="for-you">Для вас: {fitLabel(result.score).toLowerCase()}</h2>
      {result.pros.length > 0 && <ul className={styles.plus}>{result.pros.slice(0, 3).map((t) => <li key={t}>{t}</li>)}</ul>}
      {result.cautions.length > 0 && <ul className={`${styles.minus} mt-2`}>{result.cautions.slice(0, 4).map((t) => <li key={t}>{t}</li>)}</ul>}
      <Link href="/care#match" className={`${styles.textLink} mt-2 inline-block text-sm`}>Змінити відповіді</Link>
    </section>
  );
}
