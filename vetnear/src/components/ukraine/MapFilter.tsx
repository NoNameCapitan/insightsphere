"use client";
// What the map shows (1.68). On a phone it is one button with the current kind
// on it; the kinds grow out of that button and fold back into it. On a wide
// screen there is room, so the same kinds stand open as a row. One markup:
// the style sheet decides (a folded panel is `visibility: hidden`, so it is
// out of reach for the keyboard and for screen readers too).
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AtlasGlyph } from "@/components/icons/AtlasGlyphs";
import { glyphOf } from "@/components/icons/ServiceIcons";
import { MAP_TOGGLES, type MapToggle } from "@/lib/places/quickToggles";
import type { PlaceCategory } from "@/lib/types";
import { MAP_CATEGORIES } from "./placeLayer";
import s from "./MapFilter.module.css";

type Kind = PlaceCategory | "all";

export function MapFilter({ category, counts, total, only, onCategory, onToggle }: {
  category: Kind;
  counts: ReadonlyMap<PlaceCategory, number>;
  total: number;
  only: Record<MapToggle, boolean>;
  onCategory: (kind: Kind) => void;
  onToggle: (key: MapToggle) => void;
}) {
  const [open, setOpen] = useState(false);
  const shell = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!shell.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  const kinds: { id: Kind; label: string; count: number }[] = [
    { id: "all", label: "Усі", count: total },
    ...MAP_CATEGORIES.filter((c) => counts.get(c.id) || c.id === category).map((c) => ({ id: c.id, label: c.label, count: counts.get(c.id) ?? 0 })),
  ];
  const active = MAP_TOGGLES.filter(({ key }) => only[key]);
  const current = kinds.find((k) => k.id === category) ?? kinds[0];
  const pick = (id: Kind) => {
    onCategory(category === id ? "all" : id);
    if (open) { setOpen(false); trigger.current?.focus({ preventScroll: true }); }
  };

  return (
    <div ref={shell} className={s.shell} data-open={open || undefined}
      onKeyDown={(e) => { if (open && e.key === "Escape") { e.stopPropagation(); setOpen(false); trigger.current?.focus(); } }}>
      <button ref={trigger} type="button" className={s.trigger} aria-expanded={open} aria-controls="map-kinds" onClick={() => setOpen(!open)}>
        <span className={s.triggerIcon}><AtlasGlyph name={glyphOf(current.id)} /></span>
        <span className={s.triggerText}>
          <span className="sr-only">Показано: </span>{current.id === "all" ? "Усі заклади" : current.label}
          {active.length > 0 && <small> · {active.length === 1 ? active[0].label.toLowerCase() : `ще ${active.length} умови`}</small>}
        </span>
        <svg className={s.chevron} viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      <div id="map-kinds" className={s.panel}>
        <div className={s.kinds} role="group" aria-label="Що показати">
          {kinds.map((k, i) => (
            <button key={k.id} type="button" data-key="paper" className={s.kind} aria-pressed={category === k.id} style={{ "--i": i } as CSSProperties} onClick={() => pick(k.id)}>
              <span className={s.kindIcon}><AtlasGlyph name={glyphOf(k.id)} /></span>
              <span className={s.kindLabel}>{k.label}</span>
              <small>{k.count}</small>
            </button>
          ))}
        </div>
        <div className={s.toggles} role="group" aria-label="Показати лише">
          {MAP_TOGGLES.map(({ key, label }, i) => (
            <button key={key} type="button" data-key="paper" className={s.toggle} aria-pressed={only[key]} style={{ "--i": kinds.length + i } as CSSProperties} onClick={() => onToggle(key)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>{label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
