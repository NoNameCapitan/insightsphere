"use client";

import { useState } from "react";

/** Only share the public branch: never copy the current query, location or pet. */
export function PublicPlaceShare({ slug, name }: { slug: string; name: string }) {
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState("");
  async function share() {
    const url = new URL("/place/" + encodeURIComponent(slug), window.location.origin).href;
    setManual(""); setMessage("");
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: name + " · VetNear", url });
        return;
      }
    } catch (error) {
      if (error && typeof error === "object" && "name" in error && error.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Посилання на заклад скопійовано.");
    } catch {
      setManual(url);
      setMessage("Виділіть і скопіюйте посилання.");
    }
  }
  return <div className="mt-2 print:hidden">
    <button type="button" onClick={share} className="min-h-11 rounded-lg px-2 text-sm font-semibold text-brand underline decoration-dotted underline-offset-4">Поділитися закладом</button>
    <p role="status" className="text-sm text-ink/75">{message}</p>
    {manual && <input aria-label="Публічне посилання на заклад" readOnly value={manual} onFocus={e => e.currentTarget.select()} className="w-full rounded-lg border p-2 text-sm" />}
  </div>;
}
