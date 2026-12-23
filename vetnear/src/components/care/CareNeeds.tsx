"use client";
// Shelters answer two opposite needs (1.70): to give an animal away and to take
// one home. The reader picks one; the panel says what to do before any trip,
// whom to ring, and what the shelter will ask. Nobody is sent to a full shelter.
import Link from "next/link";
import { useEffect, useState } from "react";
import { careCalls, giveScriptText, GIVE_SCRIPT, HAPPY_PAW, type CareNeed } from "@/lib/care/places";
import { displayPhone } from "@/lib/places/phone";
import { EXTERNAL_LINK_PROPS } from "@/lib/security/url";
import { track } from "@/lib/analytics";
import type { Place } from "@/lib/types";
import s from "./CareNeeds.module.css";

const NEEDS: { id: CareNeed; label: string }[] = [
  { id: "give", label: "Хочу віддати тварину" },
  { id: "take", label: "Хочу взяти додому" },
];

export function CareNeeds({ need, onNeed, places }: { need: CareNeed | null; onNeed: (next: CareNeed | null) => void; places: readonly Place[] }) {
  const calls = need ? careCalls(places, need) : [];
  const full = need === "give" ? places.filter((p) => p.category === "shelter" && p.care?.intake === "closed") : [];
  const [copied, setCopied] = useState(false);
  const [canCopy, setCanCopy] = useState(false);
  useEffect(() => setCanCopy(typeof navigator.clipboard?.writeText === "function"), []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(giveScriptText()); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { /* the list stays on screen */ }
  };
  return <section className={s.needs} aria-label="Що вам потрібно від притулку">
    <div className={s.pick}>
      {NEEDS.map(({ id, label }) => <button key={id} type="button" aria-pressed={need === id} aria-expanded={need === id} aria-controls="care-need"
        onClick={() => { onNeed(need === id ? null : id); if (need !== id) track("nearby_search_started", { need: `care_${id}` }); }}>{label}</button>)}
    </div>
    <div id="care-need" aria-live="polite">
      {need === "give" && <div className={s.panel}>
        <h2>Спершу дзвінок, потім дорога</h2>
        <p>Притулки переповнені. Тварину, яку привезли без домовленості, можуть не прийняти.</p>
        <ol>
          <li><strong>Шукайте нову родину напряму.</strong> Безкоштовне оголошення приймає <a href={HAPPY_PAW.rehome} {...EXTERNAL_LINK_PROPS}>фонд Happy Paw</a>, потрібна реєстрація.</li>
          <li><strong>Треба лише пересидіти?</strong> На час поїздки чи лікування підійде <Link href="/nearby?category=pet_boarding">перетримка</Link>.</li>
          <li><strong>Знайшли чужу тварину?</strong> У клініці перевірять чип. <Link href="/lost-found">Як шукати власника</Link></li>
        </ol>
        {calls.length > 0 && <Calls calls={calls} title="Кому дзвонити" />}
        {full.length > 0 && <p className={s.quiet}>Нових тварин не {full.length > 1 ? "приймають" : "приймає"}, за даними {full.length > 1 ? "їхніх сайтів" : "сайту"}: {full.map((p) => p.name).join(", ")}.</p>}
        <details className={s.script}>
          <summary>Що спитає притулок</summary>
          <ul>{GIVE_SCRIPT.map((line) => <li key={line}>{line}</li>)}</ul>
          {canCopy && <button type="button" onClick={() => { void copy(); }}>{copied ? "Скопійовано" : "Скопіювати як шаблон"}</button>}
        </details>
      </div>}
      {need === "take" && <div className={s.panel}>
        <h2>Подзвоніть і домовтеся про знайомство</h2>
        <p>Притулок розпитає про дім і досвід. Візьміть паспорт, для кота переноску, для собаки нашийник і повідець.</p>
        {calls.length > 0 && <Calls calls={calls} title="Телефони про адопцію" />}
        <p className={s.links}><Link href="/care/adoption">Як підготуватися</Link><a href={HAPPY_PAW.adopt} {...EXTERNAL_LINK_PROPS}>Тварини на Happy Paw</a></p>
      </div>}
    </div>
    <span className="sr-only" role="status">{copied ? "Скопійовано" : ""}</span>
  </section>;
}

function Calls({ calls, title }: { calls: ReturnType<typeof careCalls>; title: string }) {
  return <>
    <h3>{title}</h3>
    <ul className={s.calls}>{calls.map(({ place, phone, note }) => <li key={place.id}>
      <span><strong>{place.name}</strong><small>{/[.!?]$/.test(note) ? note : `${note}.`}{place.verificationStatus === "needs_review" && " Номер ще не звірено."}</small></span>
      <a href={`tel:${phone}`} aria-label={`Зателефонувати: ${place.name}, ${displayPhone(phone)}`} onClick={() => track("call_clicked", { placeId: place.id })}>{displayPhone(phone)}</a>
    </li>)}</ul>
  </>;
}
