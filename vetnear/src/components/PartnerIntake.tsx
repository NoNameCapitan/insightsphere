"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { findBranches, type Branch, type ConsultPlan, PLAN_NAMES } from "@/lib/partners/branches";
import { DISTRICT_LABELS } from "@/lib/labels";
import type { PlaceCategory } from "@/lib/types";
import NewBranchForm from "./NewBranchForm";
import { PartnerInterestForm } from "./PartnerInterestForm";
import { HandAndPaw } from "./HandAndPaw";
import s from "./PartnerDesk.module.css";

interface Props {
  branches: Branch[];
  initial: Branch | null;
  unavailable: boolean;
  embedded?: boolean;
  plan?: ConsultPlan;
  /** A reader came to suggest a place of this kind (1.70). */
  suggested?: PlaceCategory;
  /** Planned functions the partner ticked above; they go out with the request. */
  wishes?: string[];
}
export function PartnerIntake({ branches, initial, unavailable, embedded, plan = "free", suggested, wishes = [] }: Props) {
  const [query, setQuery] = useState("");
  const [size, setSize] = useState(5);
  const [selected, setSelected] = useState<Branch | "new" | null>(initial ?? (suggested ? "new" : null));
  const [flip, setFlip] = useState(false);
  const desk = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const matches = findBranches(branches, query);
  function select(branch: Branch | "new" | null) {
    moved.current = true;
    setSelected(branch);
  }
  useEffect(() => {
    if (!moved.current) return;
    const target = desk.current?.querySelector<HTMLElement>(selected ? "h1" : "#lookup");
    if (!target) return;
    if (selected) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    desk.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [selected]);
  return <div className={embedded ? undefined : s.page}>
    <div className={s.desk} ref={desk} data-editing={!!selected || undefined} id="branch-desk">
      <section className={s.editor} key={selected === "new" ? "new" : selected?.id ?? "lookup"}>
        {selected === "new" ? <NewBranchForm initialName="" initialCategory={suggested} initialPlan={plan} wishes={wishes} onBack={() => select(null)} /> :
          selected ? <PartnerInterestForm branch={selected} initialPlan={plan} wishes={wishes} onBack={() => select(null)} /> : <>
            {embedded ? <h2 className={s.deskTitle}>Знайдіть свій заклад</h2> : <>
              <Link className={s.imprint} href="/for-partners">Партнерам</Link>
              <h1>Знайдіть свою філію</h1>
            </>}
            <p className={s.intro}>Знайдіть свою філію, щоб підтвердити зв’язок із нею. Якщо запису ще немає, подайте безкоштовну заявку.</p>
            {plan !== "free" && <p className={s.note}>Тема запиту — {PLAN_NAMES[plan]}. План можна змінити у формі. Оплати на цьому етапі немає.</p>}
            {unavailable && <p className={s.note} role="status">За посиланням філію не знайдено. Спробуйте пошук.</p>}
            <label className={s.label} htmlFor="lookup">Назва або адреса закладу</label>
            <div className={s.find}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
              <input id="lookup" name="branch" type="search" autoComplete="off" maxLength={120} value={query} onChange={e => { setQuery(e.target.value); setSize(5); }} placeholder="Наприклад, вул. Вірменська…" aria-describedby="branch-result" />
              {query && <button type="button" aria-label="Очистити пошук" onClick={() => {setQuery(""); document.getElementById("lookup")?.focus();}}>×</button>}
            </div>
            <p id="branch-result" role="status" className={s.note}>
              {query.trim().length < 2 ? "Введіть щонайменше два символи." : matches.length ? `Збігів — ${matches.length}. Оберіть адресу своєї філії.` : "Збігів немає. Спробуйте частину назви або додайте філію."}
            </p>
            {matches.length > 0 && <ul className={s.found}>{matches.slice(0, size).map(b => <li key={b.id}>
              <button type="button" onClick={() => select(b)}>
                <strong>{b.name}</strong><span>{b.address}{b.district ? ` · ${DISTRICT_LABELS[b.district]}` : ""}</span>
              </button>
            </li>)}</ul>}
            {matches.length > size && <button type="button" className={s.more} onClick={() => setSize(v => v+10)}>Ще результати</button>}
            <div className={s.actions}>
              <button type="button" data-key="enamel" className={s.create} onClick={() => select("new")}>Додати нову філію</button>
              <Link href={embedded ? "#pricing" : "/for-partners#pricing"}>Умови й ціни</Link>
            </div>
            <p className={s.note}>Базовий профіль безкоштовний. Публікуємо після перевірки.</p>
          </>}
      </section>
      <aside className={s.file} aria-label="Як відбувається перевірка">
        <div className={s.leaf} data-flip={flip}>
          <div className={s.front} aria-hidden={flip}>
            <div className={s.print}><HandAndPaw /></div>
            <h2>Як потрапити в атлас</h2>
            <ol><li>Знайдіть філію або додайте нову.</li><li>Залиште контакт для зв’язку.</li><li>Отримайте номер заявки та очікуйте відповіді модератора.</li></ol>
          </div>
          <div className={s.reverse} aria-hidden={!flip}>
            <h2>Що мати під рукою</h2>
            <p><strong>Для наявної філії</strong><br/>Телефон і пошту представника.</p>
            <p><strong>Для нової філії</strong><br/>Назву, категорію, район Києва, точну адресу й номер телефону.</p>
            <p>Графік і можливість невідкладного прийому перевіряємо окремо.</p>
          </div>
        </div>
        <button type="button" onClick={() => setFlip(v => !v)} aria-pressed={flip}>{flip ? "Як подати заявку" : "Що підготувати"} <span aria-hidden="true">↻</span></button>
      </aside>
    </div>
  </div>;
}
