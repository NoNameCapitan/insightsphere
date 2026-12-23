"use client";
// A service's object, modelled and lit in 3D for Ветнір (scripts/props). The
// still picture is all a reader ever needs; where motion is welcome, a strip of
// 13 views loads once the object is on screen, and it turns with the pointer
// or, on a phone, with the scroll itself. Nothing turns on its own.
import { useEffect, useRef } from "react";
import { preferLightAtlas } from "@/components/atlasDevice";
import type { PropName } from "./kindLook";
import s from "./Prop.module.css";

const FRAMES = 13;

export function Prop({ name, className, eager = false, turns = true }: { name: PropName; className?: string; eager?: boolean; turns?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !turns || window.matchMedia("(prefers-reduced-motion: reduce)").matches || preferLightAtlas(navigator)) return;
    const strip = el.querySelector<HTMLElement>("[data-strip]")!;
    const zone = el.closest<HTMLElement>("[data-prop-zone]") ?? el;
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let asked = false, frame = 0, shown = 4;
    const show = (t: number) => {
      const next = Math.max(0, Math.min(FRAMES - 1, Math.round(t * (FRAMES - 1))));
      if (next === shown && el.dataset.turning) return;
      shown = next;
      strip.style.backgroundPositionX = `${(next / (FRAMES - 1)) * 100}%`;
      el.dataset.turning = "on";
    };
    const byScroll = () => {
      frame = 0;
      const box = zone.getBoundingClientRect();
      show(1 - (box.top + box.height / 2) / window.innerHeight);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(byScroll); };
    const onMove = (e: PointerEvent) => { const box = zone.getBoundingClientRect(); const x = (e.clientX - box.left) / box.width; show(x);
      // The lamp over this one room comes along with the pointer.
      zone.style.setProperty("--lx", `${Math.round(x * 100)}%`); zone.style.setProperty("--ly", `${Math.round(((e.clientY - box.top) / box.height) * 100)}%`); };
    const onLeave = () => { delete el.dataset.turning; zone.style.removeProperty("--lx"); zone.style.removeProperty("--ly"); };
    const ready = () => {
      if (mouse) { zone.addEventListener("pointermove", onMove); zone.addEventListener("pointerleave", onLeave); }
      else window.addEventListener("scroll", onScroll, { passive: true });
    };
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || asked) return;
      asked = true;
      seen.disconnect();
      const image = new Image();
      image.src = `/props/${name}-turn.webp`;
      image.decode().then(() => { if (el.isConnected) { strip.style.backgroundImage = `url(${image.src})`; ready(); } }, () => {});
    }, { threshold: .4 });
    // After the page has settled: the pictures never compete with the phone numbers.
    const timer = window.setTimeout(() => seen.observe(el), 1200);
    return () => {
      window.clearTimeout(timer); cancelAnimationFrame(frame); seen.disconnect();
      window.removeEventListener("scroll", onScroll);
      zone.removeEventListener("pointermove", onMove); zone.removeEventListener("pointerleave", onLeave);
    };
  }, [name, turns]);
  return <span ref={ref} className={`${s.prop} ${className ?? ""}`} data-prop={name} aria-hidden="true">
    {/* A small, already optimised file with its own alpha: next/image would add nothing but a request to resize it. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={`/props/${name}.webp`} width={320} height={320} alt="" decoding="async" loading={eager ? "eager" : "lazy"} />
    <span data-strip className={s.strip} />
  </span>;
}
