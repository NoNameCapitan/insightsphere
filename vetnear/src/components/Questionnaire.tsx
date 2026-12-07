"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TriageResultCard } from "@/components/TriageResultCard";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";
import { resolveTriage } from "@/lib/triage/engine";
import { t } from "@/lib/i18n";
import {
  recommendFromAnswers,
  type Duration,
  type Eating,
  type Intent,
  type QuestionnaireAnswers,
  type Symptom,
  type Urgency,
} from "@/lib/questionnaire";
import styles from "./Questionnaire.module.css";

const INTENTS: { key: Intent; label: string }[] = [
  { key: "emergency", label: t.questionnaire.intents.emergency },
  { key: "general", label: t.questionnaire.intents.general },
  { key: "vaccination", label: t.questionnaire.intents.vaccination },
  { key: "food", label: t.questionnaire.intents.food },
  { key: "medicine", label: t.questionnaire.intents.medicine },
  { key: "grooming", label: t.questionnaire.intents.grooming },
];

const URGENCIES: { key: Urgency; label: string }[] = [
  { key: "low", label: t.questionnaire.urgency.low },
  { key: "medium", label: t.questionnaire.urgency.medium },
  { key: "high", label: t.questionnaire.urgency.high },
  { key: "critical", label: t.questionnaire.urgency.critical },
];

const DURATIONS: { key: Duration; label: string }[] = [
  { key: "hours", label: t.questionnaire.duration.hours },
  { key: "day", label: t.questionnaire.duration.day },
  { key: "days", label: t.questionnaire.duration.days },
  { key: "week", label: t.questionnaire.duration.week },
];

const EATINGS: { key: Eating; label: string }[] = [
  { key: "yes", label: t.questionnaire.eating.yes },
  { key: "reduced", label: t.questionnaire.eating.reduced },
  { key: "no", label: t.questionnaire.eating.no },
];

const SYMPTOMS: { key: Symptom; label: string }[] = [
  { key: "bleeding", label: t.questionnaire.symptoms.bleeding },
  { key: "trauma", label: t.questionnaire.symptoms.trauma },
  { key: "vomiting", label: t.questionnaire.symptoms.vomiting },
  { key: "weakness", label: t.questionnaire.symptoms.weakness },
  { key: "breathing", label: t.questionnaire.symptoms.breathing },
  { key: "none", label: t.questionnaire.symptoms.none },
];

const TOTAL_STEPS = 5;
const QUESTIONS = [
  t.questionnaire.q_what, t.questionnaire.q_urgency, t.questionnaire.q_duration, t.questionnaire.q_eating, t.questionnaire.q_symptoms,
];

/** Outside the component: a new type on every render would drop the keyboard focus after each choice. */
function Option({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} aria-pressed={selected} className={styles.option}>{children}</button>;
}

export function Questionnaire() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [a, setA] = useState<QuestionnaireAnswers>({
    intent: "general",
    urgency: null,
    duration: null,
    eating: null,
    symptoms: [],
  });

  // Вільний опис живе тут, щоб нижня CTA і картка результату використовували
  // ОДИН і той самий тріаж-результат (ескалацію за текстом не можна оминути).
  const [freeText, setFreeText] = useState("");

  // A new step is read from its question, not from the "next" button left behind.
  const stepRef = useRef<HTMLDivElement>(null);
  const shownStep = useRef(0);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    stepRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  const reco = recommendFromAnswers(a);
  const triage = resolveTriage(a, freeText);

  function toResults() {
    // The same urgent list as the red button. The "confirmed only" filter is empty until a clinic confirms by phone.
    if (reco.emergencyFirst) { router.push(URGENT_RESULTS_HREF); return; }
    const p = new URLSearchParams();
    if (reco.category !== "all") p.set("category", reco.category);
    router.push(`/nearby?${p.toString()}`);
  }

  function toggleSymptom(key: Symptom) {
    setA((prev) => {
      if (key === "none") return { ...prev, symptoms: ["none"] };
      const without = prev.symptoms.filter((s) => s !== "none");
      const next = without.includes(key)
        ? without.filter((s) => s !== key)
        : [...without, key];
      return { ...prev, symptoms: next };
    });
  }

  return (
    <div className={styles.page}>
      <div className={styles.progress}>
        <span>Крок {step + 1} із {TOTAL_STEPS + 1}</span>
        <button type="button" onClick={toResults}>{t.questionnaire.skip}</button>
        <div className={styles.track} aria-hidden="true"><i style={{ width: `${((step + 1) / (TOTAL_STEPS + 1)) * 100}%` }} /></div>
      </div>

      <h1 className={styles.title}>{t.questionnaire.title}</h1>
      {step === 0 && <p className={styles.intro}>{t.questionnaire.intro}</p>}

      <div ref={stepRef} tabIndex={-1} className={styles.step}>
        {step < TOTAL_STEPS && <h2 className={styles.question}>{QUESTIONS[step]}</h2>}
        {step === 0 && INTENTS.map((o) => (
            <Option
              key={o.key}
              selected={a.intent === o.key}
              onClick={() => setA({ ...a, intent: o.key })}
            >
              {o.label}
            </Option>
          ))}

        {step === 1 && URGENCIES.map((o) => (
            <Option
              key={o.key}
              selected={a.urgency === o.key}
              onClick={() => setA({ ...a, urgency: o.key })}
            >
              {o.label}
            </Option>
          ))}

        {step === 2 && DURATIONS.map((o) => (
            <Option
              key={o.key}
              selected={a.duration === o.key}
              onClick={() => setA({ ...a, duration: o.key })}
            >
              {o.label}
            </Option>
          ))}

        {step === 3 && EATINGS.map((o) => (
            <Option
              key={o.key}
              selected={a.eating === o.key}
              onClick={() => setA({ ...a, eating: o.key })}
            >
              {o.label}
            </Option>
          ))}

        {step === 4 && SYMPTOMS.map((o) => (
            <Option
              key={o.key}
              selected={a.symptoms.includes(o.key)}
              onClick={() => toggleSymptom(o.key)}
            >
              {o.label}
            </Option>
          ))}

        {step === TOTAL_STEPS && (
          <TriageResultCard answers={a} freeText={freeText} onFreeTextChange={setFreeText}>
            <button type="button" onClick={() => router.push(triage.ctaHref)} className={`btn ${triage.level === "emergency_now" ? "btn-emergency" : "btn-brand"}`}>
              {triage.ctaLabel}
            </button>
          </TriageResultCard>
        )}
      </div>

      <div className={styles.actions}>
        {step > 0 && (
          <button type="button" onClick={() => setStep((s) => s - 1)} className="btn btn-ghost">
            {t.questionnaire.back}
          </button>
        )}
        {step < TOTAL_STEPS && (
          <button type="button" onClick={() => setStep((s) => s + 1)} className="btn btn-brand">
            {t.questionnaire.next}
          </button>
        )}
      </div>
    </div>
  );
}
