"use client";

import { preferLightAtlas } from "@/components/atlasDevice";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { GUSTS, HeroPlate, type HeroImages, type HeroState } from "./living/heroPlate";
import s from "./HeroScene.module.css";

// The home engraving, alive, as one plate in depth (living/heroPlate.ts).
// The engraving itself is the first paint, the picture without JavaScript or
// WebGL, and all that is shown with reduced motion. The living plate replaces
// it only once its first frame is drawn, and that frame is the engraving
// itself; the life then fades in over a second and a half.

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
// Places on the plate (fractions of 1100 × 880).
const NOSE = { x: 192 / 1100, y: 283 / 880 };
const CAT = { x: 865 / 1100, y: 545 / 880, rx: 0.13, ry: 0.15 };

function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function loadPlates(small: boolean): Promise<HeroImages> {
  const v = (name: string) => `/atlas/hero/${name}${small ? "-sm" : ""}.webp`;
  const [bg, dial, animals, fur, scene] = await Promise.all([
    load(v("bg")), load(v("dial")), load(v("animals")), load(v("flow-fur")), load(v("flow-scene")),
  ]);
  return { bg, dial, animals, fur, scene };
}

/** A soft pulse 0 → 1 → 0 over [start, start + length]. */
function pulse(t: number, start: number, length: number) {
  const x = (t - start) / length;
  return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 2;
}

const smooth = (x: number) => x * x * (3 - 2 * x);

/** Eyelid closure over a blink of the given timing (close, hold, open), in seconds. */
function blinkCurve(t: number, close: number, hold: number, open: number) {
  if (t < 0) return 0;
  if (t < close) return smooth(t / close);
  if (t < close + hold) return 1;
  const x = (t - close - hold) / open;
  return x >= 1 ? 0 : 1 - smooth(x);
}

export function HeroScene({ paused = false }: { paused?: boolean } = {}) {
  const stage = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  const pausedRef = useRef(paused);
  const resumeRef = useRef<() => void>(() => {});
  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) resumeRef.current();
  }, [paused]);

  useEffect(() => {
    const el = stage.current, cv = canvas.current;
    if (!el || !cv) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches || preferLightAtlas(navigator) || !window.WebGLRenderingContext) return;
    const host = (el.closest("a") ?? el) as HTMLElement;
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let plate: HeroPlate | null = null;
    let disposed = false, frame = 0, visible = false, started = 0, last = 0;

    // Motion state, integrated per frame.
    const tilt = { x: 0, y: 0, vx: 0, vy: 0 };
    // fx, fy: the pointer in the visible frame (for the tilt); x, y: on the plate.
    const pointer = { inside: false, fx: 0.5, fy: 0.5, x: 0.5, y: 0.5, pt: 0, vx: 0, vy: 0, lastGust: 0, overCatSince: 0 };
    const gusts = new Float32Array(GUSTS * 4);
    const gustLife = new Float32Array(GUSTS);
    const gustBorn = new Float64Array(GUSTS).fill(-1e9);
    let gustNext = 0;
    let sniffAt = 3.2, blinkAt = 4.5, blinkSlow = false, slowCooldown = 0;
    const state: HeroState = { time: 0, live: 0, tilt: [0, 0], breath: 0, sniff: 0, blink: 0, dial: 0, gusts, gustLife };

    const step = (now: number) => {
      if (!plate || pausedRef.current || motion.matches) { frame = 0; return; }
      if (now / 1000 - last < (pointer.inside ? 0.015 : 0.039)) { frame = requestAnimationFrame(step); return; }
      const t = now / 1000;
      const dt = last ? Math.min(0.05, t - last) : 1 / 60;
      last = t;
      if (!started) started = t;
      const age = t - started;
      state.time = t;
      state.live = smooth(Math.min(1, age / 1.6));

      // Tilt: a spring towards the pointer; without one, a slow drift of its own.
      // Scrolling past lifts the animals off the city a little more.
      const rect = host.getBoundingClientRect();
      const scroll = Math.max(0, Math.min(1, -rect.top / Math.max(rect.height, 1)));
      const tx = pointer.inside ? (pointer.fx - 0.5) * 2 : Math.sin(t * 0.37) * 0.32;
      const ty = (pointer.inside ? (pointer.fy - 0.5) * 2 : Math.sin(t * 0.23 + 1) * 0.22) + scroll * 0.9;
      tilt.vx += (42 * (tx - tilt.x) - 12 * tilt.vx) * dt; tilt.x += tilt.vx * dt;
      tilt.vy += (42 * (ty - tilt.y) - 12 * tilt.vy) * dt; tilt.y += tilt.vy * dt;
      state.tilt[0] = tilt.x; state.tilt[1] = tilt.y;

      state.breath = 0.5 - 0.5 * Math.cos((TAU * t) / 5.6);
      state.dial = 1.8 * DEG * Math.sin((TAU * t) / 22) + tilt.x * 1.2 * DEG;

      // The dog sniffs now and then, and more often when the pointer is near its nose.
      const nearNose = pointer.inside && Math.hypot((pointer.x - NOSE.x) * 1.25, pointer.y - NOSE.y) < 0.16;
      if (age > sniffAt + 1.1) sniffAt = age + (nearNose ? 0.9 + Math.random() * 0.8 : 5.5 + Math.random() * 4);
      state.sniff = pulse(age, sniffAt, 0.34) + 0.8 * pulse(age, sniffAt + 0.42, 0.3);

      // The cat blinks; rest the pointer on it and it gives a slow blink (trust).
      const overCat = pointer.inside && ((pointer.x - CAT.x) / CAT.rx) ** 2 + ((pointer.y - CAT.y) / CAT.ry) ** 2 < 1;
      if (!overCat) pointer.overCatSince = 0; else if (!pointer.overCatSince) pointer.overCatSince = age;
      const blinkLength = blinkSlow ? 1.5 : 0.42;
      if (age > blinkAt + blinkLength) {
        blinkSlow = false;
        blinkAt = age + 3.5 + Math.random() * 4.5;
      }
      if (overCat && age - pointer.overCatSince > 1.1 && age > slowCooldown && (age < blinkAt || age > blinkAt + blinkLength)) {
        blinkSlow = true; blinkAt = age; slowCooldown = age + 6;
      }
      state.blink = blinkSlow ? blinkCurve(age - blinkAt, 0.5, 0.38, 0.62) : blinkCurve(age - blinkAt, 0.12, 0.06, 0.24);

      // Breezes left by the pointer fade over a second.
      for (let i = 0; i < GUSTS; i++) gustLife[i] = Math.exp(-(t - gustBorn[i]) / 0.9);

      plate.render(state);
      frame = requestAnimationFrame(step);
    };

    const run = () => { if (plate && !frame && visible && !document.hidden) { last = 0; frame = requestAnimationFrame(step); } };
    resumeRef.current = run;
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };

    const onMove = (event: PointerEvent) => {
      if (!finePointer && event.pointerType !== "touch") return;
      const r = el.getBoundingClientRect(), hr = host.getBoundingClientRect();
      const now = performance.now() / 1000;
      const x = (event.clientX - r.left) / r.width, y = (event.clientY - r.top) / r.height;
      if (pointer.pt) {
        const dt = Math.max(now - pointer.pt, 1 / 240);
        pointer.vx = pointer.vx * 0.6 + ((x - pointer.x) / dt) * 0.4;
        pointer.vy = pointer.vy * 0.6 + ((y - pointer.y) / dt) * 0.4;
      }
      pointer.x = x; pointer.y = y; pointer.pt = now; pointer.inside = true;
      pointer.fx = Math.min(1, Math.max(0, (event.clientX - hr.left) / hr.width));
      pointer.fy = Math.min(1, Math.max(0, (event.clientY - hr.top) / hr.height));
      // A moving pointer leaves a breeze in the fur, in the direction it moved.
      const speed = Math.hypot(pointer.vx, pointer.vy);
      if (speed > 0.08 && now - pointer.lastGust > 0.07) {
        pointer.lastGust = now;
        const k = Math.min(1.6, speed * 0.7) / speed;
        const i = gustNext; gustNext = (gustNext + 1) % GUSTS;
        gusts.set([x, y, pointer.vx * k, pointer.vy * k], i * 4);
        gustBorn[i] = now;
      }
    };
    const onLeave = () => { pointer.inside = false; pointer.pt = 0; pointer.vx = 0; pointer.vy = 0; };
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) run(); else stop(); });
    const onVisibility = () => (document.hidden ? stop() : run());
    const resize = new ResizeObserver(() => plate?.resize(el.clientWidth));
    const updateMotion = () => {
      if (motion.matches) { stop(); setLive(false); }
      else if (plate) { setLive(true); run(); }
    };
    const lost = (event: Event) => { event.preventDefault(); stop(); plate = null; setLive(false); };

    const start = () => {
      if (disposed) return;
      const small = window.matchMedia("(max-width: 699px)").matches;
      loadPlates(small).then((images) => {
        if (disposed) return;
        try { plate = new HeroPlate(cv, images); } catch { return; }
        plate.resize(el.clientWidth);
        plate.render(state); // live = 0: the engraving, exactly
        setLive(true);
        motion.addEventListener("change", updateMotion);
        seen.observe(el);
        resize.observe(el);
        host.addEventListener("pointermove", onMove);
        host.addEventListener("pointerleave", onLeave);
        host.addEventListener("pointercancel", onLeave);
        document.addEventListener("visibilitychange", onVisibility);
        cv.addEventListener("webglcontextlost", lost);
      }).catch(() => {});
    };
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (idle) idle(start, { timeout: 1200 }); else window.setTimeout(start, 200);

    return () => {
      disposed = true;
      motion.removeEventListener("change", updateMotion);
      resumeRef.current = () => {};
      stop();
      seen.disconnect(); resize.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      host.removeEventListener("pointercancel", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      cv.removeEventListener("webglcontextlost", lost);
      plate?.dispose();
      plate = null;
    };
  }, []);

  return (
    <span ref={stage} className={s.stage} data-live={live ? "true" : "false"}>
      <picture className={s.base}>
        <source media="(max-width: 699px)" srcSet="/atlas/kyiv-companions-sm.webp" />
        <Image src="/atlas/kyiv-companions.webp" width={1040} height={832} alt="" loading="eager" fetchPriority="high" unoptimized />
      </picture>
      <canvas ref={canvas} className={s.plate} aria-hidden="true" />
      <span className={s.glow} aria-hidden="true" />
      <span className={s.motes} aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</span>
    </span>
  );
}
