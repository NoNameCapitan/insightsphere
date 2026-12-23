import type { ReactNode } from "react";
import type { PlaceCategory } from "@/lib/types";
import { AtlasGlyph } from "@/components/icons/AtlasGlyphs";
import { glyphOf } from "@/components/icons/ServiceIcons";
import { DISTRICT_LABELS } from "@/lib/labels";
import type { KyivDistrict } from "@/lib/types";
import { kindLook } from "./kindLook";
import { Prop } from "./Prop";
import s from "./kinds.module.css";

/** The head of a calm list: the service's own room, its name, what to ask, and where to look. */
export function KindScene({ category, children, note, title, line }: { category: PlaceCategory | "all"; children: ReactNode; note?: string; title?: string; line?: string }) {
  const look = kindLook(category);
  return <header className={`${s.set} ${s.scene}`} data-prop={look.prop} data-prop-zone="">
    <div className={s.sceneText}>
      <h1>{title ?? look.title}</h1>
      <p>{line ?? look.line}</p>
    </div>
    <Prop key={look.prop} name={look.prop} className={s.sceneProp} eager />
    <div className={s.sceneFoot}>
      {children}
      {note && <p className={s.sceneNote} role="status">{note}</p>}
    </div>
  </header>;
}

/** One kind to pick: its object on its own small set; the rare kinds keep their glyph. */
export function KindButton({ category, label, pressed, onClick }: { category: PlaceCategory | "all"; label: string; pressed: boolean; onClick: () => void }) {
  const look = kindLook(category);
  const own = category === "all" || look.prop !== "all";
  return <button type="button" className={s.kind} aria-pressed={pressed} onClick={onClick}>
    <span className={`${s.set} ${s.kindSet}`} data-prop={look.prop}>
      {own ? <Prop name={look.prop} className={s.kindProp} turns={false} /> : <AtlasGlyph name={glyphOf(category)} />}
    </span>
    <span>{label}</span>
  </button>;
}

export function DistrictPick({ options, value, onPick }: { options: { id: KyivDistrict; count: number }[]; value: KyivDistrict | "all"; onPick: (id: KyivDistrict | "all") => void }) {
  if (options.length < 2 && value === "all") return null;
  return <div className={s.districts} role="group" aria-label="Район Києва">
    <div className={s.districtRow}>
      {value !== "all" && <button type="button" aria-pressed="true" onClick={() => onPick("all")}>{DISTRICT_LABELS[value]} <span>прибрати</span></button>}
      {options.filter((o) => o.id !== value).map(({ id, count }) => <button key={id} type="button" aria-pressed="false" onClick={() => onPick(id)}>{DISTRICT_LABELS[id]} <span>{count}</span></button>)}
    </div>
  </div>;
}
