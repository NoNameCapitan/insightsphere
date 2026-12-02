"use client";
/* eslint-disable @next/next/no-img-element -- decorative layers, preloaded after the first paint; the LCP image is next/image below. */

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { LivingImg } from "./living/LivingImg";
import type { FlowParams } from "./living/livingPlate";
import s from "./HeroScene.module.css";

// The home engraving, alive: the wind runs through the dog's coat and the
// leaves on both banks, the Dnipro drifts and glints, the brass astrolabe swings
// on its axis, the dog sniffs the wind, the cat gives a slow blink (a cat's
// sign of trust), both breathe and turn towards the reader's pointer.
// Fur, water and leaves move inside the lines themselves (LivingImg + the
// flow masks from scripts/atlas-flow-masks.py), so nothing is redrawn.
// Built from three layers cut from the original (scripts/atlas-hero-layers.py).
// The original picture stays underneath: it is the first paint, the fallback
// without JavaScript, and all that is shown with reduced motion.

const LAYERS = ["bg", "dial", "animals"] as const;

// Wind from the west, into the dog's face: the coat streams back and a little up.
const BG_FLOW: FlowParams = { width: 1100, height: 880, water: { amp: 2.2, flow: 0.16 }, leaves: { amp: 2.3 } };
const ANIMALS_FLOW: FlowParams = { width: 1100, height: 880, fur: { amp: 4.8, dir: [1, -0.35] }, leaves: { amp: 2.3 } };

function layerSrc(name: (typeof LAYERS)[number], small: boolean) {
  return `/atlas/hero/${name}${small ? "-sm" : ""}.webp`;
}

export function HeroScene() {
  const stage = useRef<HTMLDivElement>(null);
  const [small, setSmall] = useState(false);
  const [ready, setReady] = useState(false);

  // Load the layers only when motion is welcome, after the first paint.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const isSmall = window.matchMedia("(max-width: 699px)").matches;
    let cancelled = false;
    const load = () => Promise.all(LAYERS.map((name) => new Promise<void>((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => resolve();
      img.onerror = reject;
      img.src = layerSrc(name, isSmall);
    })));
    const start = () => load().then(() => { if (!cancelled) { setSmall(isSmall); setReady(true); } }).catch(() => {});
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (idle) idle(start); else window.setTimeout(start, 200);
    return () => { cancelled = true; };
  }, []);

  // Pointer parallax (fine pointers) and pausing while off screen.
  useEffect(() => {
    const el = stage.current;
    if (!ready || !el) return;
    const host = el.closest("a") ?? el;
    let frame = 0;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = host.getBoundingClientRect();
      const mx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const my = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty("--mx", mx.toFixed(3));
        el.style.setProperty("--my", my.toFixed(3));
      });
    };
    const onLeave = () => { el.style.setProperty("--mx", "0"); el.style.setProperty("--my", "0"); };
    host.addEventListener("pointermove", onMove as EventListener);
    host.addEventListener("pointerleave", onLeave);
    const observer = new IntersectionObserver(([entry]) => { el.dataset.active = entry.isIntersecting ? "true" : "false"; });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      host.removeEventListener("pointermove", onMove as EventListener);
      host.removeEventListener("pointerleave", onLeave);
      observer.disconnect();
    };
  }, [ready]);

  return (
    <div ref={stage} className={s.stage} data-ready={ready ? "true" : "false"} data-active="true">
      <picture className={s.base}>
        <source media="(max-width: 699px)" srcSet="/atlas/kyiv-companions-sm.webp" />
        <Image src="/atlas/kyiv-companions.webp" width={1040} height={832} alt="" loading="eager" fetchPriority="high" unoptimized />
      </picture>
      {ready && (
        <div className={s.scene} aria-hidden="true">
          <div className={`${s.layer} ${s.bgLayer}`}>
            <div className={s.drift}>
              <LivingImg src={layerSrc("bg", small)} flow="/atlas/hero/flow-bg.webp" params={BG_FLOW} />
              <div className={s.river}><span /><span /><span /><span /></div>
            </div>
          </div>
          <div className={s.glow} />
          <div className={`${s.layer} ${s.dialLayer}`}><img src={layerSrc("dial", small)} alt="" /></div>
          <div className={s.motes}>{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</div>
          <div className={`${s.layer} ${s.animalsLayer}`}>
            <div className={s.depth}>
              <div className={s.breath}>
                <LivingImg src={layerSrc("animals", small)} flow="/atlas/hero/flow-animals.webp" params={ANIMALS_FLOW} />
                <div className={s.nose} style={{ backgroundImage: `url(${layerSrc("animals", small)})` }} />
                <svg className={s.lids} viewBox="0 0 1100 880" preserveAspectRatio="none">
                  <defs>
                    <clipPath id="hero-eye-left"><ellipse cx="799" cy="510" rx="31" ry="18" /></clipPath>
                    <clipPath id="hero-eye-right"><ellipse cx="931" cy="482" rx="27" ry="20" transform="rotate(-12 931 482)" /></clipPath>
                    <linearGradient id="hero-lid-fur" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#d9bd7f" />
                      <stop offset="0.55" stopColor="#efd9a3" />
                      <stop offset="1" stopColor="#f5e4b3" />
                    </linearGradient>
                    <pattern id="hero-lid-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
                      <path d="M0 2.5h5" stroke="#3c5a3c" strokeWidth="0.8" strokeOpacity="0.45" />
                    </pattern>
                  </defs>
                  <g clipPath="url(#hero-eye-left)">
                    <g className={s.lid}>
                      <rect x="766" y="490" width="66" height="40" fill="url(#hero-lid-fur)" />
                      <rect x="766" y="490" width="66" height="26" fill="url(#hero-lid-hatch)" />
                      <path d="M768 523 Q799 533 830 521" />
                    </g>
                  </g>
                  <g clipPath="url(#hero-eye-right)">
                    <g className={s.lid}>
                      <rect x="902" y="460" width="58" height="46" fill="url(#hero-lid-fur)" />
                      <rect x="902" y="460" width="58" height="28" fill="url(#hero-lid-hatch)" />
                      <path d="M904 496 Q931 507 958 491" />
                    </g>
                  </g>
                </svg>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
