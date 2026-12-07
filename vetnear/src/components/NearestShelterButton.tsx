"use client";

import { useEffect, useId, useRef, useState } from "react";
import { hasFreshActiveAlert, hasFreshAlertStatus, OFFICIAL_ALERT_MAP, OFFICIAL_SHELTER_MAP } from "@/lib/safety/client";
import { resolveNearestShelterRoute, ShelterRouteError, type ShelterRoutePhase } from "@/lib/safety/nearestShelter";
import type { KyivAlertStatus } from "@/lib/safety/types";
import { AtlasActionIcon } from "@/components/AtlasRecordArt";

const PHASE_TEXT: Record<ShelterRoutePhase, string> = {
  checking: "Перевіряємо тривогу…", locating: "Визначаємо місце…", searching: "Шукаємо укриття…",
};
const isOnline = () => navigator.onLine !== false;

/** Separate manual action; deliberately independent of the automatic overlay toggle. */
export function NearestShelterButton({ alert, onAlertStatus, onRefresh, shelterId }: {
  alert: KyivAlertStatus | null;
  onAlertStatus: (value: KyivAlertStatus) => void;
  onRefresh?: () => void;
  shelterId?: string;
}) {
  const hintId = useId();
  const [phase, setPhase] = useState<ShelterRoutePhase | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const active = hasFreshActiveAlert(alert);
  useEffect(() => {
    if (!active) { request.current?.abort(); request.current = null; setPhase(null); }
    setError(null);
  }, [active]);
  useEffect(() => () => { request.current?.abort(); request.current = null; }, []);

  const navigate = async () => {
    // Also guard the handler against a stale render, keyboard repetition or double tap.
    if (!isOnline() || !hasFreshActiveAlert(alert) || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError(null);
    setPhase("checking");
    const timeout = window.setTimeout(() => controller.abort("timeout"), 35_000);
    try {
      const route = await resolveNearestShelterRoute({ signal: controller.signal, onPhase: setPhase, onAlertStatus, shelterId });
      if (!controller.signal.aborted && isOnline()) {
        // Same-tab navigation avoids asynchronous popup blocking on mobile browsers.
        // The system Back action returns to Poruch without changing the overlay preference.
        window.location.assign(route.url);
      }
    } catch (cause) {
      if (request.current === controller && (!controller.signal.aborted || controller.signal.reason === "timeout")) {
        setError(controller.signal.reason === "timeout"
          ? "Пошук триває занадто довго. Спробуйте ще раз або відкрийте офіційну карту."
          : cause instanceof ShelterRouteError ? cause.message : "Не вдалося побудувати маршрут. Перевірте з’єднання й спробуйте ще раз.");
      }
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) { request.current = null; setPhase(null); }
    }
  };

  const freshClear = alert?.state === "inactive" && hasFreshAlertStatus(alert);
  const unknown = alert !== null && !active && !freshClear;
  const hint = active ? "Піший маршрут у Google Maps. Геолокація потрібна після натискання."
    : !alert ? "Перевіряємо статус тривоги…"
      : freshClear ? "За останньою перевіркою тривоги в Києві немає."
        : "Не вдалося перевірити тривогу. Звіртеся з офіційними сповіщеннями.";
  if (shelterId !== undefined) {
    return <div className="mt-2 text-sm">
      <button type="button" disabled={!active || phase !== null} aria-busy={phase !== null}
        onClick={() => { void navigate(); }} className="min-h-11 font-semibold text-brand underline disabled:opacity-50">
        {phase ? PHASE_TEXT[phase] : "Піший маршрут сюди"}
      </button>
      {phase && <button type="button" className="ml-3 min-h-11 text-ink/75 underline" onClick={() => {
        request.current?.abort(); request.current = null; setPhase(null);
      }}>Скасувати</button>}
      {error && <p role="alert" className="mt-1 text-emergency-700">{error}{" "}
        <a href={OFFICIAL_SHELTER_MAP} target="_blank" rel="noopener noreferrer" className="underline">Офіційна карта</a>
      </p>}
    </div>;
  }
  if (!active) {
    return (
      <div className="border-y border-brand-200 py-3 text-[.95rem] text-ink">
        <div className="flex items-center gap-x-4">
          <button
            type="button"
            aria-label="Укриття"
            disabled
            aria-describedby={hintId}
            className="inline-flex shrink-0 items-center gap-2 font-bold text-ink/75 disabled:cursor-not-allowed"
          >
            <AtlasActionIcon name="shelter" /> Укриття
          </button>
          <p id={hintId} role="status" aria-live="polite" className="min-w-0 flex-1 leading-snug">{hint}</p>
        </div>
        {unknown && (
          <div className="mt-1 flex flex-wrap gap-x-5">
            <a href={OFFICIAL_ALERT_MAP} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Карта тривог ↗</a>
            <a href={OFFICIAL_SHELTER_MAP} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Карта укриттів ↗</a>
            {onRefresh && <button type="button" onClick={onRefresh} className="min-h-11 font-semibold underline underline-offset-4">Перевірити ще раз</button>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          aria-label="Маршрут до укриття: найближчий запис міста"
          aria-describedby={hintId}
          aria-busy={phase !== null}
          disabled={!active || phase !== null}
          onClick={() => { void navigate(); }}
          className="btn btn-emergency min-h-14 text-lg max-sm:w-full"
        >
          <AtlasActionIcon name="shelter" />
          Маршрут до укриття
        </button>
        <p id={hintId} role="status" aria-live="polite" className="min-w-[12rem] flex-1 text-[.95rem] leading-snug text-ink">
          {phase ? PHASE_TEXT[phase] : hint}
        </p>
        {phase && <button type="button" className="btn btn-ghost" onClick={() => {
          request.current?.abort(); request.current = null; setPhase(null);
        }}>Скасувати</button>}
      </div>
      <p className="mt-2 text-sm text-ink/85">Найближче по прямій серед цілодобових записів міста в межах 10 км. Вхід і вільні місця наживо не перевіряються.</p>
      {error && <p role="alert" className="mt-2 font-semibold text-emergency-700">{error}</p>}
      {error && (
        <div className="mt-1 flex flex-wrap items-center gap-x-5 text-[.95rem]">
          {onRefresh && (
            <button type="button" onClick={onRefresh} className="min-h-11 font-semibold underline underline-offset-4">
              Оновити статус
            </button>
          )}
          <a href={OFFICIAL_SHELTER_MAP} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Карта укриттів ↗</a>
        </div>
      )}
    </div>
  );
}
