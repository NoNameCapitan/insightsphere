"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { THEME_CHANGED_EVENT, type AppliedTheme } from "@/lib/theme/theme";
import { GUSTS, HeroPlate, type HeroImages, type HeroState } from "./living/heroPlate";
import s from "./HeroScene.module.css";

// The home engraving, alive, as one plate in depth (living/heroPlate.ts).
// The engraving itself is the first paint, the picture without JavaScript or
// WebGL, and all that is shown with reduced motion. The living plate replaces
// it only once its first frame is drawn, and that frame is the engraving
// itself; the life then fades in over a second and a half.
//
// One block, two inkings (1.63): ochre by day, pine at night, where the cat's
// eyes keep the ochre. Changing the theme changes the ink, not the picture.

const TAU = Math.PI * 2;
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

const isSmall = () => window.matchMedia("(max-width: 759px)").matches;
const plateUrl = (name: string) => `/atlas/hero/${name}${isSmall() ? "-sm" : ""}.webp`;
const currentTheme = (): AppliedTheme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

/** The two plates that carry ink. How the fur and the water move is the same day and night. */
async function loadInks(theme: AppliedTheme): Promise<Pick<HeroImages, "bg" | "animals">> {
  const ink = theme === "dark" ? "night" : "day";
  const [bg, animals] = await Promise.all([load(plateUrl(`bg-${ink}`)), load(plateUrl(`animals-${ink}`))]);
  return { bg, animals };
}

async function loadPlates(theme: AppliedTheme): Promise<HeroImages> {
  const [inks, fur, scene] = await Promise.all([loadInks(theme), load(plateUrl("flow-fur")), load(plateUrl("flow-scene"))]);
  return { ...inks, fur, scene };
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

export function HeroScene() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = stage.current, cv = canvas.current;
    if (!el || !cv) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // The whole cover is the sky of the picture: the animals notice a pointer anywhere on it.
    const host = (el.closest("[data-hero]") ?? el) as HTMLElement;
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
    const state: HeroState = { time: 0, live: 0, tilt: [0, 0], breath: 0, sniff: 0, blink: 0, gusts, gustLife };

    const step = (now: number) => {
      if (!plate) return;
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
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };

    const onMove = (event: PointerEvent) => {
      if (!finePointer || event.pointerType === "touch") return;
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
    const fit = () => {
      if (!plate || !el.clientWidth) return;
      plate.resize(el.clientWidth, el.parentElement?.getBoundingClientRect().height);
      plate.render(state);
    };
    const resize = new ResizeObserver(fit);
    const lost = (event: Event) => { event.preventDefault(); stop(); plate = null; setLive(false); };

    // A change of theme re-inks the plate; until the new ink is here the still print shows.
    let inked = currentTheme();
    const onTheme = () => {
      const theme = currentTheme();
      if (!plate || theme === inked) return;
      inked = theme;
      setLive(false);
      loadInks(theme).then((inks) => {
        if (disposed || !plate || inked !== theme) return;
        plate.ink(inks, theme === "dark");
        plate.render(state);
        setLive(true);
      }).catch(() => {});
    };

    const start = () => {
      if (disposed) return;
      inked = currentTheme();
      loadPlates(inked).then((images) => {
        if (disposed) return;
        try { plate = new HeroPlate(cv, images, inked === "dark"); } catch { return; }
        fit(); // live = 0: the engraving, exactly
        setLive(true);
        seen.observe(el);
        resize.observe(el);
        if (el.parentElement) resize.observe(el.parentElement);
        host.addEventListener("pointermove", onMove);
        host.addEventListener("pointerleave", onLeave);
        document.addEventListener("visibilitychange", onVisibility);
        cv.addEventListener("webglcontextlost", lost);
        window.addEventListener(THEME_CHANGED_EVENT, onTheme);
        onTheme();
      }).catch(() => {});
    };
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (idle) idle(start, { timeout: 1200 }); else window.setTimeout(start, 200);

    return () => {
      disposed = true;
      stop();
      seen.disconnect(); resize.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      cv.removeEventListener("webglcontextlost", lost);
      window.removeEventListener(THEME_CHANGED_EVENT, onTheme);
      plate?.dispose();
      plate = null;
    };
  }, []);

  return (
    <div ref={stage} className={s.stage} data-live={live ? "true" : "false"} aria-hidden="true">
      {/* Both inkings wait to be laid out: the hidden one is never downloaded,
          and neither competes with the text and the urgent button. */}
      {(["day", "night"] as const).map((ink) => {
        const name = ink === "day" ? "print" : "print-night";
        return (
          <picture key={ink} className={s[ink]}>
            <source media="(max-width: 759px)" srcSet={`/atlas/hero/${name}-sm.webp`} />
            <Image src={`/atlas/hero/${name}.webp`} width={1100} height={880} alt="" loading="lazy" unoptimized />
          </picture>
        );
      })}
      <canvas ref={canvas} className={s.plate} />
    </div>
  );
}
