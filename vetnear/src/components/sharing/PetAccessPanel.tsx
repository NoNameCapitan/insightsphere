"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "@/lib/auth/client";
import {
  ROLE_HINT,
  ROLE_LABEL,
  type InviteSummary,
  type MemberRole,
  type PetAccess,
} from "@/lib/pets/sharing";
import {
  changeRole,
  createInvite,
  loadAccess,
  removeMember,
  revokeInvite,
  roleOf,
} from "@/lib/pets/sharingClient";
import { pullPets } from "@/lib/pets/sync";
import type { PetProfile } from "@/lib/types";
import s from "./Sharing.module.css";
import { OwnerTransfer, TransferOfferCard } from "./TransferBlocks";

const shortDate = (iso: string) => new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long" }).format(new Date(iso));

type State =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ready"; access: PetAccess; invites: InviteSummary[] };

/**
 * «Сімейний доступ» in a medical card: who owns the card, who else sees it,
 * and — for the owner — invitations by link. Nothing is offered until the
 * server has said who you are for this card (fail closed).
 */
export function PetAccessPanel({ pet }: { pet: PetProfile }) {
  const session = useSession();
  const userId = session?.user?.id ?? null;

  if (!session || !session.configured) return null; // device-only mode: sharing does not exist
  if (!userId) {
    return (
      <Shell>
        <p className={s.lead}>Поділитися карткою з родиною можна після входу в акаунт: тоді вона синхронізується між вами.</p>
        <Link href={`/auth?next=${encodeURIComponent(`/my-pets/${pet.id}`)}`} data-key="paper" className={`${s.ghost} mt-3`}>Увійти, щоб поділитися</Link>
      </Shell>
    );
  }
  if (!pet.ownerId) {
    return (
      <Shell>
        <p className={s.empty}>Картка ще зберігається в акаунт. Запросити родину можна, щойно збереження завершиться.</p>
      </Shell>
    );
  }
  return <AccessBody pet={pet} userId={userId} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section className={`${s.panel} mt-5 rounded-3xl border border-brand-100 bg-white p-5 print:hidden`} aria-labelledby="family-access-title">
      <p className={s.kicker}>Сімейний доступ</p>
      <h2 id="family-access-title" className={s.title}>Хто бачить картку</h2>
      {children}
    </section>
  );
}

function AccessBody({ pet, userId }: { pet: PetProfile; userId: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [notice, setNotice] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const cachedRole = roleOf(pet);
  const { id, ownerId } = pet;
  const pulled = useRef(false);

  const refresh = useCallback(async () => {
    const res = await loadAccess({ id, ownerId });
    if (!res.ok) { setState({ kind: "failed" }); return; }
    setState({ kind: "ready", access: res.data.access, invites: res.data.invites ?? [] });
    // The owner changed this member's role meanwhile: bring the card up to date (once).
    if (res.data.access.you !== cachedRole && !pulled.current) { pulled.current = true; void pullPets(); }
  }, [id, ownerId, cachedRole]);

  useEffect(() => { void refresh(); }, [refresh]);

  if (state.kind === "loading") {
    return <Shell><div className="mt-3 space-y-2" aria-busy="true" aria-label="Перевіряємо доступ"><div className="skeleton h-12" /><div className="skeleton h-12" /></div></Shell>;
  }
  if (state.kind === "failed") {
    return (
      <Shell>
        <p className={s.error} role="alert">Не вдалося перевірити, хто має доступ. Поки перевірки немає, керування доступом вимкнене.</p>
        <button type="button" className={`${s.link} mt-1`} onClick={() => { setState({ kind: "loading" }); void refresh(); }}>Спробувати ще раз</button>
      </Shell>
    );
  }

  const { access, invites } = state;
  const isOwner = access.you === "owner";

  const act = async (run: () => Promise<{ ok: boolean }>, failure: string) => {
    setBusy(true);
    setNotice(null);
    const res = await run();
    setBusy(false);
    if (!res.ok) setNotice(failure);
    await refresh();
    return res.ok;
  };

  const leave = async () => {
    if (!window.confirm(`Вийти зі спільного доступу до картки «${pet.name}»? Картка зникне з ваших тварин. Повернутися можна лише за новим запрошенням.`)) return;
    setBusy(true);
    const res = await removeMember(pet, userId);
    if (!res.ok) { setBusy(false); setNotice("Не вдалося вийти. Перевірте зʼєднання і спробуйте ще раз."); return; }
    await pullPets();
    router.push("/my-pets");
  };

  return (
    <Shell>
      <p className={s.lead}>
        {isOwner
          ? "Члени сімʼї бачать картку у своїх «Моїх тваринах». Видалити картку, керувати доступом і паспортом можете лише ви."
          : `Картку веде власник. ${access.you === "editor" ? "Ви можете змінювати дані й записи." : "Ви бачите картку, але не змінюєте її."}`}
      </p>
      {success && <p className={s.note} role="status">{success}</p>}
      {!isOwner && access.transfer?.toUserId === userId && (
        <TransferOfferCard pet={pet} access={access} onDone={async (message) => { setSuccess(message); await refresh(); }} />
      )}

      <ul className={s.list} aria-label="Люди з доступом">
        <li className={s.row}>
          <div className={s.who}>
            <strong>{access.owner.email ?? "Власник"}{isOwner && <span className={s.you}>Ви</span>}</strong>
            <span>{ROLE_LABEL.owner}</span>
          </div>
        </li>
        {access.members.map((member) => {
          const self = member.userId === userId;
          return (
            <li key={member.userId} className={s.row}>
              <div className={s.who}>
                <strong>{member.email ?? "Без адреси"}{self && <span className={s.you}>Ви</span>}</strong>
                <span>{ROLE_LABEL[member.role]} · з {shortDate(member.joinedAt)}</span>
              </div>
              {isOwner && (
                <div className={s.controls}>
                  <label className="sr-only" htmlFor={`role-${member.userId}`}>Роль для {member.email}</label>
                  <select
                    id={`role-${member.userId}`}
                    className={s.select}
                    value={member.role}
                    disabled={busy}
                    onChange={(event) => { void act(() => changeRole(pet, member.userId, event.target.value as MemberRole), "Роль не змінено. Спробуйте ще раз."); }}
                  >
                    <option value="editor">{ROLE_LABEL.editor}</option>
                    <option value="viewer">{ROLE_LABEL.viewer}</option>
                  </select>
                  <button
                    type="button"
                    className={`${s.link} ${s.danger}`}
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`Закрити доступ для ${member.email ?? "цієї людини"}? Картка зникне з їхніх тварин.`)) {
                        void act(() => removeMember(pet, member.userId), "Доступ не закрито. Спробуйте ще раз.");
                      }
                    }}
                  >
                    Закрити доступ
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!access.members.length && <p className={s.empty}>Поки що картку бачите лише ви.</p>}

      {notice && <p className={s.error} role="alert">{notice}</p>}

      {isOwner
        ? <><OwnerInvites pet={pet} invites={invites} busy={busy} onChanged={refresh} act={act} /><OwnerTransfer pet={pet} access={access} onChanged={refresh} /></>
        : <button type="button" className={`${s.link} ${s.danger} mt-3`} disabled={busy} onClick={() => { void leave(); }}>Вийти зі спільного доступу</button>}
    </Shell>
  );
}

function OwnerInvites({ pet, invites, busy, onChanged, act }: {
  pet: PetProfile;
  invites: InviteSummary[];
  busy: boolean;
  onChanged: () => Promise<void>;
  act: (run: () => Promise<{ ok: boolean }>, failure: string) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<MemberRole>("editor");
  const [email, setEmail] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<{ link: string; invite: InviteSummary } | null>(null);
  const [copied, setCopied] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreating(true);
    setError(null);
    const res = await createInvite(pet, role, email);
    setCreating(false);
    if (!res.ok) {
      setError(res.status === 409
        ? "Відкритих запрошень уже 10. Скасуйте зайві нижче."
        : res.status === 422
          ? "Перевірте email: він має бути коректним і не вашим."
          : "Не вдалося створити запрошення. Спробуйте ще раз.");
      return;
    }
    setTicket(res.data);
    setOpen(false);
    setEmail("");
    await onChanged();
  };

  const copy = async () => {
    if (!ticket) return;
    try { await navigator.clipboard.writeText(ticket.link); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* the field stays selectable */ }
  };
  const share = async () => {
    if (!ticket) return;
    if (navigator.share) await navigator.share({ title: `Доступ до медкартки ${pet.name}`, text: `Запрошую до медкартки ${pet.name} у «Ветнір»:`, url: ticket.link }).catch(() => {});
    else await copy();
  };

  return (
    <>
      {ticket && (
        <div className={s.ticket} role="status">
          <p><strong>Посилання готове.</strong> Надішліть його самі — «Ветнір» нічого не розсилає. Ми показуємо його лише зараз.</p>
          <label className="sr-only" htmlFor="invite-link">Посилання-запрошення</label>
          <input id="invite-link" className={s.field} readOnly value={ticket.link} onFocus={(event) => event.currentTarget.select()} />
          <div className={s.pair}>
            <button type="button" data-key="enamel" className={s.action} onClick={() => { void share(); }}>Надіслати</button>
            <button type="button" data-key="paper" className={s.ghost} onClick={() => { void copy(); }}>{copied ? "Скопійовано" : "Копіювати"}</button>
          </div>
          <p className={s.hint}>
            {ROLE_LABEL[ticket.invite.role]} · працює один раз · діє до {shortDate(ticket.invite.expiresAt)}
            {ticket.invite.email ? ` · лише для ${ticket.invite.email}` : ""}
          </p>
        </div>
      )}

      {open ? (
        <form className={s.form} onSubmit={(event) => { void submit(event); }}>
          <fieldset className={s.roles}>
            <legend>Що зможе людина</legend>
            {(["editor", "viewer"] as const).map((item) => (
              <label key={item} className={s.role}>
                <input type="radio" name="invite-role" value={item} checked={role === item} onChange={() => setRole(item)} />
                <span><strong>{ROLE_LABEL[item]}</strong><span>{ROLE_HINT[item]}</span></span>
              </label>
            ))}
          </fieldset>
          <label className={s.label} htmlFor="invite-email">Email запрошеного (необовʼязково)</label>
          <input id="invite-email" type="email" inputMode="email" autoComplete="off" className={s.field} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" />
          <p className={s.hint}>Якщо вказати, посилання спрацює лише для акаунта з цією адресою. Ми не надсилаємо листів.</p>
          {error && <p className={s.error} role="alert">{error}</p>}
          <div className={`${s.pair} mt-4`}>
            <button type="submit" data-key="enamel" className={s.action} disabled={creating}>{creating ? "Створюємо…" : "Створити посилання"}</button>
            <button type="button" data-key="paper" className={s.ghost} onClick={() => { setOpen(false); setError(null); }}>Скасувати</button>
          </div>
        </form>
      ) : (
        <button type="button" data-key="enamel" className={`${s.action} ${s.wide} mt-4`} onClick={() => { setOpen(true); setTicket(null); }}>Запросити члена сімʼї</button>
      )}

      {invites.length > 0 && (
        <div className="mt-5">
          <p className={s.kicker}>Очікують підтвердження</p>
          <ul className={s.list}>
            {invites.map((invite) => (
              <li key={invite.id} className={s.row}>
                <div className={s.who}>
                  <strong>{invite.email ?? "Будь-хто з посиланням"}</strong>
                  <span>{ROLE_LABEL[invite.role]} · діє до {shortDate(invite.expiresAt)}</span>
                </div>
                <button
                  type="button"
                  className={`${s.link} ${s.danger}`}
                  disabled={busy}
                  onClick={() => { void act(() => revokeInvite(pet, invite.id), "Запрошення не скасовано. Спробуйте ще раз."); }}
                >
                  Скасувати
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
