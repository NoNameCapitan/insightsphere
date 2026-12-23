"use client";

import Link from "next/link";
import { useState } from "react";
import { GoogleButton } from "@/components/account/GoogleButton";
import { requestMagicLink, useSession } from "@/lib/auth/client";
import { AUTH_ERROR_TEXT, normalizeEmail, type AuthErrorCode } from "@/lib/auth/shared";
import styles from "./Account.module.css";

const asCode = (value: string | undefined): AuthErrorCode | null =>
  value && value in AUTH_ERROR_TEXT ? (value as AuthErrorCode) : value ? "unknown" : null;

/**
 * One calm screen for sign-up and sign-in. Google is the main action; the
 * e-mail link stays as a quiet second path (and the only one when Google is
 * not enabled for the project).
 */
export function AuthForm({ next, initialError }: { next: string; initialError?: string }) {
  const session = useSession();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AuthErrorCode | null>(asCode(initialError));
  // After a Google problem the e-mail path is opened straight away.
  const [emailOpen, setEmailOpen] = useState(initialError === "provider" || initialError === "linking" || initialError === "invalid");
  const google = Boolean(session?.google);
  const showEmail = emailOpen || (session !== null && !google);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const clean = normalizeEmail(email);
    if (!clean) { setError("invalid"); return; }
    setBusy(true);
    setError(null);
    const result = await requestMagicLink(clean, next);
    setBusy(false);
    if (result.ok) setSentTo(clean);
    else setError(asCode(result.error));
  };

  if (session && !session.configured) {
    return (
      <div>
        <p className={styles.kicker}>Акаунт</p>
        <h1 className={styles.title}>Акаунти ще не ввімкнено</h1>
        <p className={styles.lead}>{AUTH_ERROR_TEXT.config}</p>
        <div className={styles.stack}><Link href="/nearby" data-key="enamel" className={styles.action}>Знайти клініку</Link></div>
      </div>
    );
  }

  if (session?.user) {
    return (
      <div>
        <p className={styles.kicker}>Акаунт</p>
        <h1 className={styles.title}>Ви вже увійшли</h1>
        <p className={`${styles.lead} break-all`}>{session.user.email}</p>
        <div className={styles.stack}>
          <Link href={next} data-key="enamel" className={styles.action}>Продовжити</Link>
          <Link href="/account" data-key="paper" className={styles.ghost}>Акаунт</Link>
        </div>
      </div>
    );
  }

  if (sentTo) {
    return (
      <div role="status">
        <p className={styles.kicker}>Лист надіслано</p>
        <h1 className={styles.title}>Перевірте пошту</h1>
        <p className={styles.lead}>
          Ми надіслали посилання для входу на <strong className="break-words">{sentTo}</strong>.
          Відкрийте лист і натисніть кнопку — ви повернетесь сюди вже в акаунті.
        </p>
        <p className={styles.small}>Лист не прийшов за хвилину? Перевірте «Спам» або надішліть ще раз.</p>
        <button type="button" onClick={() => setSentTo(null)} className={styles.textButton}>Вказати іншу адресу</button>
      </div>
    );
  }

  return (
    <div>
      <p className={styles.kicker}>Акаунт «Ветнір»</p>
      <h1 className={styles.title}>Увійти у Ветнір</h1>
      <p className={styles.lead}>
        Щоб зберігати картки тварин і бачити їх на будь-якому пристрої. Пошук клінік працює без акаунта.
      </p>
      {error && <p role="alert" className={styles.error}>{AUTH_ERROR_TEXT[error]}</p>}

      {/* Fixed-height slot: the layout does not jump while the session loads. */}
      {session === null ? (
        <div className="skeleton mt-5 h-[52px]" aria-hidden />
      ) : google ? (
        <GoogleButton next={next} className="mt-5 w-full" />
      ) : null}

      {google && !showEmail && (
        <button type="button" onClick={() => setEmailOpen(true)} className={styles.textButton}>
          або увійти через email
        </button>
      )}

      {showEmail && (
        <form onSubmit={(event) => { void submit(event); }} noValidate>
          {google && <p className={styles.divider}>або через email</p>}
          <label htmlFor="auth-email" className={styles.label}>Електронна пошта</label>
          <input
            id="auth-email"
            type="email"
            name="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className={styles.field}
          />
          <button type="submit" disabled={busy} className={google ? styles.ghost : styles.action}>
            {busy ? "Надсилаємо…" : "Надіслати посилання для входу"}
          </button>
          <p className={styles.small}>Без пароля: надішлемо одноразове посилання.</p>
        </form>
      )}

      <p className={styles.small}>
        Продовжуючи, ви погоджуєтесь з <Link href="/terms">умовами</Link> та{" "}
        <Link href="/privacy">політикою конфіденційності</Link>.
      </p>
    </div>
  );
}
