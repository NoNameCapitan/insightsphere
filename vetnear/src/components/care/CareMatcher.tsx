"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { notify } from "@/lib/feedback";
import { clearProfile, DEFAULT_PROFILE, fitLabel, rankSpecies, readProfile, saveProfile, type MatchResult, type OwnerProfile } from "@/lib/care/match";
import styles from "./Care.module.css";

type Question = { key: keyof OwnerProfile; label: string; options: [OwnerProfile[keyof OwnerProfile], string][] };

const QUESTIONS: Question[] = [
  { key: "home", label: "Де житиме тварина?", options: [["small", "Невелика квартира"], ["large", "Простора квартира"], ["house", "Будинок із двором"]] },
  { key: "away", label: "Скільки вас зазвичай немає вдома?", options: [["short", "До 4 годин"], ["workday", "Робочий день"], ["long", "Понад 10 годин"]] },
  { key: "experience", label: "Чи доглядали ви тварин раніше?", options: [["first", "Це буде перша"], ["some", "Так, є досвід"]] },
  { key: "youngKids", label: "Чи є вдома діти до 6 років?", options: [[false, "Ні"], [true, "Так"]] },
  { key: "allergy", label: "Чи є в родині алергія на шерсть?", options: [[false, "Ні"], [true, "Так або не знаю"]] },
  { key: "quiet", label: "Наскільки важлива тиша?", options: [[false, "Не критично"], [true, "Дуже важлива"]] },
  { key: "years", label: "На скільки років ви готові взяти відповідальність?", options: [["short", "До 5 років"], ["medium", "5–15 років"], ["long", "Скільки знадобиться"]] },
  { key: "budget", label: "Щомісячні витрати на утримання й ветеринара", options: [[1, "Скромні"], [2, "Помірні"], [3, "Гнучкі"]] },
  { key: "contact", label: "Якого контакту ви хочете?", options: [["cuddly", "Брати на руки"], ["companion", "Бути поруч"], ["watch", "Спостерігати"], ["any", "Неважливо"]] },
];

const LEVEL = (score: number) => (score >= 85 ? "good" : score >= 65 ? "maybe" : score >= 45 ? "weigh" : "no");

/** "Яка тварина вам підходить": nine questions, transparent reasons, nothing leaves the browser. */
export function CareMatcher() {
  const [profile, setProfile] = useState<OwnerProfile>(DEFAULT_PROFILE);
  const [results, setResults] = useState<MatchResult[] | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const formId = useId();

  useEffect(() => {
    const stored = readProfile();
    if (stored) { setProfile(stored); setResults(rankSpecies(stored)); }
  }, []);

  const set = (key: keyof OwnerProfile, value: OwnerProfile[keyof OwnerProfile]) => setProfile((p) => ({ ...p, [key]: value }));

  const submit = () => {
    saveProfile(profile);
    setResults(rankSpecies(profile));
    notify({ text: "Підбір готовий", detail: "Відповіді збережено лише в цьому браузері — поради на сторінках видів враховуватимуть їх." });
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
  };

  const reset = () => { clearProfile(); setProfile(DEFAULT_PROFILE); setResults(null); };

  return (
    <div>
      <form className={styles.matcher} aria-labelledby={`${formId}-title`} onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <h3 id={`${formId}-title`} className="sr-only">Анкета підбору тварини</h3>
        {QUESTIONS.map((q) => (
          <fieldset key={q.key} className={styles.question}>
            <legend>{q.label}</legend>
            <div className={styles.options}>
              {q.options.map(([value, label]) => (
                <label key={String(value)} className={styles.option}>
                  <input type="radio" name={`${formId}-${q.key}`} checked={profile[q.key] === value} onChange={() => set(q.key, value)} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <div className={styles.actions}>
          <button type="submit" data-key="enamel" className={styles.primary}>{results ? "Оновити підбір" : "Підібрати тварину"}</button>
          {results && <button type="button" data-key="paper" className={styles.secondary} onClick={reset}>Скинути відповіді</button>}
        </div>
        <p className={styles.small}>Підбір — орієнтир, а не вирок: кожна тварина індивідуальна. Відповіді зберігаються лише в цьому браузері.</p>
      </form>

      <div ref={resultsRef} className="scroll-mt-24" aria-live="polite">
        {results && (
          <div className={styles.results}>
            {results[0].score < 65 && (
              <p className={styles.notice} role="note">
                За вашими відповідями жоден вид не підходить ідеально. Нижче — найближчі варіанти з чесними застереженнями.
                Можливо, варто почати з волонтерства чи тимчасової перетримки — так ви спробуєте ритм життя з твариною.
              </p>
            )}
            {results.slice(0, 3).map((r, index) => (
              <article key={r.species.id} className={styles.result} data-rank={index + 1}>
                <div className={styles.resultHead}>
                  <h3>{index + 1}. {r.species.name}</h3>
                  <span className={styles.fit} data-level={LEVEL(r.score)}>{fitLabel(r.score)}</span>
                </div>
                <div className={styles.twoCols}>
                  <div><p className={styles.listTitle}>Чому підходить</p><ul className={styles.plus}>{r.pros.slice(0, 4).map((t) => <li key={t}>{t}</li>)}</ul></div>
                  <div><p className={styles.listTitle}>Що зважити</p><ul className={styles.minus}>{(r.cautions.length ? r.cautions : ["Особливих застережень за вашими відповідями немає."]).slice(0, 4).map((t) => <li key={t}>{t}</li>)}</ul></div>
                </div>
                <Link href={`/care/${r.species.id}`} className={styles.textLink}>Посібник із догляду: {r.species.short} →</Link>
              </article>
            ))}
            <details className={styles.others}>
              <summary>Решта видів за вашими відповідями</summary>
              <ul className={styles.otherList}>
                {results.slice(3).map((r) => (
                  <li key={r.species.id}><Link href={`/care/${r.species.id}`} className={styles.textLink}>{r.species.name}</Link><span>{fitLabel(r.score)}</span></li>
                ))}
              </ul>
            </details>
          </div>
        )}
      </div>
    </div>
  );
}
