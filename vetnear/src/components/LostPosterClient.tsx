"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { ALL_ANIMALS, ALL_DISTRICTS, ANIMAL_LABELS, DISTRICT_LABELS } from "@/lib/labels";
import { getCards } from "@/lib/lostfound/store";
import {
  emptyPoster,
  POSTER_TEAR_TABS,
  posterFromCard,
  posterFromPet,
  posterHeadline,
  posterIsReady,
  posterPostText,
  posterSummary,
  posterWhereWhen,
  tearTab,
  type PosterData,
} from "@/lib/lostfound/poster";
import { getPet } from "@/lib/pets/store";
import { isValidSlug, passportPath } from "@/lib/pets/passport";
import { qrMatrix, qrPath, type QrMatrix } from "@/lib/pets/qr";
import { loadPassportState } from "@/lib/pets/sharingClient";
import { ShareRow } from "./ShareRow";
import type { AnimalType, KyivDistrict } from "@/lib/types";
import styles from "./LostPoster.module.css";

const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Kyiv" }).format(new Date());

export function LostPosterClient() {
  const params = useSearchParams();
  const petId = params.get("pet");
  const cardId = params.get("card");
  return <PosterEditor key={JSON.stringify([petId, cardId])} petId={petId} cardId={cardId} />;
}

function PosterEditor({ petId, cardId }: { petId: string | null; cardId: string | null }) {
  const [data, setData] = useState<PosterData>(emptyPoster);
  const [photo, setPhoto] = useState<string | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [passport, setPassport] = useState<{ url: string; matrix: QrMatrix } | null>(null);
  const [qrNote, setQrNote] = useState("");
  const [checking, setChecking] = useState(false);
  const qrRequest = useRef(0);
  const objectUrl = useRef<string | null>(null);

  // Prefill from a medical card or a lost/found card kept in this browser.
  useEffect(() => {
    if (petId) {
      const pet = getPet(petId);
      if (pet) {
        setData(posterFromPet(pet));
        if (pet.photoUrl) setPhoto(pet.photoUrl);
        setSource(`Дані взято з медкартки «${pet.name}». Номер чипа на листівку не потрапляє.`);
      }
    } else if (cardId) {
      const card = getCards().find((item) => item.id === cardId);
      if (card) {
        setData(posterFromCard(card));
        setSource("Дані взято з вашої картки на цьому пристрої.");
      }
    }
  }, [petId, cardId]);

  useEffect(() => () => { if (objectUrl.current) URL.revokeObjectURL(objectUrl.current); }, []);

  const set = <K extends keyof PosterData>(key: K, value: PosterData[K]) => setData((prev) => ({ ...prev, [key]: value }));

  const onPhoto = (file?: File) => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = file ? URL.createObjectURL(file) : null;
    setPhoto(objectUrl.current);
  };

  const { ready, missing } = posterIsReady(data);
  const postText = posterPostText(data) + (passport && data.mode === "lost" ? "\nПублічний паспорт: " + passport.url : "");
  const lost = data.mode === "lost";
  const tab = tearTab(data);

  const print = () => {
    track("lost_poster_used", { action: "print", mode: data.mode });
    window.print();
  };

  async function addQr() {
    if (!petId || !lost || checking) return;
    const attempt = ++qrRequest.current;
    setChecking(true); setQrNote("");
    try {
      // Read-only owner endpoint; this request must never create or enable a passport.
      const res = await loadPassportState(petId);
      if (attempt !== qrRequest.current) return;
      if (!res.ok || !res.data?.enabled || !isValidSlug(res.data.slug)) {
        setQrNote("Активний паспорт не підтверджено. Листівку можна друкувати з телефоном, без QR."); return;
      }
      const url = new URL(passportPath(res.data.slug), window.location.origin).href;
      const matrix = await qrMatrix(url);
      if (attempt === qrRequest.current) setPassport({ url, matrix });
    } catch {
      if (attempt === qrRequest.current) setQrNote("Не вдалося додати QR. Телефон і текст листівки доступні.");
    } finally { if (attempt === qrRequest.current) setChecking(false); }
  }

  function resetQr() {
    ++qrRequest.current; setPassport(null); setChecking(false); setQrNote("");
  }

  return (
    <div className={styles.wrap}>
      <header className={styles.intro} data-print-hide>
        <Link href="/lost-found" className={styles.back}>← Загублені та знайдені</Link>
        <p className={styles.kicker}>Довідка атласу</p>
        <h1>Листівка для пошуку</h1>
        <p>Заповніть кілька полів — праворуч одразу видно аркуш A4 з відривними смужками телефону. Його можна надрукувати, а текст — вставити в групи свого району.</p>
      </header>

      <div className={styles.layout}>
        <form className={styles.editor} data-print-hide onSubmit={(event) => event.preventDefault()} aria-label="Дані для листівки">
          {source && <p className={styles.source}>{source}</p>}
          <div className={styles.modes} role="group" aria-label="Тип листівки">
            {(["lost", "found"] as const).map((mode) => (
              <button key={mode} type="button" aria-pressed={data.mode === mode} data-key="paper" className={styles.mode} onClick={() => { if (mode !== data.mode) resetQr(); set("mode", mode); }}>
                {mode === "lost" ? "Загубилась" : "Знайшли"}
              </button>
            ))}
          </div>

          <fieldset className={styles.group}>
            <legend>1. Хто</legend>
            {lost && (
              <label className={styles.label}>Імʼя тварини
                <input className={styles.field} value={data.petName} onChange={(e) => set("petName", e.target.value)} placeholder="Наприклад, Бублик" autoComplete="off" />
              </label>
            )}
            <div className={styles.pair}>
              <label className={styles.label}>Вид
                <select className={styles.field} value={data.animalType} onChange={(e) => set("animalType", e.target.value as AnimalType)}>
                  {ALL_ANIMALS.map((animal) => <option key={animal} value={animal}>{ANIMAL_LABELS[animal]}</option>)}
                </select>
              </label>
              <label className={styles.label}>Порода
                <input className={styles.field} value={data.breed} onChange={(e) => set("breed", e.target.value)} placeholder="або «безпородна»" autoComplete="off" />
              </label>
            </div>
            <label className={styles.label}>Прикмети, які видно здалеку
              <input className={styles.field} value={data.looks} onChange={(e) => set("looks", e.target.value)} placeholder="Рудий, білі лапи, синій нашийник" autoComplete="off" />
            </label>
            <label className={styles.label}>Фото <span className={styles.hint}>залишається лише у вашому браузері</span>
              <input className={styles.file} type="file" accept="image/*" onChange={(e) => onPhoto(e.target.files?.[0])} />
            </label>
            {lost && (
              <label className={styles.check}>
                <input type="checkbox" checked={data.chipped} onChange={(e) => set("chipped", e.target.checked)} />
                Тварина чипована (номер не друкуємо)
              </label>
            )}
          </fieldset>

          <fieldset className={styles.group}>
            <legend>2. Де і коли</legend>
            <div className={styles.pair}>
              <label className={styles.label}>Район
                <select className={styles.field} value={data.district} onChange={(e) => set("district", e.target.value as KyivDistrict)}>
                  <option value="">Оберіть район або введіть орієнтир</option>
                  {ALL_DISTRICTS.map((district) => <option key={district} value={district}>{DISTRICT_LABELS[district]}</option>)}
                </select>
              </label>
              <label className={styles.label}>Дата
                <input className={styles.field} type="date" value={data.date} max={today()} onChange={(e) => set("date", e.target.value)} />
              </label>
            </div>
            <label className={styles.label}>Місце
              <input className={styles.field} value={data.place} onChange={(e) => set("place", e.target.value)} placeholder="Вулиця, парк або станція метро" autoComplete="off" />
            </label>
          </fieldset>

          <fieldset className={styles.group}>
            <legend>3. Як звʼязатися</legend>
            <label className={styles.label}>Телефон
              <input className={styles.field} type="tel" inputMode="tel" value={data.contact} onChange={(e) => set("contact", e.target.value)} placeholder="+380…" autoComplete="tel" />
            </label>
            <label className={styles.label}>Що ще важливо <span className={styles.hint}>необовʼязково</span>
              <textarea className={styles.field} rows={2} value={data.note} onChange={(e) => set("note", e.target.value)} placeholder={lost ? "Боїться людей — не женіться, зателефонуйте" : "Тварина в безпеці, перетримка є"} />
            </label>
            {petId && lost && <div>
              <p className={styles.hint}>Необов’язково. Додає посилання на вже ввімкнений паспорт до аркуша й тексту для груп. Не змінює налаштування приватності.</p>
              <button type="button" data-key="paper" className={styles.secondary} disabled={checking} onClick={passport ? resetQr : () => void addQr()}>{checking ? "Перевіряємо паспорт…" : passport ? "Прибрати QR і посилання" : "Додати QR активного паспорта"}</button>
              <p role="status" className={styles.hint}>{qrNote}</p>
            </div>}
          </fieldset>

          <p className={styles.secret}>
            <strong>Залиште одну прикмету в секреті.</strong> {lost
              ? "Наприклад, шрам чи особливість поведінки. Так ви відрізните справжнього знахідника від шахраїв."
              : "Попросіть власника назвати її — так тварина повернеться саме до нього."}
          </p>
        </form>

        <div className={styles.previewCol}>
          <div className={styles.actions} data-print-hide>
            <button type="button" data-key="enamel" className={styles.primary} onClick={print} disabled={!ready}>Надрукувати листівку</button>
            <a href="#post-title" data-key="paper" className={styles.secondary}>Текст для районної групи</a>
            <p className={styles.status} role="status" aria-live="polite">
              {ready ? "Готово до друку й поширення." : `Ще потрібно: ${missing.join(", ")}.`}
            </p>
          </div>

          <article className={styles.sheet} data-print-sheet aria-label="Попередній перегляд листівки">
            <p className={styles.sheetHead} data-mode={data.mode}>{posterHeadline(data.mode)}</p>
            <div className={styles.photo} data-empty={!photo || undefined}>
              {photo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={photo} alt={lost ? `Фото: ${data.petName || "тварина"}` : "Фото знайденої тварини"} />
                : <span>Додайте фото — так тварину впізнають швидше</span>}
            </div>
            <div className={styles.sheetBody}>
              {lost && <h2 className={styles.sheetName}>{data.petName.trim() || "Імʼя"}</h2>}
              <p className={styles.sheetSummary}>{posterSummary(data)}</p>
              <p className={styles.sheetWhere}>{lost ? "Бачили востаннє" : "Знайдено"}: {posterWhereWhen(data)}</p>
              {lost && data.chipped && <p className={styles.sheetNote}>Тварина чипована.</p>}
              {data.note.trim() && <p className={styles.sheetNote}>{data.note.trim()}</p>}
              <p className={styles.sheetCall}>{lost ? "Бачили? Телефонуйте:" : "Впізнали? Телефонуйте:"}</p>
              <p className={styles.sheetPhone}>{data.contact.trim() || "+380 …"}</p>
              {lost && passport && <div className={styles.sheetQr}>
                <svg viewBox={`0 0 ${passport.matrix.length + 8} ${passport.matrix.length + 8}`} width="80" height="80" shapeRendering="crispEdges" role="img" aria-label="QR публічного паспорта">
                  <rect width="100%" height="100%" fill="white"/><path d={qrPath(passport.matrix)} fill="black"/>
                </svg><span>Паспорт тварини</span>
              </div>}
            </div>
            <ul className={styles.tabs} aria-hidden="true">
              {Array.from({ length: POSTER_TEAR_TABS }, (_, index) => <li key={index}><span>{tab.name}</span><span>{tab.phone || "+380 …"}</span></li>)}
            </ul>
          </article>

          <section className={styles.post} data-print-hide aria-labelledby="post-title">
            <h2 id="post-title">Текст для груп району</h2>
            <pre className={styles.postText}>{postText}</pre>
            <ShareRow text={postText} disabled={!ready} />
            <p className={styles.hint}>Також перевірте <a href="https://pets.kyivcity.gov.ua/lost-animals" target="_blank" rel="noopener noreferrer">міський реєстр</a> і попросіть найближчі ветклініки повісити листівку.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
