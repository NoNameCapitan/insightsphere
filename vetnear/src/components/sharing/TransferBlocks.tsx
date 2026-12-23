"use client";

import { useState } from "react";
import { ROLE_LABEL, transferErrorText, type PetAccess } from "@/lib/pets/sharing";
import { acceptTransfer, offerTransfer, withdrawTransfer } from "@/lib/pets/sharingClient";
import { pullPets } from "@/lib/pets/sync";
import type { PetProfile } from "@/lib/types";
import s from "./Sharing.module.css";

const shortDate = (iso: string) => new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long" }).format(new Date(iso));

/** What a hand-over does — the same list for the owner and the recipient. */
function Consequences({ recipient }: { recipient: string | null }) {
  return (
    <ul className={s.consequences}>
      <li>{recipient === null
        ? "Ви станете власником: керуватимете доступом і паспортом, зможете видалити картку."
        : `${recipient} стане власником: керуватиме доступом і паспортом, зможе видалити картку.`}</li>
      <li>Нинішній власник залишиться членом сімʼї з правом редагування. Новий власник зможе змінити цю роль.</li>
      <li>Публічний паспорт вимкнеться, а телефон і Telegram нинішнього власника з нього зітруться.</li>
      <li>Відкриті посилання-запрошення перестануть працювати.</li>
      <li>Решта сімʼї зберігає свій доступ.</li>
    </ul>
  );
}

/** For the member the card is offered to: accept or decline. */
export function TransferOfferCard({ pet, access, onDone }: { pet: PetProfile; access: PetAccess; onDone: (message: string) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const offer = access.transfer!;

  const accept = async () => {
    if (!window.confirm(`Стати власником картки «${pet.name}»?`)) return;
    setBusy(true);
    setError(null);
    const res = await acceptTransfer(pet);
    if (!res.ok || !res.data.ok) {
      setBusy(false);
      setError(res.ok ? transferErrorText(res.data.error) : transferErrorText(res.error));
      return;
    }
    await pullPets();
    await onDone(`Тепер ви власник картки «${pet.name}». Перевірте публічний паспорт: його вимкнено, контакт попереднього власника стерто.`);
  };

  const decline = async () => {
    setBusy(true);
    setError(null);
    const res = await withdrawTransfer(pet);
    setBusy(false);
    if (!res.ok && res.status !== 404) { setError("Не вдалося відхилити. Спробуйте ще раз."); return; }
    await pullPets();
    await onDone("Пропозицію відхилено. Картку й далі веде нинішній власник.");
  };

  return (
    <div className={s.offer} role="region" aria-labelledby="transfer-offer-title">
      <p id="transfer-offer-title" className={s.offerTitle}>Вам пропонують стати власником</p>
      <p className={s.hint}>{access.owner.email ?? "Власник"} хоче передати вам картку «{pet.name}». Пропозиція діє до {shortDate(offer.expiresAt)}.</p>
      <Consequences recipient={null} />
      {error && <p className={s.error} role="alert">{error}</p>}
      <div className={`${s.pair} mt-3`}>
        <button type="button" data-key="enamel" className={s.action} disabled={busy} onClick={() => { void accept(); }}>{busy ? "Зачекайте…" : "Стати власником"}</button>
        <button type="button" data-key="paper" className={s.ghost} disabled={busy} onClick={() => { void decline(); }}>Відхилити</button>
      </div>
    </div>
  );
}

/** For the owner: offer the card to a member, or withdraw an open offer. */
export function OwnerTransfer({ pet, access, onChanged }: { pet: PetProfile; access: PetAccess; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const offer = access.transfer;
  const recipient = offer ? access.members.find((m) => m.userId === offer.toUserId) : null;
  const chosen = access.members.find((m) => m.userId === to);

  if (offer) {
    const withdraw = async () => {
      setBusy(true);
      setError(null);
      const res = await withdrawTransfer(pet);
      setBusy(false);
      if (!res.ok && res.status !== 404) { setError("Не вдалося скасувати. Спробуйте ще раз."); return; }
      await onChanged();
    };
    return (
      <div className={`${s.offer} mt-5`}>
        <p className={s.offerTitle}>Очікує згоди: передача картки</p>
        <p className={s.hint}>
          Ви запропонували картку {recipient?.email ?? "члену сімʼї"} до {shortDate(offer.expiresAt)}. Поки людина не погодиться, власник — ви, і нічого не змінюється.
        </p>
        {error && <p className={s.error} role="alert">{error}</p>}
        <button type="button" className={`${s.link} ${s.danger} mt-1`} disabled={busy} onClick={() => { void withdraw(); }}>Скасувати пропозицію</button>
      </div>
    );
  }

  if (!access.members.length) return null;

  const submit = async () => {
    if (!chosen) { setError("Оберіть, кому передати картку."); return; }
    if (!window.confirm(`Запропонувати ${chosen.email ?? "цій людині"} стати власником картки «${pet.name}»? Нічого не зміниться, доки людина не погодиться.`)) return;
    setBusy(true);
    setError(null);
    const res = await offerTransfer(pet, chosen.userId);
    setBusy(false);
    if (!res.ok) { setError(res.status === 422 ? "Ця людина вже не має доступу до картки. Оновіть сторінку." : "Не вдалося надіслати пропозицію. Спробуйте ще раз."); return; }
    setOpen(false);
    setTo("");
    await onChanged();
  };

  return (
    <div className="mt-5">
      {!open ? (
        <button type="button" className={s.link} onClick={() => setOpen(true)}>Передати картку іншому власнику</button>
      ) : (
        <div className={s.form}>
          <fieldset className={s.roles}>
            <legend>Кому передати картку</legend>
            {access.members.map((m) => (
              <label key={m.userId} className={s.role}>
                <input type="radio" name="transfer-to" value={m.userId} checked={to === m.userId} onChange={() => setTo(m.userId)} />
                <span><strong>{m.email ?? "Без адреси"}</strong><span>{ROLE_LABEL[m.role]}</span></span>
              </label>
            ))}
          </fieldset>
          <p className={s.label}>Що станеться, коли людина погодиться</p>
          <Consequences recipient={chosen?.email ?? "Обраний член сімʼї"} />
          {error && <p className={s.error} role="alert">{error}</p>}
          <div className={`${s.pair} mt-4`}>
            <button type="button" data-key="enamel" className={s.action} disabled={busy || !chosen} onClick={() => { void submit(); }}>{busy ? "Надсилаємо…" : "Запропонувати передачу"}</button>
            <button type="button" data-key="paper" className={s.ghost} disabled={busy} onClick={() => { setOpen(false); setError(null); }}>Скасувати</button>
          </div>
          <p className={s.hint}>Пропозиція діє 7 днів. Людина побачить її у своїй картці.</p>
        </div>
      )}
    </div>
  );
}
