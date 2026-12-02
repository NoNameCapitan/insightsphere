"use client";

import { useState } from "react";

/** A local lost-pet notice has no public URL. Share only user-previewed text,
 * with a destination chosen by the person, never a generic or private link. */
export function ShareRow({ text, disabled = false }: { text: string; disabled?: boolean }) {
  const [feedback, setFeedback] = useState("");
  const [manual, setManual] = useState(false);
  async function send(copy: boolean) {
    setFeedback(""); setManual(false);
    if (!copy && typeof navigator.share === "function") {
      try { await navigator.share({ text }); return; }
      catch (error) { if (error && typeof error === "object" && "name" in error && error.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(text); setFeedback("Текст скопійовано. Вставте його в обрану групу."); }
    catch { setManual(true); setFeedback("Виділіть і скопіюйте текст для своєї групи."); }
  }
  return <div>
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={disabled} className="btn btn-brand min-h-11 text-sm" onClick={() => void send(false)}>Поділитися оголошенням</button>
      <button type="button" disabled={disabled} className="btn btn-ghost min-h-11 text-sm" onClick={() => void send(true)}>Скопіювати текст</button>
    </div>
    <p role="status" className="mt-1 text-sm">{feedback}</p>
    {manual && !disabled && <textarea readOnly value={text} rows={5} aria-label="Текст для копіювання" onFocus={e => e.currentTarget.select()} className="w-full rounded-lg border p-2" />}
  </div>;
}
