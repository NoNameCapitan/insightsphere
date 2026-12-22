"use client";

import { useEffect, useRef } from "react";
import { AtlasGlyph } from "@/components/icons/AtlasGlyphs";
import s from "./ServiceIcon.module.css";

export type ServiceIconName = "clinic" | "pharmacy" | "store" | "grooming" | "boarding";

// How long each little scene lasts; a hover never cuts it short.
const CYCLE: Record<ServiceIconName, number> = { clinic: 1100, pharmacy: 1100, store: 900, grooming: 900, boarding: 1600 };

/**
 * A service glyph that acts out its trade when its link is hovered or
 * focused: the cross on the vet's bag beats twice, the capsule rolls, the
 * kibble hops in the bowl, the scissors snip, the kennel door lights up.
 * Only a mouse or a keyboard plays the scenes, and never with reduced motion.
 */
export function ServiceIcon({ icon, className }: { icon: ServiceIconName; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const link = el?.closest("a, button");
    if (!el || !link) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let timer = 0;
    const play = (event: Event) => {
      if (event instanceof PointerEvent && (event.pointerType === "touch" || !mouse)) return;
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

  return (
    <span ref={ref} className={`${s.icon} ${className ?? ""}`} data-icon={icon} data-icon-motion={icon} data-icon-managed aria-hidden="true">
      <AtlasGlyph name={icon} />
    </span>
  );
}
