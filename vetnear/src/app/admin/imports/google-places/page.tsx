"use client";
// The Google call queue (1.62).
//
// A lead is a Google place ID and nothing else — Google's terms let us keep
// the ID and no other content. Whoever works the queue opens the place in
// Google Maps, calls it, and records the outcome here (on this device) and in
// the call sheet. Only what the place itself confirms on the phone becomes one
// of our records; a lead is never public and never a check, and no answer here
// ever says a place takes urgent patients at night (docs/PRODUCT_CHARTER_UK.md).
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { DemoAdminBanner } from "@/components/DemoBanner";
import { CITIES, cityById } from "@/lib/cities";
import { GOOGLE_PLACE_LEADS } from "@/lib/data/google-places";
import { PLACES } from "@/lib/data/places";
import { mapsUrlForPlaceId } from "@/lib/google/places";
import { CATEGORY_LABELS } from "@/lib/labels";
import { EXTERNAL_LINK_PROPS } from "@/lib/security/url";
import { readJSON, writeJSON } from "@/lib/storage";
import type { GooglePlaceLead } from "@/lib/types";

type Decision = "added" | "needs_call" | "no_answer" | "duplicate" | "wrong_category" | "closed";

interface ReviewState { decision?: Decision; updatedAt: string }
type ReviewMap = Record<string, ReviewState>;

const REVIEW_KEY = "poruch:google-leads-review";

const DECISION_LABEL: Record<Decision, string> = {
  added: "Додано після дзвінка",
  needs_call: "Подзвонити ще",
  no_answer: "Не відповіли",
  duplicate: "Уже є в нас",
  wrong_category: "Не наш профіль",
  closed: "Не працює",
};
const DECISIONS = Object.keys(DECISION_LABEL) as Decision[];

const leadId = (lead: GooglePlaceLead) => `${lead.city}|${lead.placeId}`;
const OUR_NAMES = new Map(PLACES.map((p) => [p.id, p.name]));

function download(filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function csvEscape(value: unknown): string {
  const s = value == null ? "" : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function mapsUrl(lead: GooglePlaceLead): string {
  return mapsUrlForPlaceId(lead.placeId, `${CATEGORY_LABELS[lead.category]} ${cityById(lead.city)?.name ?? ""}`.trim());
}

export default function GoogleLeadsPage() {
  const [review, setReview] = useState<ReviewMap>({});
  const [city, setCity] = useState("all");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("open");
  const [newOnly, setNewOnly] = useState(true);

  useEffect(() => { setReview(readJSON<ReviewMap>(REVIEW_KEY, {})); }, []);

  const update = (id: string, patch: Partial<ReviewState>) => setReview((prev) => {
    const next = { ...prev, [id]: { ...prev[id], ...patch, updatedAt: new Date().toISOString() } };
    writeJSON(REVIEW_KEY, next);
    return next;
  });

  const cities = useMemo(() => CITIES.filter((c) => GOOGLE_PLACE_LEADS.some((l) => l.city === c.id)), []);
  const categories = useMemo(() => [...new Set(GOOGLE_PLACE_LEADS.map((l) => l.category))], []);

  const filtered = useMemo(() => GOOGLE_PLACE_LEADS.filter((lead) => {
    const decision = review[leadId(lead)]?.decision;
    if (city !== "all" && lead.city !== city) return false;
    if (category !== "all" && lead.category !== category) return false;
    if (newOnly && lead.matchedPlaceId) return false;
    if (status === "open") return !decision || decision === "needs_call" || decision === "no_answer";
    if (status === "undecided") return !decision;
    return status === "all" || decision === status;
  }), [review, city, category, status, newOnly]);

  const counts = useMemo(() => ({
    total: GOOGLE_PLACE_LEADS.length,
    fresh: GOOGLE_PLACE_LEADS.filter((l) => !l.matchedPlaceId).length,
    added: GOOGLE_PLACE_LEADS.filter((l) => review[leadId(l)]?.decision === "added").length,
    open: GOOGLE_PLACE_LEADS.filter((l) => { const d = review[leadId(l)]?.decision; return !d || d === "needs_call" || d === "no_answer"; }).length,
  }), [review]);

  // The sheet holds our own columns for what the place says on the phone; Google's content is never copied into it.
  const exportSheet = () => {
    const cols = ["google_place_id", "city", "category", "maps_url", "decision", "called_at", "caller", "reached", "name_said", "address_said", "phone_called", "hours_said", "notes"];
    const rows = filtered.map((lead) => [
      lead.placeId, lead.city, lead.category, mapsUrl(lead), review[leadId(lead)]?.decision ?? "", "", "", "", "", "", "", "",
    ].map(csvEscape).join(","));
    download("google-call-sheet.csv", `${[cols.join(","), ...rows].join("\n")}\n`, "text/csv");
  };

  return (
    <div className="container-px mx-auto max-w-5xl py-6">
      <Link href="/admin/imports" className="text-sm text-brand hover:underline">← Імпорти</Link>
      <h1 className="mt-2 font-display text-2xl font-extrabold text-ink">Черга дзвінків із Google Maps</h1>
      <p className="mt-1 max-w-3xl text-ink/70">
        Google дозволяє зберігати лише ідентифікатор закладу, тому тут немає назв, адрес і телефонів.
        Відкрийте заклад у Google Maps, зателефонуйте, і в базу внесіть лише те, що підтвердили в самому закладі.
        Рішення зберігаються тільки в цьому браузері.
      </p>
      <div className="mt-4"><DemoAdminBanner /></div>

      <p className="mt-3 rounded-2xl border border-emergency/30 bg-emergency-50 px-4 py-3 text-sm text-emergency-700">
        Цілодобову роботу чи нічний прийом не позначаємо ні з Google, ні з відповіді «так, працюємо». Це окремі факти,
        які записуються в аркуш дзвінків за правилами хартії.
      </p>

      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([["У черзі", counts.open], ["Нові для нас", counts.fresh], ["Додано після дзвінка", counts.added], ["Усього", counts.total]] as const).map(([label, value]) => (
          <div key={label} className="card px-3 py-2 text-center">
            <dd className="text-lg font-bold tabular-nums text-ink">{value}</dd>
            <dt className="text-xs text-ink/60">{label}</dt>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-brand-100 p-3">
        <label className="sr-only" htmlFor="lead-city">Місто</label>
        <select id="lead-city" value={city} onChange={(e) => setCity(e.target.value)} className="min-h-11 rounded-xl border border-brand-100 px-2 text-sm">
          <option value="all">Усі міста</option>
          {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <label className="sr-only" htmlFor="lead-kind">Вид закладу</label>
        <select id="lead-kind" value={category} onChange={(e) => setCategory(e.target.value)} className="min-h-11 rounded-xl border border-brand-100 px-2 text-sm">
          <option value="all">Усі види</option>
          {categories.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
        </select>
        <label className="sr-only" htmlFor="lead-status">Стан</label>
        <select id="lead-status" value={status} onChange={(e) => setStatus(e.target.value)} className="min-h-11 rounded-xl border border-brand-100 px-2 text-sm">
          <option value="open">Ще дзвонити</option>
          <option value="undecided">Без рішення</option>
          <option value="all">Усі</option>
          {DECISIONS.map((d) => <option key={d} value={d}>{DECISION_LABEL[d]}</option>)}
        </select>
        <label className="flex min-h-11 items-center gap-1.5 text-sm text-ink/75">
          <input type="checkbox" checked={newOnly} onChange={(e) => setNewOnly(e.target.checked)} /> Лише нові для нас
        </label>
        <button type="button" onClick={exportSheet} disabled={!filtered.length} className="btn btn-ghost ml-auto py-2 text-sm">Аркуш дзвінків (CSV)</button>
      </div>
      <p className="mt-2 text-xs text-ink/60" role="status">Показано: {filtered.length} з {counts.total}</p>

      {counts.total === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-brand-100 p-8 text-ink/75">
          <p className="font-semibold text-ink">Черга порожня.</p>
          <p className="mt-1 text-sm">
            Її заповнює <code>npm run import:google-places</code> з ключем <code>GOOGLE_PLACES_API_KEY</code> (лише на сервері,
            ніколи не <code>NEXT_PUBLIC_</code>). Порядок описано в <code>docs/kyiv-real-data-import.md</code>.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <p className="mt-6 rounded-3xl border border-dashed border-brand-100 p-8 text-center text-ink/60">За цими умовами в черзі нікого немає.</p>
      ) : (
        <ul className="mt-3 divide-y divide-brand-100/70 rounded-2xl border border-brand-100">
          {filtered.map((lead) => {
            const id = leadId(lead);
            const state = review[id];
            return (
              <li key={id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{CATEGORY_LABELS[lead.category]} · {cityById(lead.city)?.name ?? lead.city}</p>
                  <p className="text-xs text-ink/60">
                    <span translate="no" className="font-mono">…{lead.placeId.slice(-8)}</span> · знайдено {lead.firstSeen}
                    {lead.lastSeen !== lead.firstSeen && `, востаннє ${lead.lastSeen}`}
                    {lead.matchedPlaceId && <> · уже в нас: {OUR_NAMES.get(lead.matchedPlaceId) ?? "запис відкритих даних"}</>}
                  </p>
                  <a href={mapsUrl(lead)} {...EXTERNAL_LINK_PROPS} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">
                    Відкрити в Google Maps<span className="sr-only"> (нова вкладка)</span>&nbsp;↗
                  </a>
                </div>
                <div className="flex flex-wrap gap-1.5 sm:max-w-sm sm:justify-end" role="group" aria-label="Результат дзвінка">
                  {DECISIONS.map((d) => (
                    <button key={d} type="button" aria-pressed={state?.decision === d}
                      onClick={() => update(id, { decision: state?.decision === d ? undefined : d })}
                      className={`min-h-9 rounded-full px-3 text-xs font-medium transition-colors ${state?.decision === d ? "bg-brand text-white" : "bg-ink/5 text-ink/75 hover:bg-ink/10"}`}>
                      {DECISION_LABEL[d]}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
