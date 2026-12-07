"use client";
// Картка оцінки терміновості. Рівень показується МИТТЄВО з детермінованого
// движка (клієнтський engine.ts); пояснення від Claude довантажується
// асинхронно через /api/triage і ніколи не змінює рівень. Вільний текст може
// лише ескалувати (той самий urgent-гейт).
//
// freeText — контрольований проп (стан живе у Questionnaire, щоб нижня CTA
// сторінки використовувала той самий результат). Будь-яка зміна тексту скидає
// AI-пояснення: застарілі поради для іншого опису не показуються.

import { useRef, useState } from "react";
import { getActivePet } from "@/lib/pets/store";
import type { QuestionnaireAnswers } from "@/lib/questionnaire";
import {
  FALLBACK_ADVICE,
  LEVEL_META,
  resolveTriage,
} from "@/lib/triage/engine";
import styles from "./Questionnaire.module.css";

interface AiState {
  status: "idle" | "loading" | "done" | "error";
  explanation?: string;
  advice?: string[];
}

export function TriageResultCard({
  answers,
  freeText,
  onFreeTextChange,
  children,
}: {
  answers: QuestionnaireAnswers;
  freeText: string;
  onFreeTextChange: (value: string) => void;
  /** The way to a clinic: right under the verdict, above any advice. */
  children: React.ReactNode;
}) {
  const [ai, setAi] = useState<AiState>({ status: "idle" });
  // Поточний текст — для відсіювання відповідей на застарілі запити.
  // Оновлюється ЛИШЕ в обробнику події (не під час рендеру).
  const currentTextRef = useRef(freeText);

  // Миттєвий детермінований результат; перераховується при зміні тексту.
  const triage = resolveTriage(answers, freeText);
  const meta = LEVEL_META[triage.level];
  const advice = ai.status === "done" && ai.advice ? ai.advice : FALLBACK_ADVICE[triage.level];

  const handleTextChange = (value: string) => {
    currentTextRef.current = value;
    onFreeTextChange(value);
    // Опис змінився — попереднє AI-пояснення більше не відповідає йому.
    if (ai.status !== "idle") setAi({ status: "idle" });
  };

  const askAi = async () => {
    const askedText = freeText;
    setAi({ status: "loading" });
    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers,
          freeText: askedText,
          animalType: getActivePet()?.animalType ?? "",
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { explanation?: string | null; advice?: string[]; aiUsed?: boolean };
      // Якщо текст встигли змінити — відповідь застаріла, ігноруємо.
      if (currentTextRef.current !== askedText) return;
      // Without an AI service on the server there is no explanation: say so.
      if (!data.aiUsed || !data.explanation) { setAi({ status: "error" }); return; }
      setAi({
        status: "done",
        explanation: data.explanation,
        advice: data.advice,
      });
    } catch {
      if (currentTextRef.current === askedText) setAi({ status: "error" });
    }
  };

  return (
    <section className={styles.result} data-level={triage.level} aria-label="Оцінка терміновості">
      <h2 className={styles.level}>{meta.title}</h2>
      <p className={styles.lead}>{meta.subtitle}</p>
      <div className={styles.way}>{children}</div>
      <ul>{triage.reasons.slice(0, 4).map((r) => <li key={r}>{r}</li>)}</ul>

      <h3>Поради до візиту</h3>
      {ai.status === "done" && ai.explanation && <p className={styles.lead}>{ai.explanation}</p>}
      {ai.status === "error" && <p className={styles.small} role="status">Пояснення від ШІ зараз не ввімкнене. Базові поради нижче.</p>}
      <ul>{advice.map((a) => <li key={a}>{a}</li>)}</ul>

      <label htmlFor="triage-details">Що сталося? Опис може підвищити терміновість (необовʼязково)</label>
      <textarea
        id="triage-details"
        value={freeText}
        onChange={(e) => handleTextChange(e.target.value)}
        rows={2}
        maxLength={1000}
        placeholder="Напр.: зʼїв щось на вулиці годину тому, тепер млявий…"
      />
      <button type="button" onClick={() => void askAi()} disabled={ai.status === "loading"} className={styles.ask}>
        {ai.status === "loading" ? "Готуємо пояснення…" : ai.status === "done" ? "Оновити пояснення" : "Пояснення від ШІ (Claude)"}
      </button>
      {ai.status === "idle" && (
        <p className={styles.small}>Кнопка надсилає відповіді й ваш опис до сервісу ШІ Anthropic. Не вказуйте імен, адрес і телефонів.</p>
      )}
      <p className={styles.small}>Це не діагноз і не заміна огляду лікаря. За сумнівів телефонуйте до клініки.</p>
    </section>
  );
}
