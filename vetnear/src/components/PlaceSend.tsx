"use client";

import { useId, useState } from "react";
import { track } from "@/lib/analytics";
import { buildVCard, placeShareText, publicPlacePath, vcardFileName, type ContactPlace } from "@/lib/places/contactCard";
import styles from "./PlaceSend.module.css";

type Source = "card" | "page";

function isAbort(error: unknown): boolean {
  return Boolean(error) && typeof error === "object" && "name" in (error as object) && (error as { name: string }).name === "AbortError";
}

/**
 * «Надіслати» and «Зберегти номер» (1.67): the place's name, number, address and
 * public page — to yourself in Telegram or Viber, or to whoever drives.
 * Only after a tap, and never the reader's location, query, pet or call log.
 */
export function PlaceSend({ place, publicSlug, source, layout = "links" }: {
  place: ContactPlace;
  /** The canonical public page; null for a record that lives only in this browser. */
  publicSlug: string | null;
  source: Source;
  layout?: "links" | "buttons";
}) {
  const [panel, setPanel] = useState(false);
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState("");
  const panelId = useId();
  const text = placeShareText(place);

  const pageUrl = () => (publicSlug ? new URL(publicPlacePath(publicSlug), window.location.origin).href : null);
  const message = () => { const url = pageUrl(); return url ? `${text}\n${url}` : text; };

  async function send() {
    setStatus(""); setManual("");
    const url = pageUrl();
    if (typeof navigator.share === "function") {
      try {
        await navigator.share(url ? { title: `${place.name} · Ветнір`, text, url } : { title: `${place.name} · Ветнір`, text });
        track("place_shared", { placeId: place.id, via: "native", source });
        return;
      } catch (error) {
        if (isAbort(error)) return;
      }
    }
    setPanel((open) => !open);
  }

  async function copy() {
    const all = message();
    try {
      await navigator.clipboard.writeText(all);
      setStatus("Скопійовано: назва, номер і адреса.");
      track("place_shared", { placeId: place.id, via: "copy", source });
    } catch {
      setManual(all);
      setStatus("Виділіть текст і скопіюйте його.");
    }
  }

  function saveNumber() {
    const card = buildVCard(place, { url: pageUrl() });
    const href = URL.createObjectURL(new Blob([card], { type: "text/vcard;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = href;
    link.download = vcardFileName(place);
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 15_000);
    track("contact_saved", { placeId: place.id, source });
    setStatus("Контакт збережено у файл. Відкрийте його, щоб додати номер у телефон.");
  }

  const url = panel ? pageUrl() : null;
  const telegram = panel ? `https://t.me/share/url?url=${encodeURIComponent(url ?? text)}${url ? `&text=${encodeURIComponent(text)}` : ""}` : "";
  const viber = panel ? `viber://forward?text=${encodeURIComponent(message())}` : "";

  return <div className={styles.send} data-layout={layout}>
    <div className={styles.actions}>
      <button type="button" className={styles.action} onClick={() => void send()}
        aria-expanded={panel} aria-controls={panel ? panelId : undefined}
        aria-label={`Надіслати контакт: ${place.name}`}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8.4l10.8-5.2-3.6 10.4-2.3-4.1z" /><path d="M7.4 9.5l5.9-6.3" /></svg>
        Надіслати
      </button>
      {place.phone && <button type="button" className={styles.action} onClick={saveNumber}
        aria-label={`Зберегти номер у контакти: ${place.name}`}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="6.2" cy="5.4" r="2.5" /><path d="M1.8 13.4c.5-2.6 2.2-4 4.4-4s3.9 1.4 4.4 4M12.6 5.2v4.4M10.4 7.4h4.4" /></svg>
        Зберегти номер
      </button>}
    </div>
    {panel && <div id={panelId} className={styles.panel}>
      <a href={telegram} target="_blank" rel="noopener noreferrer" className={styles.target}
        onClick={() => track("place_shared", { placeId: place.id, via: "telegram", source })}>Telegram</a>
      <a href={viber} className={styles.target}
        onClick={() => track("place_shared", { placeId: place.id, via: "viber", source })}>Viber</a>
      <button type="button" className={styles.target} onClick={() => void copy()}>Скопіювати</button>
    </div>}
    <p role="status" className={styles.status}>{status}</p>
    {manual && <textarea readOnly value={manual} rows={4} aria-label="Контакт закладу для копіювання"
      onFocus={(event) => event.currentTarget.select()} className={styles.manual} />}
  </div>;
}
