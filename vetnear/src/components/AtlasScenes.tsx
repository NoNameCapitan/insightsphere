// Inset plates (1.66): small printed map insets drawn in code, in place of the
// generated raster scenes. Each is a framed sheet with a graticule and one
// motif in the atlas pen (the brand compass, radius rings, glyphs). They are
// decorative: aria-hidden, and still under reduced motion.
import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand/Brand";
import { AtlasGlyph, type GlyphName } from "@/components/icons/AtlasGlyphs";
import s from "./AtlasScenes.module.css";

type SceneName = "night-call" | "lost-pet" | "offline" | "care-plate" | "lost-way";

const W = 400;
const H = 280;

function Sheet({ children, label }: { children: ReactNode; label: string }) {
  return (
    <svg className={s.sheet} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
      <rect className={s.rule} x="6" y="6" width={W - 12} height={H - 12} rx="3" />
      <g className={s.graticule}>
        {[70, 140, 210].map((y) => <line key={`y${y}`} x1="6" x2={W - 6} y1={y} y2={y} />)}
        {[100, 200, 300].map((x) => <line key={`x${x}`} y1="6" y2={H - 6} x1={x} x2={x} />)}
      </g>
      {children}
      <text className={s.label} x="22" y={H - 20}>{label}</text>
    </svg>
  );
}

/** A glyph placed on the sheet, centred at (x, y). */
function Glyph({ name, x, y, size = 40, className }: { name: GlyphName; x: number; y: number; size?: number; className?: string }) {
  return (
    <g transform={`translate(${x - size / 2} ${y - size / 2})`} className={className}>
      <svg width={size} height={size} viewBox="0 0 32 32" overflow="visible"><AtlasGlyph name={name} /></svg>
    </g>
  );
}

function Rings({ x, y, radii }: { x: number; y: number; radii: number[] }) {
  return (
    <g className={s.rings}>
      {radii.map((r, i) => <circle key={r} cx={x} cy={y} r={r} style={{ "--i": i } as React.CSSProperties} />)}
    </g>
  );
}

const DOTS: [number, number, boolean][] = [[248, 92, true], [154, 168, true], [276, 182, false], [128, 96, false], [300, 120, true], [210, 214, true], [96, 150, false]];

function Motif({ name }: { name: SceneName }) {
  switch (name) {
    case "night-call":
      return (
        <Sheet label="Нічний дзвінок · спершу телефон, потім дорога">
          <Rings x={200} y={140} radii={[34, 68, 102]} />
          {DOTS.map(([x, y, filled], i) => <circle key={i} className={filled ? s.dot : s.dotOpen} cx={x} cy={y} r="5" style={{ "--i": i } as React.CSSProperties} />)}
          <circle className={s.disc} cx="200" cy="140" r="27" />
          <Glyph name="phone" x={200} y={140} size={30} />
          <path className={s.moon} d="M346 34a15 15 0 1 0 16 21 12 12 0 0 1-16-21z" />
        </Sheet>
      );
    case "lost-pet":
      return (
        <Sheet label="Район пошуку · листівка на 1–2 км навколо">
          <Rings x={200} y={140} radii={[40, 80, 118]} />
          <path className={s.trail} d="M200 140c18-6 30-22 52-20s26 24 48 20 30-30 52-34" />
          <circle className={s.disc} cx="200" cy="140" r="27" />
          <Glyph name="pet" x={200} y={140} size={30} />
          <Glyph name="location" x={352} y={102} size={30} className={s.bob} />
        </Sheet>
      );
    case "offline":
      return (
        <Sheet label="Телефони на пристрої · працює без мережі">
          <rect className={s.card} x="122" y="46" width="156" height="176" rx="10" />
          {[84, 116, 148, 180].map((y, i) => (
            <g key={y} className={s.row} style={{ "--i": i } as React.CSSProperties}>
              <circle cx="150" cy={y} r="6" className={i === 0 ? s.dot : s.dotOpen} />
              <line x1="166" x2={i % 2 ? 236 : 256} y1={y - 4} y2={y - 4} />
              <line x1="166" x2="214" y1={y + 6} y2={y + 6} className={s.thin} />
            </g>
          ))}
          <Glyph name="phone" x={300} y={70} size={30} />
        </Sheet>
      );
    case "care-plate":
      return (
        <Sheet label="Догляд і вибір · щоденне, лікар, щеплення, притулок">
          <g className={s.compass} transform="translate(160 100)"><BrandMark size={80} /></g>
          <Glyph name="pet" x={200} y={50} size={34} />
          <Glyph name="visit" x={290} y={140} size={34} />
          <Glyph name="vaccine" x={200} y={226} size={34} />
          <Glyph name="shelter" x={110} y={140} size={34} />
        </Sheet>
      );
    case "lost-way":
      return (
        <Sheet label="Сторінки немає на мапі">
          <path className={s.trail} d="M200 140c-30 10-54 4-70 26s-40 44-74 40-38-26-48-20" />
          <g className={s.searching} transform="translate(150 90)"><BrandMark size={100} /></g>
          <text className={s.query} x="300" y="86">?</text>
        </Sheet>
      );
  }
}

/** A still inset plate with an optional caption (calm pages). */
export function AtlasPlate({ name, caption, className = "" }: { name: SceneName; caption?: string; className?: string; small?: boolean }) {
  return (
    <figure className={`${s.plate} ${className}`}>
      <div className={s.frame}><Motif name={name} /></div>
      {caption && <figcaption className={s.caption}>{caption}</figcaption>}
    </figure>
  );
}

/** «Догляд і вибір»: the compass of care, four ways to look after an animal. */
export function CarePlate() {
  return <div className={s.frame}><Motif name="care-plate" /></div>;
}

/** Night call: clinics surfacing around a phone, under a crescent moon. */
export function NightCallScene() {
  return <div className={s.frame}><Motif name="night-call" /></div>;
}

/** 404: the compass hunts for north; the route wanders off the sheet. */
export function LostWayScene() {
  return <div className={s.frame}><Motif name="lost-way" /></div>;
}
