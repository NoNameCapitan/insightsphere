"use client";

import { useEffect, useRef, useState } from "react";
import { FEEDBACK_EVENT, type FeedbackMessage } from "@/lib/feedback";
import styles from "./AtlasFeedback.module.css";

const VISIBLE_MS = 4200;

/** One host in the layout. The live region is always present so the first message is announced too. */
export function AtlasFeedback() {
  const [message, setMessage] = useState<(FeedbackMessage & { key: number }) | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const onMessage = (event: Event) => {
      const detail = (event as CustomEvent<FeedbackMessage>).detail;
      if (!detail?.text) return;
      window.clearTimeout(timer.current);
      setMessage({ ...detail, key: Date.now() });
      timer.current = window.setTimeout(() => setMessage(null), VISIBLE_MS);
    };
    const clear = () => { window.clearTimeout(timer.current); setMessage(null); };
    window.addEventListener("poruch:call-prompt", clear);
    window.addEventListener(FEEDBACK_EVENT, onMessage);
    return () => { window.removeEventListener("poruch:call-prompt", clear); window.removeEventListener(FEEDBACK_EVENT, onMessage); window.clearTimeout(timer.current); };
  }, []);

  return (
    <div className={styles.region} role="status" aria-live="polite" aria-atomic="true">
      {message && (
        <div key={message.key} className={styles.slip}>
          <p className={styles.text}>{message.text}</p>
          {message.detail && <p className={styles.detail}>{message.detail}</p>}
          <button type="button" className={styles.close} onClick={() => setMessage(null)} aria-label="Закрити повідомлення">×</button>
        </div>
      )}
    </div>
  );
}
