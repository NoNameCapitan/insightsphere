"use client";
/* eslint-disable @next/next/no-img-element -- moving parts are clipped copies of the same engraving. */

import { useEffect, useRef } from "react";
import s from "./ServiceIcon.module.css";

export type ServiceIconName = "clinic" | "pharmacy" | "store" | "grooming" | "boarding";

// How long each little scene lasts; a hover never cuts it short.
const CYCLE: Record<ServiceIconName, number> = { clinic: 1500, pharmacy: 1700, store: 1400, grooming: 1350, boarding: 2400 };

/**
 * A service engraving that acts out its trade when its link is hovered or
 * focused: the vet's bag swings and its cross glows like a heartbeat, a pill
 * rolls out from the bottle, kibble hops in the bowl, the scissors snip
 * twice, a lamp warms the kennel door and someone inside dozes off.
 * The moving parts are clipped copies of the one engraving, in register.
 */
export function ServiceIcon({ icon, className }: { icon: ServiceIconName; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const link = el?.closest("a, button");
    if (!el || !link) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const play = (event: Event) => {
      if (event instanceof PointerEvent && event.pointerType === "touch") return;
      if (el.hasAttribute("data-play")) return;
      el.setAttribute("data-play", "");
      timer = window.setTimeout(() => el.removeAttribute("data-play"), CYCLE[icon]);
    };
    link.addEventListener("pointerenter", play);
    link.addEventListener("focusin", play);
    return () => {
      window.clearTimeout(timer);
      link.removeEventListener("pointerenter", play);
      link.removeEventListener("focusin", play);
    };
  }, [icon]);

  const src = `/atlas/service-${icon}.webp`;
  return (
    <span ref={ref} className={`${s.icon} ${className ?? ""}`} data-icon={icon} data-icon-motion={icon} data-icon-managed aria-hidden="true">
      <img src={src} alt="" width={64} height={64} className={s.base} />
      {icon === "clinic" && <span className={s.cross} />}
      {icon === "pharmacy" && <><img src={src} alt="" className={s.capsule} /><span className={s.glint} /></>}
      {icon === "store" && <><img src={src} alt="" className={`${s.kibble} ${s.kibbleA}`} /><img src={src} alt="" className={`${s.kibble} ${s.kibbleB}`} /></>}
      {icon === "grooming" && <><img src={src} alt="" className={s.blade} /><span className={s.snips}><i /><i /><i /></span></>}
      {icon === "boarding" && <><span className={s.lamp} /><span className={s.zz}><i>z</i><i>z</i><i>z</i></span></>}
    </span>
  );
}
