"use client";

import { useEffect, useState } from "react";
import { useKyivAlert } from "@/hooks/useKyivAlert";
import { hasFreshActiveAlert, OFFICIAL_SHELTER_MAP } from "@/lib/safety/client";
import { NearestShelterButton } from "@/components/NearestShelterButton";
import type { Coordinates } from "@/lib/types";
import type { KyivShelter, KyivSheltersResponse } from "@/lib/safety/types";

const PREF_KEY = "vetnear:shelter-overlay-enabled";

function formatDistance(meters: number): string {
  return meters < 1000 ? `${meters} м` : `${(meters / 1000).toFixed(1).replace(".", ",")} км`;
}

export function useSafetyOverlay(origin: Coordinates | null) {
  const [preferenceEnabled, setEnabledState] = useState(true);
  const [dismissed, setDismissed] = useState(false);
  const { alert, acceptAlert, refresh } = useKyivAlert();
  const [shelters, setShelters] = useState<KyivShelter[]>([]);
  const [shelterWarning, setShelterWarning] = useState<string | null>(null);
  const [selectedShelterId, setSelectedShelterId] = useState<string | null>(null);
  const [loadingShelters, setLoadingShelters] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(PREF_KEY);
      if (stored !== null) setEnabledState(stored !== "false");
    } catch { /* Storage may be disabled; the control still works in this tab. */ }
  }, []);

  const active = hasFreshActiveAlert(alert);
  const enabled = preferenceEnabled && !dismissed;

  // A temporary dismissal is not a permanent opt-out. An outage is not an
  // all-clear; don't reset the decision because one poll failed.
  useEffect(() => {
    if (alert?.state === "inactive") setDismissed(false);
  }, [alert?.state]);

  useEffect(() => {
    if (!active || !enabled || !origin) {
      setShelters([]);
      setSelectedShelterId(null);
      setLoadingShelters(false);
      setShelterWarning(null);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    setShelters([]);
    setSelectedShelterId(null);
    setShelterWarning(null);
    setLoadingShelters(true);
    const params = new URLSearchParams({ lat: String(origin.latitude), lng: String(origin.longitude) });
    void fetch(`/api/safety/shelters?${params}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Shelter source unavailable");
        const value = (await response.json()) as KyivSheltersResponse;
        if (cancelled) return;
        setShelters(value.shelters ?? []);
        setShelterWarning(value.warning ?? null);
        setSelectedShelterId((current) =>
          value.shelters?.some((shelter) => shelter.id === current)
            ? current
            : null,
        );
      })
      .catch(() => {
        if (!cancelled) {
          setShelters([]);
          setShelterWarning("Не вдалося отримати офіційний перелік укриттів.");
        }
      })
      .finally(() => { if (!cancelled) setLoadingShelters(false); });
    return () => { cancelled = true; controller.abort(); };
  }, [active, enabled, origin]);

  const setEnabled = (next: boolean) => {
    setEnabledState(next);
    try { window.localStorage.setItem(PREF_KEY, String(next)); } catch { /* Optional persistence. */ }
  };

  return {
    alert,
    acceptAlert,
    refreshAlert: refresh,
    active,
    enabled,
    setEnabled,
    preferenceEnabled,
    dismissed,
    setDismissed,
    shelters,
    shelterWarning,
    loadingShelters,
    selectedShelterId,
    setSelectedShelterId,
  };
}

export function SafetyPanel({
  safety,
  onOpenMap,
  onResume,
}: {
  safety: ReturnType<typeof useSafetyOverlay>;
  onOpenMap: () => void;
  onResume: () => void;
}) {
  const {
    alert, active, enabled, setEnabled, shelters, shelterWarning,
    loadingShelters, selectedShelterId, setSelectedShelterId,
  } = safety;
  const levelLabel = alert?.level === "red"
    ? "Червона повітряна загроза у Києві"
    : alert?.level === "yellow"
      ? "Жовта дронова загроза у Києві"
      : "Повітряна тривога у Києві";

  if (!active) return <NearestShelterButton alert={alert} onAlertStatus={safety.acceptAlert} onRefresh={safety.refreshAlert} />;

  return (
        <section className="rounded-3xl border border-emergency/30 bg-emergency-50 p-3 sm:p-4" aria-label="Укриття під час тривоги">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p role="status" className="font-display text-lg font-extrabold text-emergency-700">{levelLabel}</p>
              <p className="mt-1 text-xs text-ink/75">{safety.dismissed ? "Підказку згорнуто. Пошук і вибір закладу не змінено." : "Маршрут до закладу не змінюється автоматично."}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (safety.dismissed) safety.setDismissed(false);
                else { safety.setDismissed(true); setSelectedShelterId(null); onResume(); }
              }}
              className="btn btn-ghost min-h-11 py-2 text-sm"
            >
              {safety.dismissed ? "Показати укриття" : "Продовжити до клініки"}
            </button>
          </div>

          {!safety.dismissed && <>
          <div className="mt-2">
            <NearestShelterButton alert={alert} onAlertStatus={safety.acceptAlert} onRefresh={safety.refreshAlert} />
          </div>
          <details className="mt-2"><summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-brand">Точки на карті й налаштування</summary>
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-emergency/15 bg-white/70 px-3 py-1.5 text-xs font-medium text-ink/70">
            <input
              type="checkbox"
              checked={safety.preferenceEnabled}
              onChange={(event) => setEnabled(event.target.checked)}
              className="h-4 w-4 accent-brand"
            />
            Показувати точки укриттів під час тривоги
          </label>

          {enabled && (
            <div className="mt-4">
              {!shelters.length && (
                <p className="text-sm text-ink/75">
                  {loadingShelters ? "Шукаємо найближчі укриття…" : "Потрібна геолокація або офіційний набір тимчасово недоступний."}
                </p>
              )}
              {shelters.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {shelters.slice(0, 3).map((shelter, index) => (
                    <div
                      key={shelter.id}
                      className={`min-w-[220px] rounded-2xl border p-3 text-left text-sm ${
                        shelter.id === selectedShelterId
                          ? "border-emergency bg-white ring-1 ring-emergency/20"
                          : "border-emergency/20 bg-white/70"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => { setSelectedShelterId(shelter.id); onOpenMap(); }}
                        className="block w-full text-left"
                      >
                        <span className="font-bold text-emergency-700">{index + 1}. {formatDistance(shelter.distanceMeters)}</span>
                        <span className="mt-1 block font-medium text-ink">{shelter.address}</span>
                        <span className="mt-1 block text-xs text-ink/75">
                        {shelter.declaredOpen24h ? "У наборі: цілодобово" : shelter.workingHours ?? "Графік не вказано"}
                        </span>
                      </button>
                      <NearestShelterButton alert={alert} onAlertStatus={safety.acceptAlert} shelterId={shelter.id} />
                    </div>
                  ))}
                </div>
              )}
              {shelterWarning && <p className="mt-2 text-xs font-semibold text-ink/80" role="status">{shelterWarning}</p>}
              {shelters.length > 0 && (
                <p className="mt-1 text-xs text-ink/75">
                  Відстань — по прямій. Після вибору точки пунктир показує напрямок, а не прохідний шлях. Покроковий маршрут відкриється лише за вашим запитом.
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={onOpenMap} className="btn btn-brand py-2 text-sm">
                  Відкрити карту укриттів
                </button>
                <a href={OFFICIAL_SHELTER_MAP} target="_blank" rel="noopener noreferrer" className="btn btn-ghost py-2 text-sm">
                  Офіційна карта ↗
                </a>
              </div>
            </div>
          )}
          {!enabled && <a href={OFFICIAL_SHELTER_MAP} target="_blank" rel="noopener noreferrer" className="block min-h-11 content-center text-xs text-brand underline">Офіційна карта укриттів ↗</a>}
          </details></>}
        </section>
  );
}
