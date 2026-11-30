"use client";

import { useEffect, useRef, useState } from "react";
import { VERTICAL } from "@/config/verticals/pet-care-kyiv";
import { isWithinCityBounds } from "@/config/vertical";
import { t } from "@/lib/i18n";
import type { Coordinates } from "@/lib/types";

// Offline-safe city presets (no API key needed). Free-text optionally
// resolves via OpenStreetMap Nominatim only when the user submits an address.
const CITY_PRESETS: { label: string; coords: Coordinates }[] = [
  { label: "Київ — центр", coords: { latitude: 50.4501, longitude: 30.5234 } },
  { label: "Київ — Поділ", coords: { latitude: 50.4659, longitude: 30.5167 } },
  { label: "Київ — Печерськ", coords: { latitude: 50.4275, longitude: 30.5385 } },
  { label: "Київ — Оболонь", coords: { latitude: 50.5012, longitude: 30.4985 } },
  { label: "Київ — Позняки", coords: { latitude: 50.4047, longitude: 30.6286 } },
];

export function GeoFallback({
  onResolved,
  compact = false,
}: {
  onResolved: (coords: Coordinates) => void;
  compact?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); pending.current = null; }, []);

  async function search() {
    const address = query.trim();
    if (!address || busy) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const { minLat, maxLat, minLng, maxLng } = VERTICAL.city.bounds;
      const params = new URLSearchParams({
        q: address, format: "json", limit: "1", countrycodes: "ua",
        viewbox: `${minLng},${maxLat},${maxLng},${minLat}`, bounded: "1",
      });
      const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
        signal: controller.signal, headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error("unavailable");
      const data = await res.json();
      const hit = Array.isArray(data) && data[0];
      if (!hit || !isWithinCityBounds(VERTICAL, Number(hit.lat), Number(hit.lon))) {
        setError("Адресу не знайдено. Уточніть вулицю та номер або оберіть одну з точок нижче.");
        return;
      }
      onResolved({ latitude: Number(hit.lat), longitude: Number(hit.lon) });
    } catch {
      if (controller === pending.current) setError("Пошук адреси недоступний. Спробуйте ще раз або оберіть одну з точок нижче.");
    } finally {
      window.clearTimeout(timeout);
      if (controller === pending.current) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <div className={compact ? "" : "card p-4"}>
      {!compact && <h3 className="mb-2 text-base font-bold">{t.nearby.manualTitle}</h3>}
      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void search(); }}>
        <input
          name="address" autoComplete="off" type="search" enterKeyHint="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setError(""); }}
          placeholder="Вулиця й номер у Києві"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-brand-100 bg-surface px-3 py-2 text-base"
          aria-label="Адреса для пошуку поруч"
        />
        <button type="submit" disabled={busy || !query.trim()} className="btn btn-ghost min-h-11 px-3 text-sm disabled:opacity-60">
          {busy ? "Шукаємо…" : "Вибрати"}
        </button>
      </form>
      {error && <p role="status" className="mt-2 text-sm text-ink/75">{error}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {CITY_PRESETS.map((c) => (
          <button
            key={c.label}
            type="button" onClick={() => { pending.current?.abort(); pending.current = null; setBusy(false); setError(""); onResolved(c.coords); }}
            className="chip-off min-h-11 text-xs"
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}
