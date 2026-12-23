"use client";

import { useState } from "react";
import Link from "next/link";
import { type Branch, type ConsultPlan, CONSULT_PLANS, PLAN_NAMES } from "@/lib/partners/branches";
import { wishNote } from "@/lib/partners/automations";
import styles from "./PartnerInterest.module.css";

const PLANS = CONSULT_PLANS.map(id => ({ id, label: PLAN_NAMES[id] }));

const field = styles.field;
const label = styles.label;

/** "I want Verified / Promoted": leaves a contact; a person calls back. */
export function PartnerInterestForm({ branch, initialPlan="free", wishes=[], onBack }: { branch: Branch; initialPlan?: ConsultPlan; wishes?: string[]; onBack: () => void }) {
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [plan, setPlan] = useState<ConsultPlan>(initialPlan);
  const [consent, setConsent] = useState(false);
  const [receipt, setReceipt] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (state === "sending") return;
    setError(null);
    setState("sending");
    const res = await fetch("/api/partner-interest", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ placeName: branch.name, placeId: branch.id, phone, email, plan, representativeConfirmed: consent, consentModeration: consent, note: wishNote(wishes) }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (res?.status === 201 && data?.ok === true && typeof data.id === "string" && data.id.trim()) { setReceipt(data.id); setState("sent"); return; }
    setState("idle");
    setError(
      res?.status === 409 ? "Картка більше недоступна. Поверніться до пошуку філії." : res?.status === 422 ? "Перевірте підтвердження, телефон і пошту."
        : res?.status === 429 ? "Забагато запитів. Спробуйте за кілька хвилин."
          : "Не вдалося надіслати запит. Спробуйте ще раз трохи пізніше.",
    );
  };

  if (state === "sent") {
    return (
      <div role="status" tabIndex={-1} ref={el=>{el?.focus();}} className={styles.sent}>
        <h1 className="font-display text-2xl">Запит отримано</h1>
        <p className="mt-3">Філія: {branch.name}, {branch.address}. Модератор перевірить ваш зв’язок із закладом і використає залишені контакти для відповіді.</p>
        <p className="mt-3 break-all">Очікує перевірки · Номер: {receipt}</p>
        <Link href="/nearby" className="btn btn-ghost mt-4">До каталогу</Link>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => { void submit(event); }} className={styles.form}>
      <button type="button" disabled={state === "sending"} className="min-h-11 text-left text-sm font-semibold text-brand" onClick={onBack}>← Змінити філію</button>
      <div><h1 className="font-display text-2xl font-bold">{branch.name}</h1><p className="text-sm">{branch.address}</p></div>
      <details open={initialPlan !== "free"}>
        <summary className="cursor-pointer py-2 text-sm font-semibold">{PLAN_NAMES[plan]} · Змінити план</summary>
        <div className={styles.plans} role="group" aria-label="Тариф">
          {PLANS.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={state==="sending"} aria-pressed={plan === item.id}
              onClick={() => setPlan(item.id)}
              className={styles.plan}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className={styles.note}>{plan === "verified" ? "449 ₴ на місяць за розширені можливості. Перевірка прийому проводиться окремо." : plan === "promoted" ? "Просування діє лише у звичайному пошуку." : "Оплата на етапі заявки не потрібна."}</p>
      </details>
      <div className={styles.pair}>
        <div>
          <label className={label} htmlFor="interest-phone">Телефон</label>
          <input id="interest-phone" disabled={state==="sending"} type="tel" inputMode="tel" autoComplete="tel" required className={field} placeholder="+380…" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <label className={label} htmlFor="interest-email">Пошта</label>
          <input id="interest-email" disabled={state==="sending"} type="email" autoComplete="email" required className={field} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
      </div>
      {wishes.length > 0 && <p className={styles.note}>{wishNote(wishes)}. Ці функції ще не працюють, ваш вибір допоможе визначити черговість.</p>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <label className={label}><input type="checkbox" disabled={state==="sending"} required checked={consent} onChange={e => setConsent(e.target.checked)} /> Я представляю цю філію та погоджуюся на перевірку контактів.</label>
      <button type="submit" disabled={state === "sending"} data-key="enamel" className={styles.submit}>
        {state === "sending" ? "Надсилаємо…" : "Надіслати запит"}
      </button>
      <p className={styles.note}>Ви отримаєте номер запиту. Модератор перевірить ваш зв’язок із філією до зміни профілю. Кошти не списуються.</p>
    </form>
  );
}
