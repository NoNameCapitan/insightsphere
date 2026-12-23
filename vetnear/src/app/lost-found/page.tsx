"use client";

import { DistrictMap3D } from "@/components/DistrictMap3D";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Disclaimer } from "@/components/JsonLd";
import { ShareRow } from "@/components/ShareRow";
import { ALL_ANIMALS, ALL_DISTRICTS, ANIMAL_LABELS, DISTRICT_LABELS, districtLabel } from "@/lib/labels";
import { createCard, getCards, type LostFoundCard } from "@/lib/lostfound/store";
import { posterFromCard, posterPostText } from "@/lib/lostfound/poster";
import { isValidPhone } from "@/lib/security/url";
import type { AnimalType, KyivDistrict } from "@/lib/types";
import styles from "./lostFound.module.css";
import { AtlasPlate } from "@/components/AtlasScenes";

export default function LostFoundPage() {
  const [cards, setCards] = useState<LostFoundCard[]>([]);
  const [mode, setMode] = useState<"lost" | "found">("lost");
  const [petName, setPetName] = useState("");
  const [animalType, setAnimalType] = useState<AnimalType>("dog");
  const [district, setDistrict] = useState<KyivDistrict | "">("");
  const [contact, setContact] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => setCards(getCards()), []);

  const submit = () => {
    if (!petName.trim()) return setErr("Вкажіть імʼя / опис тварини.");
    if (!district) return setErr("Оберіть район, де бачили тварину.");
    if (!isValidPhone(contact)) return setErr("Вкажіть коректний контактний телефон.");
    setErr(null);
    createCard({ mode, petName: petName.trim(), animalType, district, contact: contact.trim(), note: note.trim() || undefined });
    setCards(getCards());
    setPetName(""); setContact(""); setNote("");
  };

  const field = styles.field;

  return (
    <div className={styles.wrap}>
      <header className={styles.intro}>
        <p className={styles.kicker}>Довідка атласу</p>
        <h1>Загублені та знайдені</h1>
        <p>Перевірте міський реєстр, а за потреби створіть локальну картку для поширення.</p>
      </header>

      <Link href="/lost-found/poster" className={styles.posterLink}>
        <span><strong>Створити листівку для пошуку</strong><small>Без реєстрації: A4 з вісьмома відривними телефонами та текст для районної групи.</small></span>
        <span aria-hidden="true">→</span>
      </Link>

      <section className={styles.registry}>
        <div>
          <p className={styles.kicker}>Офіційний реєстр Києва</p>
          <h2>Спочатку перевірте міську базу</h2>
          <p>
            «Ветнір» не копіює персональні контакти з міського сервісу. Відкрийте актуальні записи безпосередньо в першоджерелі.
          </p>
        </div>
        <div className={styles.registryActions}>
          <a href="https://pets.kyivcity.gov.ua/lost-animals" target="_blank" rel="noopener noreferrer" data-key="paper" className={styles.plate}>
            Загублені тварини ↗
          </a>
          <a href="https://pets.kyivcity.gov.ua/lost-animals/found" target="_blank" rel="noopener noreferrer" data-key="paper" className={styles.plate}>
            Знайдені тварини ↗
          </a>
          <Link href="/nearby?category=veterinary_clinic" data-key="enamel" className={styles.inkAction}>
            Перевірити чип у клініці
          </Link>
        </div>
      </section>

      <div className={styles.rescue}>
        <p className={styles.rescueTitle}>Якщо тварина травмована або заблокована</p>
        <p>
          Спочатку оцініть, чи безпечно наближатися. Для діставання тварини зверніться до{" "}
          <a
            href="https://karg.kyiv.ua/en/about/contacts"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.inline}
          >
            Kyiv Animal Rescue Group
          </a>
          ; це рятувальна служба, а не ветшвидка. Після порятунку окремо зателефонуйте у найближчу ветклініку.
        </p>
        <details className={styles.details}>
          <summary>Чи приймає виклики HAU 303?</summary>
          <p>
            Станом на <time dateTime="2026-11-23">23 листопада 2026 року</time> Help Animals of Ukraine
            повідомляє про тимчасове призупинення роботи. «Ветнір» не рекомендує цю службу для виклику чи транспортування.
            {" "}<a href="https://hau.com.ua/303" target="_blank" rel="noopener noreferrer" className={styles.inline}>Повідомлення HAU ↗</a>
          </p>
        </details>
      </div>

      <section className={styles.form} aria-label="Створити картку для поширення">
        <div className={styles.modes} role="group" aria-label="Тип картки">
          {(["lost", "found"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              data-key="paper" className={styles.mode}
            >
              {m === "lost" ? "Загубився" : "Знайдено"}
            </button>
          ))}
        </div>
        <div className={styles.fields}>
          <input className={field} placeholder="Імʼя або короткий опис" value={petName} onChange={(e) => setPetName(e.target.value)} />
          <div className={styles.pair}>
            <select className={field} value={animalType} onChange={(e) => setAnimalType(e.target.value as AnimalType)}>
              {ALL_ANIMALS.map((a) => <option key={a} value={a}>{ANIMAL_LABELS[a]}</option>)}
            </select>
            <select className={field} value={district} onChange={(e) => setDistrict(e.target.value as KyivDistrict)}>
              <option value="">Оберіть район</option>
              {ALL_DISTRICTS.map((d) => <option key={d} value={d}>{DISTRICT_LABELS[d]}</option>)}
            </select>
          </div>
          <DistrictMap3D allowAll={false} value={district || "all"} onChange={(value) => { if (value !== "all") setDistrict(value); }} />
          <input className={field} placeholder="Контактний телефон +380…" value={contact} onChange={(e) => setContact(e.target.value)} />
          <textarea className={field} rows={2} placeholder="Деталі (необовʼязково)" value={note} onChange={(e) => setNote(e.target.value)} />
          {err && <p className={styles.error} role="alert">{err}</p>}
          <button type="button" data-key="enamel" className={styles.submit} onClick={submit}>Створити картку</button>
        </div>
      </section>

      <div className={styles.note}>
        <Disclaimer text="Картка зберігається лише в цьому браузері. «Ветнір» не публікує її й не сповіщає сусідів автоматично. Якщо поширите текст самі, отримувачі побачать вказаний вами телефон." />
      </div>

      <ul className={styles.cards}>
        {cards.map((c) => (
          <li key={c.id} className={styles.card} data-mode={c.mode}>
            <div className={styles.cardHead}>
              <p><span className={styles.badge}>{c.mode === "lost" ? "Загубився" : "Знайдено"}</span> {c.petName}</p>
              <span className={styles.meta}>{ANIMAL_LABELS[c.animalType]} · {districtLabel(c.district)}</span>
            </div>
            {c.note && <p className={styles.cardText}>{c.note}</p>}
            <p className={styles.cardText}>Телефон: {c.contact}</p>
            <Link href={`/lost-found/poster?card=${encodeURIComponent(c.id)}`} className={styles.cardPoster}>Зробити листівку для друку →</Link>
            <div className={styles.share}>
              <ShareRow text={posterPostText(posterFromCard(c))} />
            </div>
          </li>
        ))}
      </ul>

      <AtlasPlate name="lost-pet" caption="Листівку A4 з відривними телефонами можна зробити без реєстрації. Що і де поширити — вирішуєте ви." />
    </div>
  );
}
