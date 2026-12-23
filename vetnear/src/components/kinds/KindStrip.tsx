"use client";
import { useEffect, useRef, type ReactNode } from "react";
import s from "./kinds.module.css";

/** The row of kinds; the chosen one is always in full view, also when a link opened the page on it. */
export function KindStrip({ selected, children }: { selected: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = ref.current;
    const on = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (strip && on) strip.scrollTo({ left: on.offsetLeft - strip.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2 });
  }, [selected]);
  return <div ref={ref} className={s.kinds} role="group" aria-label="Категорія">{children}</div>;
}
