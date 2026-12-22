"use client";

import { useRef, useState, type PointerEvent } from "react";
import { KYIV, KYIV_ID } from "@/lib/cities";
import { useSelectedCity } from "@/lib/cities/selection";
import { HeroScene } from "./HeroScene";
import { AtlasCompass } from "./AtlasCompass";
import { DistrictSpread } from "./DistrictSpread";
import s from "./AtlasBook.module.css";

/** The whole board is one link. A touch scroll belongs to the page.
 *  Before hydration the link still reaches the printed city picker. */
export function AtlasBook() {
  const [saved] = useSelectedCity();
  const city = saved ?? KYIV;
  const [open, setOpen] = useState(false);
  const gesture = useRef<{ x: number; y: number; id: number; drag: boolean } | null>(null);
  const suppressClick = useRef(false);
  const isKyiv = city.id === KYIV_ID;
  const title = isKyiv ? "Райони Києва" : `Мапа · ${city.name}`;

  function move(event: PointerEvent<HTMLAnchorElement>) {
    const el = event.currentTarget;
    const start = gesture.current;
    const r = el.getBoundingClientRect();
    if (start && start.id === event.pointerId && Math.abs(start.x-event.clientX) > 9) {
      start.drag = true;
      if (!el.hasPointerCapture(event.pointerId)) el.setPointerCapture(event.pointerId);
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const x = Math.min(1, Math.max(-1, (event.clientX-r.left)/r.width*2-1));
    const y = Math.min(1, Math.max(-1, (event.clientY-r.top)/r.height*2-1));
    el.style.setProperty("--turn", `${-x*10}deg`);
    el.style.setProperty("--lean", `${y*8}deg`);
    el.style.setProperty("--bearing", `${28+x*52-y*16}deg`);
    el.style.setProperty("--shine", `${50+x*47}%`);
    if (isKyiv && start?.drag) el.style.setProperty("--lift", `${Math.max(-48, Math.min(0, (event.clientX-start.x)/r.width*94))}deg`);
  }
  function rest(el: HTMLAnchorElement) {
    for (const prop of ["--turn","--lean","--bearing","--shine","--lift"]) el.style.removeProperty(prop);
    gesture.current = null;
  }
  return (
    <div className={s.stand}>
      <a className={s.book} href={isKyiv ? "#city" : `/map?city=${city.id}`} aria-label={isKyiv ? "Відкрити атлас районів Києва" : title}
        aria-haspopup={isKyiv ? "dialog" : undefined} draggable={false}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          suppressClick.current = false;
          gesture.current = { x:e.clientX, y:e.clientY, id:e.pointerId, drag:false };
          move(e);
        }}
        onPointerMove={move}
        onPointerLeave={(e) => { if (!gesture.current?.drag) rest(e.currentTarget); }}
        onPointerCancel={(e) => rest(e.currentTarget)}
        onPointerUp={(e) => {
          const start = gesture.current;
          if (!start || start.id !== e.pointerId) return;
          const dx = start.x - e.clientX;
          suppressClick.current = start.drag;
          if (isKyiv && start.drag && dx > Math.max(42, e.currentTarget.clientWidth * .16) && dx > Math.abs(start.y-e.clientY)) setOpen(true);
          rest(e.currentTarget);
        }}
        onClick={(e) => {
          if (suppressClick.current && e.detail) { e.preventDefault(); suppressClick.current = false; return; }
          if (isKyiv && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); setOpen(true); }
        }}>
        <span className={s.volume} aria-hidden="true">
          <span className={s.back} />
          <span className={s.block} />
          <span className={s.edge} />
          <span className={s.foot} />
          <span className={s.board}>
            <span className={s.print}><HeroScene paused={open} /></span>
            <span className={s.spine} />
            <span className={s.brass} />
            <span className={s.plate}>
              <AtlasCompass className={s.dial} />
              <span>{title}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12h17m-6-6 6 6-6 6" /></svg>
            </span>
          </span>
        </span>
      </a>
      {open && <DistrictSpread onDismiss={() => setOpen(false)} />}
    </div>
  );
}
