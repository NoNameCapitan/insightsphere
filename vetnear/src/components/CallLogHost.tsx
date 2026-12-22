"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { OUTCOME_LABEL, addCall, readLog, setOutcome, writeLog, type CallEntry, type CallOutcome } from "@/lib/calls/log";
import styles from "./CallLog.module.css";

/** Ask only about a call made in the last half hour. */
const ASK_WITHIN_MS = 30 * 60 * 1000;
/** Where no dialer took over the screen (desktop), ask after a moment. */
const ASK_AFTER_MS = 1100;

const CHOICES: { outcome: CallOutcome; label: string }[] = [
  { outcome: "accepted", label: "Кажуть, приймуть" },
  { outcome: "no_answer", label: "Не відповіли" },
  { outcome: "declined", label: "Зараз не приймуть" },
  { outcome: "referred", label: "Порадили інше місце" },
];

const AFTER: Record<CallOutcome, string> = {
  accepted: "Позначено лише у вас. Перед виїздом уточніть адресу і вхід — і візьміть телефон з медкарткою.",
  no_answer: "Позначено. Це не відмова: можна набрати ще раз або спробувати наступну клініку зі списку.",
  declined: "Позначено. У терміновому списку видно, кому ви ще не дзвонили.",
  referred: "Позначено. Якщо назвали адресу — знайдіть її в пошуку і зателефонуйте перед виїздом.",
};

/**
 * Remembers taps on clinic phone links (links carrying data-call-place) and,
 * when the person comes back from the dialer, asks one short question: how did
 * it go? Everything stays in this browser; nothing is sent anywhere.
 */
export function CallLogHost() {
  const [asking, setAsking] = useState<CallEntry | null>(null);
  const [answered, setAnswered] = useState<{ entry: CallEntry; outcome: CallOutcome } | null>(null);
  const pending = useRef<CallEntry | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const ask = useCallback(() => {
    const entry = pending.current;
    if (!entry) return;
    pending.current = null;
    window.clearTimeout(timer.current);
    if (Date.now() - Date.parse(entry.at) > ASK_WITHIN_MS) return;
    setAnswered(null);
    window.dispatchEvent(new Event("poruch:call-prompt"));
    setAsking(entry);
  }, []);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href^='tel:'][data-call-place]") as HTMLAnchorElement | null;
      if (!link) return;
      const { log, entry } = addCall(readLog(), {
        placeId: link.dataset.callPlace ?? "",
        name: link.dataset.callName ?? "",
        phone: link.getAttribute("href")!.slice(4),
      });
      setAnswered(null);
      setAsking(null);
      writeLog(log);
      pending.current = entry;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => { if (document.visibilityState === "visible") ask(); }, ASK_AFTER_MS);
    };
    const onVisible = () => { if (document.visibilityState === "visible") ask(); };
    document.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onVisible);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onVisible);
      window.clearTimeout(timer.current);
    };
  }, [ask]);

  const choose = (outcome: CallOutcome) => {
    if (!asking) return;
    writeLog(setOutcome(readLog(), asking.id, outcome));
    if ((outcome === "no_answer" || outcome === "declined") && document.getElementById("urgent-chain")) {
      setAsking(null);
      requestAnimationFrame(() => {
        const target = document.getElementById("next-urgent-call");
        if (target) {
          target.focus({preventScroll:true});
          target.scrollIntoView({block:"start", behavior:"instant"});
        } else {
          setAnswered({ entry: asking, outcome });
          window.setTimeout(() => setAnswered(v => v?.entry.id === asking.id ? null : v), 5500);
        }
      });
      return;
    }
    setAnswered({ entry: asking, outcome });
    setAsking(null);
    window.setTimeout(() => setAnswered((current) => (current?.entry.id === asking.id ? null : current)), 6500);
  };

  if (!asking && !answered) return null;
  return (
    <div className={styles.host}>
      {asking ? (
        <section tabIndex={-1} ref={el=>{ if(el && !el.contains(document.activeElement)) el.focus({preventScroll:true}); }} onKeyDown={e=>{if(e.key==="Escape") setAsking(null);}} className={styles.ask} role="dialog" aria-labelledby="call-ask-title" aria-describedby="call-ask-note">
          <p id="call-ask-title" className={styles.askTitle}>Як пройшов дзвінок у «{asking.name || "клініку"}»?</p>
          <div className={styles.choices}>
            {CHOICES.map(({ outcome, label }) => (
              <button key={outcome} type="button" className={outcome === "accepted" ? styles.choiceMain : styles.choice} onClick={() => choose(outcome)}>{label}</button>
            ))}
          </div>
          <p id="call-ask-note" className={styles.askNote}>Позначка лише для вас, на цьому пристрої. Вона не змінює перевірку закладу й нікуди не надсилається.</p>
          <button type="button" className={styles.skip} onClick={() => setAsking(null)}>Пропустити</button>
        </section>
      ) : answered && (
        <p className={styles.done} role="status">
          <strong>{answered.entry.name}: {OUTCOME_LABEL[answered.outcome]}.</strong> {AFTER[answered.outcome]}
        </p>
      )}
    </div>
  );
}
