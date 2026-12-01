"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";
import styles from "./WelcomeGuide.module.css";
import { URGENT_TRANSITION } from "@/lib/motion";

export const WELCOME_KEY = "vetnear:welcome-dismissed";

const STEPS = [
  {
    title: "Терміново — телефонуйте",
    text: "Червона кнопка показує ветклініки поруч і шпаргалку: що сказати лікарю.",
    href: URGENT_RESULTS_HREF,
    action: "Відкрити термінове",
  },
  {
    title: "Знайдіть поруч",
    text: "Шукайте за назвою, районом або на карті. Сердечко зберігає заклад під рукою.",
    href: "/nearby",
    action: "До пошуку",
  },
  {
    title: "Заведіть медкартку",
    text: "Щеплення, вага й нагадування в календар. Без реєстрації — дані в цьому браузері.",
    href: "/my-pets/new",
    action: "Створити картку",
  },
];

/** First-visit guide: three ways in, then it steps aside for good. */
export function WelcomeGuide() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try { setVisible(localStorage.getItem(WELCOME_KEY) !== "1"); }
    catch { setVisible(false); }
  }, []);

  const dismiss = () => {
    setVisible(false);
    try { localStorage.setItem(WELCOME_KEY, "1"); } catch { /* fine: it simply shows again */ }
  };

  if (!visible) return null;

  return (
    <section className={styles.guide} aria-labelledby="welcome-title">
      <div className={styles.head}>
        <p className={styles.kicker}>Вперше тут?</p>
        <h2 id="welcome-title">VetNear за <em>три кроки</em></h2>
      </div>
      <ol className={styles.steps}>
        {STEPS.map((step, index) => (
          <li key={step.href} data-urgent={index === 0 || undefined}>
            <span className={styles.number} aria-hidden="true">{index + 1}</span>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
            <Link href={step.href} className={styles.link} onClick={dismiss} transitionTypes={index === 0 ? URGENT_TRANSITION : undefined}>{step.action} <span aria-hidden="true">→</span></Link>
          </li>
        ))}
      </ol>
      <button type="button" className={styles.dismiss} onClick={dismiss}>Зрозуміло, сховати</button>
    </section>
  );
}
