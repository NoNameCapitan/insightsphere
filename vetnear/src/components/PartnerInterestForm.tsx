"use client";

import { useState } from "react";
import styles from "./PartnerInterest.module.css";

const PLANS = [
  { id: "verified", label: "Verified" },
  { id: "promoted", label: "Promoted" },
  { id: "network", label: "Для мережі" },
] as const;

const field = styles.field;
const label = styles.label;

/** "I want Verified / Promoted": leaves a contact; a person calls back. */
export function PartnerInterestForm() {
  const [placeName, setPlaceName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [plan, setPlan] = useState<(typeof PLANS)[number]["id"]>("verified");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setState("sending");
    const res = await fetch("/api/partner-interest", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ placeName, phone, email, plan }),
    }).catch(() => null);
    if (res?.ok) { setState("sent"); return; }
    setState("idle");
    setError(
      res?.status === 422 ? "Перевірте назву, телефон і пошту."
        : res?.status === 429 ? "Забагато запитів. Спробуйте за кілька хвилин."
          : "Не вдалося надіслати запит. Спробуйте ще раз трохи пізніше.",
    );
  };

  if (state === "sent") {
    return (
      <p role="status" className={styles.sent}>
        Запит отримано. Ми звʼяжемось для рахунку протягом двох робочих днів — зателефонуємо або напишемо на пошту.
        Якщо заклад ще не додано, додайте його зараз: модерація йде паралельно.
      </p>
    );
  }

  return (
    <form onSubmit={(event) => { void submit(event); }} className={styles.form}>
      <div>
        <span className={label}>Який тариф цікавить</span>
        <div className={styles.plans} role="group" aria-label="Тариф">
          {PLANS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={plan === item.id}
              onClick={() => setPlan(item.id)}
              className={styles.plan}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className={label} htmlFor="interest-name">Назва закладу</label>
        <input id="interest-name" required minLength={2} maxLength={120} className={field} value={placeName} onChange={(e) => setPlaceName(e.target.value)} />
      </div>
      <div className={styles.pair}>
        <div>
          <label className={label} htmlFor="interest-phone">Телефон</label>
          <input id="interest-phone" type="tel" inputMode="tel" autoComplete="tel" required className={field} placeholder="+380…" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <label className={label} htmlFor="interest-email">Пошта</label>
          <input id="interest-email" type="email" autoComplete="email" required className={field} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      </div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <button type="submit" disabled={state === "sending"} className={styles.submit}>
        {state === "sending" ? "Надсилаємо…" : "Надіслати запит"}
      </button>
      <p className={styles.note}>Запит ні до чого не зобовʼязує й нічого не змінює в профілі. Оплата передоплатою за рахунком.</p>
    </form>
  );
}
