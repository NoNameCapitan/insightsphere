import Image from "next/image";
import Link from "next/link";
import styles from "./Readiness.module.css";

const scenarios = [
  { title: "Укриття під час тривоги", detail: "Перевірити статус і доступність маршруту", href: "/nearby#shelter" },
  { title: "Тварина вкусила людину", detail: "Знайти пункти антирабічної допомоги", href: "/kyiv-updates#animal-bite" },
  { title: "Знайшли тварину", detail: "Перевірити реєстр і знайти, де зчитати чип", href: "/lost-found" },
];

export function EmergencyReadinessRail() {
  return (
    <section className={styles.section} aria-labelledby="readiness-title">
      <div className={styles.panel} data-reveal="plate">
        <div className={styles.spread}>
          <h2 id="readiness-title">Безпека у місті</h2>
          {/* A hand and a paw meeting: the hand comes from the left, the paw from the right,
              and once together they hold on with a slow, steady pulse. */}
          <div className={styles.print} aria-hidden="true">
            <span className={styles.warmth} />
            <Image src="/atlas/care-hands-cut.webp" width={770} height={305} sizes="(min-width: 780px) 340px, 165px"
              alt="" className={`${styles.half} ${styles.hand}`} unoptimized />
            <Image src="/atlas/care-hands-cut.webp" width={770} height={305} sizes="(min-width: 780px) 340px, 165px"
              alt="" className={`${styles.half} ${styles.paw}`} unoptimized />
          </div>
        </div>
        <ul className={styles.list} data-reveal-stagger>
          {scenarios.map(({ title, detail, href }) => (
            <li key={href}>
              <Link href={href} className={styles.link}>
                <span><strong>{title}</strong><small>{detail}</small></span>
                <svg className={styles.arrow} aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M5 19 19 5M6 5h13v13" /></svg>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
