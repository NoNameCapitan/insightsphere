"use client";
// "Ще з Google Maps" (1.62): more places from Google, live, under our own list.
//
// Asked only when the reader presses the button, never stored, never drawn on
// our maps, always under Google Maps' name and apart from our records. A
// Google result is a lead to call, not a check (src/lib/google/places.ts).
import { useEffect, useRef, useState } from "react";
import { formatDistance } from "@/components/ukraine/placeLayer";
import { byDistance, coarsePoint, GOOGLE_ATTRIBUTION, GOOGLE_QUERIES, googleCategoryFor, newToUs, type GoogleLivePlace } from "@/lib/google/places";
import type { Coordinates, Place, PlaceCategory } from "@/lib/types";
import styles from "./AtlasDirectory.module.css";

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; places: (GoogleLivePlace & { km: number })[]; total: number }
  | { kind: "off" }
  | { kind: "error"; message: string };

export interface GoogleMoreProps {
  /** The server holds a Google key; without one, a plain link to Google Maps. */
  enabled: boolean;
  category: PlaceCategory | "all";
  query: string;
  /** Where to look: the reader's point, else the city centre. */
  center: Coordinates;
  radiusKm: number;
  cityName: string;
  /** Everything we already list in this city: Google repeats of these are left out. */
  ours: readonly Place[];
  urgent: boolean;
}

const SHOWN = 8;

/** A search in the reader's own Google Maps: no key, no data of ours, just a way forward. */
export function googleMapsSearchUrl(text: string, cityName: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${text} ${cityName}`)}`;
}

function telHref(phone: string): string {
  return `tel:${phone.replace(/(?!^\+)\D/g, "")}`;
}

export function GoogleMore({ enabled, category, query, center, radiusKm, cityName, ours, urgent }: GoogleMoreProps) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const heading = useRef<HTMLHeadingElement>(null);
  // The answer replaces the button the reader pressed: take them to it once it is drawn.
  useEffect(() => { if (state.kind === "ready") heading.current?.focus(); }, [state.kind]);
  const googleCategory = googleCategoryFor(urgent ? "veterinary_clinic" : category);
  const label = GOOGLE_QUERIES[googleCategory].label;
  const searchText = query || GOOGLE_QUERIES[googleCategory].text;
  const outside = (
    <a className={styles.googleOut} href={googleMapsSearchUrl(searchText, cityName)} target="_blank" rel="noopener noreferrer">
      {query ? <>Шукати «{query}» у Google Maps</> : <>Шукати {label} в Google Maps</>}
      <span className="sr-only"> (відкриється нова вкладка; це не наші дані)</span>
      <span aria-hidden="true"> ↗</span>
    </a>
  );

  async function load() {
    setState({ kind: "loading" });
    const point = coarsePoint(center);
    const params = new URLSearchParams({ lat: String(point.latitude), lng: String(point.longitude), r: String(Math.round(radiusKm)), category: googleCategory });
    if (query) params.set("q", query);
    try {
      const response = await fetch(`/api/google-places?${params}`, { cache: "no-store" });
      const body = (await response.json().catch(() => ({}))) as { available?: boolean; places?: GoogleLivePlace[]; error?: string };
      if (body.available === false) { setState({ kind: "off" }); return; }
      if (!response.ok || !Array.isArray(body.places)) {
        setState({ kind: "error", message: body.error || "Google Maps зараз не відповідає." });
        return;
      }
      const fresh = newToUs(body.places, ours);
      setState({ kind: "ready", places: byDistance(fresh, center).slice(0, SHOWN), total: body.places.length });
    } catch {
      setState({ kind: "error", message: "Немає звʼязку з Google Maps." });
    }
  }

  if (!enabled || state.kind === "off") {
    return (
      <p className={styles.googleIntro}>
        <strong>{urgent ? "Мало варіантів?" : "Не знайшли потрібне?"}</strong> {outside}
      </p>
    );
  }

  if (state.kind !== "ready") {
    const busy = state.kind === "loading";
    return (
      <div className={styles.googleIntro}>
        <p>
          <strong>{urgent ? "Мало варіантів?" : "Не знайшли потрібне?"}</strong>{" "}
          {query ? <>Пошукаємо «{query}» у Google Maps.</> : <>Ще {label} поруч є в Google Maps.</>}
        </p>
        <button type="button" className={styles.googleButton} onClick={load} disabled={busy} aria-busy={busy || undefined}>
          {busy ? "Шукаємо в Google Maps…" : "Показати з Google Maps"}
        </button>
        {state.kind === "error" && <p role="alert" className={styles.googleError}>{state.message} {outside}</p>}
      </div>
    );
  }

  return (
    <section className={styles.googleMore} aria-labelledby="google-more-title">
      <header className={styles.googleHead}>
        <h2 id="google-more-title" ref={heading} tabIndex={-1}>
          {query ? <>«{query}» у Google Maps</> : <>Ще {label} з Google Maps</>}
        </h2>
        <p>
          {urgent ? "Ми їх не перевіряли й не знаємо, чи приймають зараз. Телефонуйте перед виїздом." : "Ми їх не перевіряли: телефонуйте перед виїздом."}
        </p>
      </header>
      {state.places.length > 0 ? (
        <ol className={styles.googleList}>
          {state.places.map((place) => (
            <li key={place.placeId} className={styles.googleRow}>
              <p className={styles.googleText}>
                <strong>{place.name}</strong>
                <span>{place.address && <>{place.address} · </>}<span className="tabular-nums">{formatDistance(place.km)}</span></span>
              </p>
              <span className={styles.googleActions}>
                {place.phone && <a href={telHref(place.phone)}>Подзвонити<span className="sr-only"> у «{place.name}»</span></a>}
                <a href={place.mapsUrl} target="_blank" rel="noopener noreferrer">
                  У Google Maps<span className="sr-only">: «{place.name}» (відкриється нова вкладка)</span><span aria-hidden="true"> ↗</span>
                </a>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.googleEmpty}>
          {state.total > 0 ? "Нічого нового: усе, що Google Maps знає поруч, уже є в нашому списку." : "У Google Maps поруч нічого не знайшлося."} {outside}
        </p>
      )}
      {/* The source of everything above, named as Google asks: plain, untranslated. */}
      <p className={styles.googleCredit} translate="no" lang="en">{GOOGLE_ATTRIBUTION}</p>
    </section>
  );
}
