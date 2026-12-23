"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { GoogleButton } from "@/components/account/GoogleButton";
import { useSession } from "@/lib/auth/client";
import { resolveGate } from "@/lib/auth/shared";
import {
  countLocalGuestPets,
  discardGuestPets,
  flushPetSync,
  getGuestPets,
  importGuestPets,
  onPetSyncStatus,
  startPetSync,
} from "@/lib/pets/sync";
import styles from "./Account.module.css";

/**
 * Wraps the "my pets" area.
 *  - accounts not configured → the old device-only mode, unchanged;
 *  - signed out → a calm invitation to sign in (search stays open to guests);
 *  - signed in → cards come from the account; device-only cards can be moved in.
 */
export function PetsAccountGate({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const pathname = usePathname() ?? "/my-pets";
  const gate = resolveGate(session);
  const userId = session?.user?.id ?? null;
  const [ready, setReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [guestCount, setGuestCount] = useState(0);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (gate !== "signed-in" || !userId) return;
    let cancelled = false;
    const unsubscribe = onPetSyncStatus(setSyncError);
    void startPetSync(userId).finally(() => {
      if (cancelled) return;
      setGuestCount(getGuestPets().length);
      setReady(true);
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [gate, userId]);

  useEffect(() => {
    if (gate === "signed-out") setGuestCount(countLocalGuestPets());
  }, [gate]);

  if (gate === "local") return <>{children}</>;

  if (gate === "loading" || (gate === "signed-in" && !ready)) {
    return (
      <div className={`${styles.wrap} ${styles.wide} space-y-4`} aria-busy="true" aria-label="Завантажуємо ваші картки">
        <div className="skeleton h-24" />
        <div className="skeleton h-40" />
      </div>
    );
  }

  if (gate === "signed-out") {
    return (
      <div className={styles.wrap}>
        <div className={styles.card}>
          <p className={styles.kicker}>Медкартки</p>
          <h1 className={styles.title}>Картки ваших тварин</h1>
          <p className={styles.lead}>
            Увійдіть, щоб зберігати медичні картки в акаунті й бачити їх на будь-якому пристрої.
            Пошук клінік працює й без входу.
          </p>
          <div className={styles.stack}>
            {session?.google ? (
              <>
                <GoogleButton next={pathname} className="w-full" />
                <Link href={`/auth?next=${encodeURIComponent(pathname)}`} className={styles.textButton}>або увійти через email</Link>
              </>
            ) : (
              <Link href={`/auth?next=${encodeURIComponent(pathname)}`} data-key="enamel" className={styles.action}>Увійти або створити акаунт</Link>
            )}
            <Link href="/nearby" data-key="paper" className={styles.ghost}>Знайти клініку без входу</Link>
          </div>
          {guestCount > 0 && (
            <p className={styles.note}>
              На цьому пристрої вже збережено карток: {guestCount}. Після входу ви зможете перенести їх
              в акаунт — нічого не зникне.
            </p>
          )}
          <p className={styles.small}>Без пароля: через Google або за посиланням на пошту.</p>
        </div>
      </div>
    );
  }

  const moveIn = async () => {
    setImporting(true);
    const error = await importGuestPets();
    setImporting(false);
    setGuestCount(0);
    if (error) setSyncError(error);
  };

  return (
    <>
      {(guestCount > 0 || syncError) && (
        <div className={`${styles.wrap} ${styles.wide} space-y-2.5`}>
          {guestCount > 0 && (
            <div className={styles.note}>
              <p className="font-semibold">На цьому пристрої є локальні картки: {guestCount}</p>
              <p className="mt-0.5">Перенести їх у ваш акаунт, щоб вони були доступні всюди?</p>
              <div className={styles.pair}>
                <button type="button" onClick={() => { void moveIn(); }} disabled={importing} data-key="enamel" className={styles.action}>
                  {importing ? "Переносимо…" : "Перенести в акаунт"}
                </button>
                <button type="button" onClick={() => setGuestCount(0)} data-key="paper" className={styles.ghost}>Не зараз</button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm("Видалити локальні картки з цього пристрою? Це не можна скасувати.")) {
                      discardGuestPets();
                      setGuestCount(0);
                    }
                  }}
                  className={`${styles.textButton} ${styles.danger}`}
                >
                  Видалити їх
                </button>
              </div>
            </div>
          )}
          {syncError && (
            <div role="alert" className={`${styles.error} flex flex-wrap items-center justify-between gap-2`}>
              <span>{syncError}</span>
              <button type="button" onClick={() => { void flushPetSync().catch(() => {}); }} className={styles.textButton}>
                Повторити
              </button>
            </div>
          )}
        </div>
      )}
      {children}
    </>
  );
}
