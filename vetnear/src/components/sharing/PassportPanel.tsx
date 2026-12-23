"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "@/lib/auth/client";
import {
  buildSnapshot,
  normalizePhone,
  normalizeTelegram,
  passportPath,
  type PassportField,
  type PassportSettings,
} from "@/lib/pets/passport";
import { downloadFile, qrMatrix, qrPath, qrPng, qrSvg, type QrMatrix } from "@/lib/pets/qr";
import { loadPassportState, newPassportLink, savePassport, type PassportState } from "@/lib/pets/sharingClient";
import { commitPetChanges } from "@/lib/pets/sync";
import type { PetProfile } from "@/lib/types";
import { PassportView } from "./PassportView";
import s from "./Sharing.module.css";

const FIELD_LABEL: Record<PassportField, { label: string; hint?: string }> = {
  name: { label: "Кличка" },
  species: { label: "Вид" },
  breed: { label: "Порода" },
  photo: { label: "Фото" },
  chipped: { label: "Чи є мікрочип", hint: "Лише «так» або «ні». Номер чипа не показується ніколи." },
  marks: { label: "Особливі прикмети" },
  contact: { label: "Контакт для знахідника", hint: "Телефон або Telegram. Видно всім, у кого є посилання." },
  message: { label: "Коротке повідомлення" },
};
const ORDER: PassportField[] = ["name", "species", "breed", "photo", "chipped", "marks", "contact", "message"];

type Load = { kind: "loading" } | { kind: "failed" } | { kind: "ready"; state: PassportState };

/**
 * «Публічний паспорт»: off by default, owner only, account only. The page
 * strangers see is built on the server from the stored card and these
 * choices; the chip number, health records and notes never reach it.
 */
export function PassportPanel({ pet }: { pet: PetProfile }) {
  const session = useSession();
  const userId = session?.user?.id;
  if (!session?.configured || pet.sharedRole) return null; // members never manage the passport
  if (!userId || !pet.ownerId || pet.ownerId !== userId) {
    return (
      <Shell>
        <p className={s.empty}>
          {userId ? "Паспорт стане доступним, щойно картка збережеться в акаунті." : "Публічний паспорт працює лише з акаунтом: сторінка має жити на сервері, щоб її можна було вимкнути."}
        </p>
        {!userId && <Link href={`/auth?next=${encodeURIComponent(`/my-pets/${pet.id}`)}`} data-key="paper" className={`${s.ghost} mt-3`}>Увійти</Link>}
      </Shell>
    );
  }
  return <PassportBody pet={pet} />;
}

function Shell({ children, status }: { children: React.ReactNode; status?: boolean }) {
  return (
    <section className={`${s.panel} mt-5 rounded-3xl border border-brand-100 bg-white p-5 print:hidden`} aria-labelledby="passport-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={s.kicker}>Публічний паспорт</p>
        {status !== undefined && <span className={status ? s.seal : s.stamp}>{status ? "Увімкнено" : "Вимкнено"}</span>}
      </div>
      <h2 id="passport-title" className={s.title}>QR-паспорт на нашийник</h2>
      <p className={s.lead}>Сторінка для того, хто знайде тварину. Ви обираєте, що на ній видно. Номер чипа, щеплення, медичні записи й адреса туди не потрапляють ніколи.</p>
      {children}
    </section>
  );
}

function PassportBody({ pet }: { pet: PetProfile }) {
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [draft, setDraft] = useState<PassportSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const apply = (state: PassportState) => { setLoad({ kind: "ready", state }); setDraft(state.settings); };
  const refresh = useCallback(async () => {
    const res = await loadPassportState(pet.id);
    if (res.ok) apply(res.data);
    else setLoad({ kind: "failed" });
  }, [pet.id]);
  useEffect(() => { void refresh(); }, [refresh]);

  const preview = useMemo(() => (draft ? buildSnapshot(pet, draft) : null), [pet, draft]);

  if (load.kind === "loading" || !draft) {
    if (load.kind === "failed") {
      return (
        <Shell>
          <p className={s.error} role="alert">Не вдалося завантажити паспорт. Поки немає звʼязку з акаунтом, змінити його не можна.</p>
          <button type="button" className={`${s.link} mt-1`} onClick={() => { setLoad({ kind: "loading" }); void refresh(); }}>Спробувати ще раз</button>
        </Shell>
      );
    }
    return <Shell><div className="mt-3 space-y-2" aria-busy="true" aria-label="Завантажуємо паспорт"><div className="skeleton h-12" /><div className="skeleton h-40" /></div></Shell>;
  }
  if (load.kind !== "ready") return null;
  const { state } = load;
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.settings);

  const persist = async (input: { enabled?: boolean; settings?: PassportSettings }, done: string) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    // The passport is built from the card as stored in the account: save it first.
    const failure = await commitPetChanges();
    if (failure) { setSaving(false); setError(failure); return; }
    const res = await savePassport(pet.id, input);
    setSaving(false);
    if (!res.ok) { setError(res.status === 429 ? "Забагато змін поспіль. Зачекайте кілька хвилин." : "Не вдалося зберегти паспорт. Спробуйте ще раз."); return; }
    apply(res.data);
    setNotice(done);
  };

  const replaceLink = async () => {
    if (!window.confirm("Створити нове посилання? Старе посилання і всі надруковані QR-коди перестануть працювати.")) return;
    setSaving(true);
    setError(null);
    const res = await newPassportLink(pet.id);
    setSaving(false);
    if (!res.ok) { setError("Не вдалося змінити посилання. Спробуйте ще раз."); return; }
    apply(res.data);
    setNotice("Нове посилання готове. Старий QR-код більше не працює — роздрукуйте новий.");
  };

  const setField = (field: PassportField, on: boolean) => setDraft({ ...draft, fields: { ...draft.fields, [field]: on } });
  const contactInvalid = draft.fields.contact && !normalizePhone(draft.phone) && !normalizeTelegram(draft.telegram);

  return (
    <Shell status={state.enabled}>
      <div className={s.form}>
      <fieldset className={s.roles}>
        <legend>Що показати знахідникові</legend>
        {ORDER.map((field) => {
          const unavailable = (field === "photo" && !pet.photoUrl) || (field === "breed" && !pet.breed);
          return (
            <div key={field}>
              <label className={s.check}>
                <input type="checkbox" checked={draft.fields[field]} onChange={(event) => setField(field, event.target.checked)} />
                <span>
                  <strong>{FIELD_LABEL[field].label}</strong>
                  {FIELD_LABEL[field].hint && <span>{FIELD_LABEL[field].hint}</span>}
                  {unavailable && <span>У картці не заповнено — на сторінці не зʼявиться.</span>}
                </span>
              </label>
              {field === "marks" && draft.fields.marks && (
                <textarea className={`${s.field} mt-2`} rows={2} maxLength={300} aria-label="Особливі прикмети" placeholder="Наприклад: біла пляма на грудях, червоний нашийник" value={draft.marks} onChange={(event) => setDraft({ ...draft, marks: event.target.value })} />
              )}
              {field === "contact" && draft.fields.contact && (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className={s.label} htmlFor="passport-phone">Телефон</label>
                    <input id="passport-phone" className={s.field} type="tel" inputMode="tel" autoComplete="tel" placeholder="+380 67 123 45 67" value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} />
                  </div>
                  <div>
                    <label className={s.label} htmlFor="passport-telegram">Telegram</label>
                    <input id="passport-telegram" className={s.field} autoComplete="off" placeholder="@username" value={draft.telegram} onChange={(event) => setDraft({ ...draft, telegram: event.target.value })} />
                  </div>
                  {contactInvalid && <p className={`${s.hint} sm:col-span-2`} role="status">Контакт не зʼявиться: вкажіть український номер (+380…) або імʼя в Telegram.</p>}
                </div>
              )}
              {field === "message" && draft.fields.message && (
                <textarea className={`${s.field} mt-2`} rows={2} maxLength={200} aria-label="Коротке повідомлення" value={draft.message} onChange={(event) => setDraft({ ...draft, message: event.target.value })} />
              )}
            </div>
          );
        })}
      </fieldset>
      </div>

      {error && <p className={s.error} role="alert">{error}</p>}
      {notice && <p className={s.note} role="status">{notice}</p>}

      <div className={`${s.pair} mt-4`}>
        {state.enabled ? (
          <>
            <button type="button" data-key="enamel" className={s.action} disabled={saving || !dirty} onClick={() => { void persist({ settings: draft }, "Зміни збережено. Сторінка вже оновилася."); }}>{saving ? "Зберігаємо…" : "Зберегти зміни"}</button>
            <button type="button" data-key="paper" className={s.ghost} disabled={saving} onClick={() => { void persist({ enabled: false, settings: draft }, "Паспорт вимкнено. Посилання і QR-код більше не відкривають сторінку."); }}>Вимкнути паспорт</button>
          </>
        ) : (
          <>
            <button type="button" data-key="enamel" className={s.action} disabled={saving} onClick={() => { void persist({ enabled: true, settings: draft }, "Паспорт увімкнено. Посилання і QR-код уже працюють."); }}>{saving ? "Зберігаємо…" : "Увімкнути паспорт"}</button>
            <button type="button" data-key="paper" className={s.ghost} disabled={saving || !dirty} onClick={() => { void persist({ settings: draft }, "Налаштування збережено. Паспорт поки вимкнений."); }}>Зберегти без увімкнення</button>
          </>
        )}
      </div>

      {preview && (
        <div className="mt-6">
          <p className={s.kicker}>Так побачить знахідник</p>
          <div className="mt-3"><PassportView snapshot={preview} as="h3" /></div>
        </div>
      )}

      {state.slug && state.enabled && <PassportLink pet={pet} slug={state.slug} busy={saving} onNewLink={() => { void replaceLink(); }} />}
      {state.slug && !state.enabled && <p className={s.empty}>Посилання зараз не працює. Після увімкнення запрацює саме воно — разом із уже надрукованими QR-кодами, якщо такі є. Щоб старі коди не працювали, після увімкнення створіть нове посилання.</p>}
    </Shell>
  );
}

function PassportLink({ pet, slug, busy, onNewLink }: { pet: PetProfile; slug: string; busy: boolean; onNewLink: () => void }) {
  const [matrix, setMatrix] = useState<QrMatrix | null>(null);
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}${passportPath(slug)}`;

  useEffect(() => {
    let cancelled = false;
    void qrMatrix(link).then((m) => { if (!cancelled) setMatrix(m); }).catch(() => {});
    return () => { cancelled = true; };
  }, [link]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* the field stays selectable */ }
  };
  const fileName = `vetnir-pasport-${pet.name.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase() || "tvaryna"}`;

  return (
    <div className="mt-6">
      <p className={s.kicker}>Посилання і QR-код</p>
      <div className={s.qrRow}>
        <div className={s.qr}>
          {matrix
            ? <svg viewBox={`0 0 ${matrix.length + 8} ${matrix.length + 8}`} role="img" aria-label={`QR-код паспорта ${pet.name}`} shapeRendering="crispEdges"><rect width="100%" height="100%" fill="#ffffff" /><path d={qrPath(matrix)} fill="#142f28" /></svg>
            : <div className="skeleton h-full w-full" aria-label="Готуємо QR-код" />}
        </div>
        <div className="min-w-0 flex-1">
          <label className="sr-only" htmlFor="passport-link">Посилання на паспорт</label>
          <input id="passport-link" className={s.field} readOnly value={link} onFocus={(event) => event.currentTarget.select()} />
          <div className="mt-2 flex flex-wrap gap-x-4">
            <button type="button" className={s.link} onClick={() => { void copy(); }}>{copied ? "Скопійовано" : "Копіювати"}</button>
            <a className={s.link} href={passportPath(slug)} target="_blank" rel="noopener noreferrer">Відкрити сторінку</a>
          </div>
        </div>
      </div>
      <div className={`${s.pair} mt-3`}>
        <Link href={`/my-pets/${encodeURIComponent(pet.id)}/passport`} data-key="enamel" className={s.action}>Картка для друку</Link>
        <Link href={`/lost-found/poster?pet=${encodeURIComponent(pet.id)}`} prefetch={false} data-key="paper" className={s.ghost}>Листівка для пошуку A4</Link>
        <button type="button" data-key="paper" className={s.ghost} disabled={!matrix} onClick={() => { if (matrix) downloadFile(qrPng(matrix), `${fileName}.png`); }}>Завантажити PNG</button>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4">
        <button type="button" className={s.link} disabled={!matrix} onClick={() => { if (matrix) downloadFile(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg(matrix))}`, `${fileName}.svg`); }}>Завантажити SVG</button>
        <button type="button" className={`${s.link} ${s.danger}`} disabled={busy} onClick={onNewLink}>Нове посилання</button>
      </div>
    </div>
  );
}
