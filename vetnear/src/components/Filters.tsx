"use client";

import { useState } from "react";
import { DistrictMap3D } from "@/components/DistrictMap3D";

import {
  ALL_ANIMALS,
  ALL_CATEGORIES,
  ALL_DISTRICTS,
  ANIMAL_LABELS,
  CATEGORY_LABELS,
  DISTRICT_LABELS,
} from "@/lib/labels";
import type { FilterState, SortKey } from "@/lib/types";

// Only surface emergency filters when phone-confirmed emergency providers exist.
const filterCategoryLabel = (c: (typeof ALL_CATEGORIES)[number]) =>
  c === "emergency_vet" ? "Термінова ситуація" : CATEGORY_LABELS[c];

const ALL_SORTS: { key: SortKey; label: string }[] = [
  { key: "best", label: "Найкорисніші спершу" },
  { key: "distance", label: "За відстанню" },
  { key: "pet_match", label: "Підходить улюбленцю" },
  { key: "open_now", label: "Відкрито зараз" },
  { key: "emergency", label: "Термінова ситуація" },
  { key: "verified", label: "Перевірені" },
  { key: "recent", label: "Нещодавно оновлені" },
];

export function FiltersBar({
  filters,
  onChange,
  onReset,
  showEmergency = false,
  showDistricts = true,
  showCategory = true,
}: {
  filters: FilterState;
  onChange: (next: Partial<FilterState>) => void;
  onReset: () => void;
  showEmergency?: boolean;
  /** Kyiv districts only make sense in Kyiv (1.60). */
  showDistricts?: boolean;
  /** Off where category chips already sit in sight (1.62), so the choice is made in one place. */
  showCategory?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const sel =
    "min-h-11 min-w-0 w-full rounded-xl border border-brand-100 bg-surface px-2 py-2 text-base text-ink";
  return (
    <div id="nearby-advanced-filters" className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {showCategory && <select
          aria-label="Категорія"
          className={sel}
          value={filters.category}
          onChange={(e) => onChange({ category: e.target.value as FilterState["category"] })}
        >
          <option value="all">Усі категорії</option>
          {ALL_CATEGORIES.filter((c) => c !== "emergency_vet" || showEmergency || filters.category === c).map((c) => (
            <option key={c} value={c}>{filterCategoryLabel(c)}</option>
          ))}
        </select>}

        <select
          aria-label="Тварина"
          className={sel}
          value={filters.animal}
          onChange={(e) => onChange({ animal: e.target.value as FilterState["animal"] })}
        >
          <option value="all">Усі тварини</option>
          {ALL_ANIMALS.map((a) => (
            <option key={a} value={a}>{ANIMAL_LABELS[a]}</option>
          ))}
        </select>

        {showDistricts && <select
          aria-label="Район"
          className={sel}
          value={filters.district}
          onChange={(e) => onChange({ district: e.target.value as FilterState["district"] })}
        >
          <option value="all">Усі райони</option>
          {ALL_DISTRICTS.map((d) => (
            <option key={d} value={d}>{DISTRICT_LABELS[d]}</option>
          ))}
        </select>}

        <select
          aria-label="Сортування"
          className={sel}
          value={filters.sort}
          onChange={(e) => onChange({ sort: e.target.value as SortKey })}
        >
          {filters.sort === "rating" && <option value="rating" disabled>Немає перевірених оцінок</option>}
          {ALL_SORTS.filter((s) => s.key !== "emergency" || showEmergency || filters.sort === s.key).map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </select>
      </div>

      {showDistricts && <details onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="min-h-11 content-center cursor-pointer text-sm font-semibold text-ink/75">Район на карті</summary>
        {open && <DistrictMap3D value={filters.district} onChange={(district) => onChange({ district })} />}
      </details>}

      <div className="flex flex-wrap items-center gap-2">
        <Toggle on={filters.openNow} onClick={() => onChange({ openNow: !filters.openNow })}>
          Відкрито зараз
        </Toggle>
        {(showEmergency || filters.emergency) && (
          <Toggle on={filters.emergency} onClick={() => onChange({ emergency: !filters.emergency })}>
            Термінова ситуація
          </Toggle>
        )}
        <Toggle on={filters.verified} onClick={() => onChange({ verified: !filters.verified })}>
          Перевірені
        </Toggle>
        <button
          onClick={onReset}
          className="min-h-11 rounded-full px-3 py-1.5 text-sm text-ink/70 hover:text-ink"
        >
          Скинути
        </button>
      </div>
    </div>
  );
}

function Toggle({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 rounded-full border px-3 py-1.5 text-sm transition ${
        on
          ? "border-brand bg-brand text-white"
          : "border-brand-100 bg-surface text-ink/70 hover:border-brand"
      }`}
    >
      {children}
    </button>
  );
}
