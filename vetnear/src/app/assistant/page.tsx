"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Disclaimer } from "@/components/JsonLd";
import { Prop } from "@/components/kinds/Prop";
import a from "./Assistant.module.css";
import { track } from "@/lib/analytics";
import { guidedAnswer, type GuidedAction, type GuidedReply } from "@/lib/assistant";
import { getActivePet } from "@/lib/pets/store";
import type { PetProfile } from "@/lib/types";

interface Turn {
  q: string;
  reply: GuidedReply;
}

/** Small "thinking" pause so replies feel conversational, not instant. */
const TYPING_MS = 450;

const CHIPS = [
  "Знайти ветклініку",
  "Терміново",
  "Ветаптека",
  "Зоомагазин",
  "Грумінг",
  "Перетримка",
  "Як додати бізнес?",
  "Що підготувати до візиту?",
];

const ACTION_KEY: Record<GuidedAction["tone"], "enamel" | "urgent" | "paper"> = { brand: "enamel", emergency: "urgent", ghost: "paper" };

export default function AssistantPage() {
  const [pet, setPet] = useState<PetProfile | null>(null);
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [typing, setTyping] = useState(false);
  const typingTimer = useRef<number | undefined>(undefined);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => setPet(getActivePet()), []);
  useEffect(() => () => window.clearTimeout(typingTimer.current), []);

  // Keep the newest message in view as the thread grows.
  useEffect(() => {
    if (turns.length === 0 && !typing) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    endRef.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [turns, typing]);

  const ask = (question: string) => {
    const q = question.trim();
    if (!q || typing) return;
    track("pet_assistant_question_asked", { hasPet: !!pet });
    setInput("");
    setTyping(true);
    typingTimer.current = window.setTimeout(() => {
      const reply = guidedAnswer(q, pet);
      if (reply.urgent) track("emergency_recommendation_shown");
      setTurns((t) => [...t, { q, reply }]);
      setTyping(false);
    }, TYPING_MS);
  };

  return (
    <div className="container-px mx-auto max-w-2xl py-6">
      <header className={a.head}>
        <Prop name="all" className={a.prop} eager />
        <div>
          <h1>Що потрібно тварині?</h1>
          <p>Напишіть своїми словами, і «Ветнір» покаже, куди звернутися. Відповідає за правилами, без ШІ; запити лишаються у вашому браузері.</p>
        </div>
      </header>

      <Link href="/questionnaire" data-key="paper" className={a.triage}>
        <span><strong>Тварині зле?</strong> Оцініть терміновість за кілька запитань</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
      </Link>

      {pet ? (
        <p className="mt-3 text-sm text-brand">Активний улюбленець: {pet.name}</p>
      ) : (
        <p className="mt-3 text-sm text-ink/60">
          <Link href="/my-pets/new" className="text-brand hover:underline">Додайте улюбленця</Link>{" "}
          для точніших підказок.
        </p>
      )}

      <div className={a.thread} aria-live="polite">
        {turns.map((t, i) => (
          <div key={i} className="space-y-2">
            <p className={a.asked}>
              {t.q}
            </p>
            <div
              className={a.reply} data-urgent={t.reply.urgent || undefined}
            >
              <p>{t.reply.text}</p>
              {t.reply.checklist && (
                <ul className="mt-2 space-y-1">
                  {t.reply.checklist.map((item) => (
                    <li key={item} className="flex gap-1.5">
                      <span aria-hidden className="text-brand">✓</span> {item}
                    </li>
                  ))}
                </ul>
              )}
              {t.reply.actions.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {t.reply.actions.map((action) => (
                    <Link
                      key={action.href + action.label}
                      href={action.href}
                      data-key={ACTION_KEY[action.tone]}
                      className={a.action}
                    >
                      {action.label}
                    </Link>
                  ))}
                </div>
              )}
              {t.reply.note && (
                <p className={a.note}>
                  {t.reply.note}
                </p>
              )}
            </div>
          </div>
        ))}

        {typing && (
          <div className={a.reply}>
            Добираю відповідь…
          </div>
        )}
        <div ref={endRef} aria-hidden />
      </div>

      <div className={a.chips} role="group" aria-label="Часті запитання">
        {CHIPS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => ask(s)}
            data-key="paper"
            className={a.chip}
          >
            {s}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className={a.ask}
      >
        <label htmlFor="assistant-input" className="sr-only">
          Ваше запитання
        </label>
        <input
          id="assistant-input"
          className={a.input}
          placeholder="Наприклад: стрижка для собаки"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          autoComplete="off"
        />
        <button type="submit" className="btn btn-brand px-5" disabled={typing}>
          Надіслати
        </button>
      </form>

      <div className="mt-4"><Disclaimer text="Помічник не ставить діагнозів і не замінює ветеринара. У невідкладному випадку одразу телефонуйте до клініки." /></div>
    </div>
  );
}
