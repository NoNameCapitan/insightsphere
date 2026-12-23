"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteAccountRequest, signOutRequest, useSession } from "@/lib/auth/client";
import { describeProviders } from "@/lib/auth/providers";
import { stopPetSync } from "@/lib/pets/sync";
import type { PetProfile } from "@/lib/types";
import styles from "./Account.module.css";

export function AccountPanel() {
  const session = useSession();
  const router = useRouter();
  const [busy, setBusy] = useState<"out" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [family, setFamily] = useState<PetProfile[] | null>(null);

  if (!session) return <div className={`skeleton ${styles.loading}`} aria-busy="true" />;

  if (!session.configured || !session.user) {
    return (
      <div className={styles.card}>
        <p className={styles.kicker}>Акаунт</p>
        <h1 className={styles.title}>Акаунт</h1>
        <p className={styles.lead}>
          {session.configured ? "Ви не увійшли. Пошук клінік працює й без акаунта." : "Акаунти ще не ввімкнено на цьому сайті."}
        </p>
        {session.configured && <div className={styles.stack}><Link href="/auth?next=/account" data-key="enamel" className={styles.action}>Увійти</Link></div>}
      </div>
    );
  }

  const signOut = async () => {
    setBusy("out");
    await signOutRequest();
    stopPetSync(true);
    router.push("/");
  };

  /** Before deleting: own cards the family also uses are offered for hand-over first. */
  const prepareRemove = async () => {
    setError(null);
    setBusy("delete");
    const res = await fetch("/api/pets", { cache: "no-store", credentials: "same-origin" }).catch(() => null);
    const pets = res?.ok ? ((await res.json().catch(() => ({}))) as { pets?: PetProfile[] }).pets ?? null : null;
    setBusy(null);
    const shared = pets ? pets.filter((pet) => !pet.sharedRole && (pet.familyCount ?? 0) > 0) : null;
    if (shared && shared.length) { setFamily(shared); return; }
    await remove(shared === null);
  };

  const remove = async (unchecked = false) => {
    const text = unchecked
      ? "Видалити акаунт і всі ваші картки тварин назавжди? Якщо ви ділилися картками з родиною, вони зникнуть і в них. Це не можна скасувати."
      : "Видалити акаунт і всі ваші картки тварин назавжди? Картки, якими поділилися з вами, залишаться в їхніх власників. Це не можна скасувати.";
    if (!window.confirm(text)) return;
    setBusy("delete");
    setError(null);
    const ok = await deleteAccountRequest();
    if (!ok) {
      setBusy(null);
      setError("Не вдалося видалити акаунт. Спробуйте ще раз або напишіть нам.");
      return;
    }
    stopPetSync(true);
    router.push("/");
  };

  return (
    <div>
      <section className={styles.card}>
        <p className={styles.kicker}>Ваш акаунт</p>
        <h1 className={styles.title}>Акаунт</h1>
        <dl className={styles.details}>
          <dt>Електронна пошта</dt>
          <dd>{session.user.email ?? "—"}</dd>
          <dt>Спосіб входу</dt>
          <dd>{describeProviders(session.user.providers)}</dd>
        </dl>
        <div className={styles.pair}>
          <Link href="/my-pets" data-key="enamel" className={styles.action}>Мої тварини</Link>
          <button type="button" onClick={() => { void signOut(); }} disabled={busy !== null} data-key="paper" className={styles.ghost}>
            {busy === "out" ? "Виходимо…" : "Вийти"}
          </button>
        </div>
        <p className={styles.small}>Після виходу картки тварин зникнуть з цього пристрою, але залишаться в акаунті.</p>
      </section>

      <section className={styles.card}>
        <h2 className={styles.subtitle}>Дані та приватність</h2>
        <p className={styles.lead}>
          В акаунті зберігаються ваша пошта й картки тварин. Файли, прикріплені до записів, лишаються лише на пристрої, де їх додано.{" "}
          <Link href="/privacy">Політика конфіденційності</Link> · <Link href="/terms">Умови</Link>
        </p>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {family ? (
          <div className={styles.note} role="region" aria-labelledby="family-before-delete">
            <p id="family-before-delete" className="font-semibold">Цими картками користується ваша родина</p>
            <p className="mt-1">Якщо видалити акаунт, вони зникнуть і в родини. Передайте їх комусь із сімʼї — людина має погодитися, на це є 7 днів.</p>
            <ul className="mt-2 grid gap-1">
              {family.map((pet) => (
                <li key={pet.id}>
                  <Link href={`/my-pets/${encodeURIComponent(pet.id)}#family-access-title`} className={styles.inline}>Передати «{pet.name}»</Link>
                  {" "}· у сімʼї {pet.familyCount}
                </li>
              ))}
            </ul>
            <div className={styles.pair}>
              <button type="button" onClick={() => setFamily(null)} data-key="paper" className={styles.ghost}>Не видаляти</button>
              <button type="button" onClick={() => { void remove(); }} disabled={busy !== null} className={`${styles.textButton} ${styles.danger}`}>
                {busy === "delete" ? "Видаляємо…" : "Однаково видалити все"}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => { void prepareRemove(); }} disabled={busy !== null} className={`${styles.textButton} ${styles.danger}`}>
            {busy === "delete" ? "Перевіряємо…" : "Видалити акаунт і всі дані"}
          </button>
        )}
      </section>
    </div>
  );
}
