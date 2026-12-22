import Link from "next/link";
import { SPECIES } from "@/lib/care/species";
import type { Species } from "@/lib/care/types";
import styles from "./Care.module.css";

const GROUPS: Species["group"][] = ["Класичні", "Дрібні ссавці", "Птахи", "Рептилії"];

export function speciesTags(s: Species): string[] {
  const t = s.traits;
  return [
    t.beginner ? "Для першого досвіду" : "Для досвідчених",
    t.needsCompany ? "Потрібна пара" : null,
    t.nocturnal ? "Активний уночі" : null,
    t.noise === 1 ? "Тихий" : t.noise === 3 ? "Голосний" : null,
    !t.furAllergen ? "Без шерсті" : null,
    t.exoticVet ? "Ветеринар для екзотів" : null,
  ].filter(Boolean) as string[];
}

/** Printed index of the species guides, grouped like an atlas appendix. */
export function SpeciesIndex() {
  return (
    <div className={styles.index} data-reveal-stagger>
      {GROUPS.map((group) => (
        <section key={group} className={styles.indexGroup} aria-label={group}>
          <h3>{group}</h3>
          <ul>
            {SPECIES.filter((s) => s.group === group).map((s) => (
              <li key={s.id}>
                <Link href={`/care/${s.id}`} className={styles.entry}>
                  <strong>{s.name}</strong>
                  <span>{s.traits.lifespan[0]}–{s.traits.lifespan[1]} р.</span>
                  <small>{s.lead}</small>
                  <span className={styles.tags}>{speciesTags(s).map((tag) => <span key={tag} className={styles.tag}>{tag}</span>)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
