import Link from "next/link";
import { speciesForAnimalType } from "@/lib/care/species";
import type { PetProfile } from "@/lib/types";
import styles from "./Care.module.css";

/** On a medical card: the right care guide(s) for this animal, one routine tip and one fact. */
export function CareTipsForPet({ pet }: { pet: PetProfile }) {
  const guides = speciesForAnimalType(pet.animalType);
  if (!guides.length) return null;
  const main = guides[0];
  return (
    <section className={`${styles.panel} mt-4`} aria-labelledby="care-tips">
      <h2 id="care-tips">Догляд: поради атласу</h2>
      {guides.length === 1 ? (
        <>
          <ul className={`${styles.points} !text-sm`}>
            <li>{main.routine.points[0]}</li>
            <li>{main.feeding.points[0]}</li>
          </ul>
          <p className={`${styles.small} italic`}>Чи знали ви? {main.facts[0]}</p>
          <Link href={`/care/${main.id}`} className={`${styles.textLink} mt-2 inline-block text-sm`}>Посібник: {main.name} →</Link>
        </>
      ) : (
        <>
          <p className={styles.small}>Оберіть свій вид — поради відрізняються:</p>
          <div className={`${styles.options} mt-2`}>
            {guides.map((g) => <Link key={g.id} href={`/care/${g.id}`} className={styles.tag}>{g.name}</Link>)}
          </div>
        </>
      )}
    </section>
  );
}
