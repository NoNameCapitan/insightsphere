import Link from "next/link";
import { HandAndPaw } from "./HandAndPaw";
import styles from "./Readiness.module.css";

const scenarios = [
  { title: "Укриття під час тривоги", detail: "Перевірити статус і доступність маршруту", href: "/nearby#shelter" },
  { title: "Тварина вкусила людину", detail: "Знайти пункти антирабічної допомоги", href: "/kyiv-updates#animal-bite" },
  { title: "Знайшли тварину", detail: "Перевірити реєстр і знайти, де зчитати чип", href: "/lost-found" },
];

export function EmergencyReadinessRail() {
  return (
    <section className={styles.section} aria-labelledby="readiness-title">
      <div className={styles.panel}>
        <div className={styles.spread}>
          <h2 id="readiness-title">Безпека у місті</h2>
          <HandAndPaw />
        </div>
        <ul className={styles.list}>
          {scenarios.map(({ title, detail, href }) => (
            <li key={href}>
              <Link href={href} className={styles.link}>
                <strong>{title}</strong><small>{detail}</small>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
