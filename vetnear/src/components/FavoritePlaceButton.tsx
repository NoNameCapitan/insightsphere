"use client";

import { useId, useState } from "react";
import { feedback } from "@/lib/feedback";
import { track } from "@/lib/analytics";
import { toggleFavoritePlace } from "@/lib/favorites/store";
import { useFavoritePlaces } from "@/lib/favorites/useFavoritePlaces";
import styles from "./SavedPlaces.module.css";

/** One heart per place; every instance follows the same browser-local list (and other tabs). */
export function FavoritePlaceButton({ placeId, compact = false }: { placeId: string; compact?: boolean }) {
  const { ids, loaded } = useFavoritePlaces();
  const favorite = ids.includes(placeId);
  const [error, setError] = useState<string | null>(null);
  // The heart beats for the press itself, never for a page that opens with places already saved.
  const [beat, setBeat] = useState(false);
  const errorId = useId();

  const toggle = () => {
    try {
      const saved = toggleFavoritePlace(placeId);
      setError(null);
      setBeat(saved);
      feedback.saved(saved);
      if (saved) track("place_saved", { placeId });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не вдалося зберегти місце. Спробуйте ще раз.");
    }
  };

  return (
    <span className={styles.favoriteWrap}>
      <button
        type="button"
        aria-label={favorite ? "Прибрати зі збережених" : "Зберегти місце"}
        aria-pressed={favorite}
        aria-describedby={error ? errorId : undefined}
        disabled={!loaded}
        title={favorite ? "У збережених" : "Зберегти місце"}
        data-beat={beat || undefined}
        onAnimationEnd={() => setBeat(false)}
        onClick={toggle}
        className={`favorite-place ${styles.heart} ${compact ? styles.compact : ""}`}
      >
        <svg viewBox="0 0 24 24" fill={favorite ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M20.8 4.9c-2.2-2.1-5.7-1.9-7.7.4L12 6.6l-1.1-1.3c-2-2.3-5.5-2.5-7.7-.4-2.4 2.3-2.5 6.2-.2 8.6L12 22l9-8.5c2.3-2.4 2.2-6.3-.2-8.6Z" strokeLinejoin="round" />
        </svg>
      </button>
      {error && <span id={errorId} role="alert" className={styles.favoriteError}>{error}</span>}
    </span>
  );
}
