"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GoogleButton } from "@/components/account/GoogleButton";
import styles from "@/components/account/Account.module.css";
import { useSession } from "@/lib/auth/client";
import { ANIMAL_LABELS } from "@/lib/labels";
import { ROLE_HINT, ROLE_LABEL, inviteErrorText, isMemberRole } from "@/lib/pets/sharing";
import { acceptInvite, previewInvite, type InvitePreview } from "@/lib/pets/sharingClient";
import { pullPets } from "@/lib/pets/sync";
import type { AnimalType } from "@/lib/types";

const TOKEN = /^[A-Za-z0-9_-]{24,64}$/;

type View =
  | { kind: "checking" }
  | { kind: "invite"; preview: InvitePreview; mine: boolean }
  | { kind: "error"; text: string };

/**
 * Where an invitation link lands. Nothing about the card is shown before
 * sign-in; after it, the server says what the link is for, and only an
 * explicit «Прийняти» adds the card to this account.
 */
export default function ShareInvitePage() {
  const { token = "" } = useParams<{ token: string }>();
  const router = useRouter();
  const session = useSession();
  const signedIn = Boolean(session?.user);
  const [view, setView] = useState<View>({ kind: "checking" });
  const [accepting, setAccepting] = useState(false);
  const path = `/share/${token}`;

  useEffect(() => {
    if (!signedIn) return;
    if (!TOKEN.test(token)) { setView({ kind: "error", text: inviteErrorText("not_found") }); return; }
    let cancelled = false;
    void previewInvite(token).then((res) => {
      if (cancelled) return;
      if (!res.ok) { setView({ kind: "error", text: res.status === 429 ? "Забагато спроб. Зачекайте хвилину й оновіть сторінку." : "Не вдалося перевірити запрошення. Оновіть сторінку." }); return; }
      const preview = res.data;
      if (!preview.ok) { setView({ kind: "error", text: inviteErrorText(preview.error) }); return; }
      if (preview.status === "open") setView({ kind: "invite", preview, mine: false });
      else if (preview.status === "accepted") setView({ kind: "invite", preview, mine: true });
      else setView({ kind: "error", text: inviteErrorText(preview.status) });
    });
    return () => { cancelled = true; };
  }, [signedIn, token]);

  const accept = async () => {
    setAccepting(true);
    const res = await acceptInvite(token);
    if (!res.ok || !res.data.ok || !res.data.petId) {
      setAccepting(false);
      setView({ kind: "error", text: res.ok ? inviteErrorText(res.data.error) : "Не вдалося прийняти запрошення. Перевірте зʼєднання." });
      return;
    }
    await pullPets();
    router.replace(`/my-pets/${encodeURIComponent(res.data.petId)}`);
  };

  if (!session) {
    return <div className={styles.wrap} aria-busy="true" aria-label="Перевіряємо запрошення"><div className={`skeleton ${styles.loading}`} /></div>;
  }

  if (!session.configured) {
    return (
      <div className={styles.wrap}>
        <div className={styles.card}>
          <p className={styles.kicker}>Запрошення</p>
          <h1 className={styles.title}>Спільний доступ недоступний</h1>
          <p className={styles.lead}>На цьому сайті акаунти вимкнені, тому картками можна користуватися лише на своєму пристрої.</p>
          <div className={styles.stack}><Link href="/my-pets" data-key="paper" className={styles.ghost}>До моїх тварин</Link></div>
        </div>
      </div>
    );
  }

  if (!signedIn) {
    return (
      <div className={styles.wrap}>
        <div className={styles.card}>
          <p className={styles.kicker}>Запрошення</p>
          <h1 className={styles.title}>Вас запросили до медкартки</h1>
          <p className={styles.lead}>
            Хтось із родини ділиться з вами медичною карткою тварини. Щоб побачити, чия це картка, і прийняти
            запрошення, увійдіть або створіть акаунт.
          </p>
          <div className={styles.stack}>
            {session.google ? (
              <>
                <GoogleButton next={path} className="w-full" />
                <Link href={`/auth?next=${encodeURIComponent(path)}`} className={styles.textButton}>або увійти через email</Link>
              </>
            ) : (
              <Link href={`/auth?next=${encodeURIComponent(path)}`} data-key="enamel" className={styles.action}>Увійти або створити акаунт</Link>
            )}
          </div>
          <p className={styles.small}>Посилання працює один раз і діє 7 днів. Ваші власні картки ніхто не побачить.</p>
        </div>
      </div>
    );
  }

  if (view.kind === "checking") {
    return <div className={styles.wrap} aria-busy="true" aria-label="Перевіряємо запрошення"><div className={`skeleton ${styles.loading}`} /></div>;
  }

  if (view.kind === "error") {
    return (
      <div className={styles.wrap}>
        <div className={styles.card}>
          <p className={styles.kicker}>Запрошення</p>
          <h1 className={styles.title}>Посилання не спрацювало</h1>
          <p className={styles.error} role="alert">{view.text}</p>
          <div className={styles.stack}><Link href="/my-pets" data-key="paper" className={styles.ghost}>До моїх тварин</Link></div>
        </div>
      </div>
    );
  }

  const { preview, mine } = view;
  const role = isMemberRole(preview.role) ? preview.role : "viewer";
  const species = preview.species && preview.species in ANIMAL_LABELS ? ANIMAL_LABELS[preview.species as AnimalType] : null;
  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        <p className={styles.kicker}>Запрошення</p>
        <h1 className={styles.title}>Медкартка {preview.petName}</h1>
        {species && <p className={styles.lead}>{species}</p>}
        <dl className={styles.details}>
          <dt>Ваша роль</dt>
          <dd>{ROLE_LABEL[role]}</dd>
          <dt>Що це означає</dt>
          <dd>{ROLE_HINT[role]} Видаляти картку й керувати доступом може лише власник.</dd>
        </dl>
        {preview.emailBound && !mine && <p className={styles.note}>Запрошення призначене для конкретної адреси. Якщо ви ввійшли з іншою, прийняти його не вийде.</p>}
        <div className={styles.pair}>
          <button type="button" data-key="enamel" className={styles.action} disabled={accepting} onClick={() => { void accept(); }}>
            {accepting ? "Додаємо…" : mine ? "Відкрити картку" : "Прийняти"}
          </button>
          <Link href="/my-pets" data-key="paper" className={styles.ghost}>Не зараз</Link>
        </div>
        <p className={styles.small}>Вийти зі спільного доступу можна будь-коли в самій картці.</p>
      </div>
    </div>
  );
}
