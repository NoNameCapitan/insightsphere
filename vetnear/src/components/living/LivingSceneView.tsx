"use client";

import { useEffect, useRef, useState } from "react";
import { ACTORS, LivingScene, type SceneState, type SceneTuning } from "./livingScene";
import s from "../AtlasScenes.module.css";

// The living engravings of /help, /care and the 404 page. Each scene keeps its
// picture as the first paint and the fallback (no WebGL, no scripts, reduced
// motion); the canvas takes over only once its first frame, the picture itself,
// is drawn. Motion runs only while the scene is on screen.

export type LivingSceneName = "night-call" | "lost-way" | "care-plate";

type Actor = { geom: [number, number, number, number]; move?: (t: number) => [number, number, number, number]; shift?: (t: number) => [number, number] };
interface Preset { tuning: SceneTuning; actors: Actor[] }

const TAU = Math.PI * 2;
/** A soft pulse 0 → 1 → 0 over [start, start + length], repeating every `period`. */
function pulse(t: number, period: number, start: number, length: number) {
  const x = (((t % period) + period) % period - start) / length;
  return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 2;
}
const breath = (t: number, period: number) => 0.5 - 0.5 * Math.cos((TAU * t) / period);

const PRESETS: Record<LivingSceneName, Preset> = {
  // A dog under a blanket by the telephone, the Lavra under a thin moon.
  "night-call": {
    tuning: { depthPx: 9, furPx: 1.8, wind: [1, 0.15] },
    actors: [
      // The dog breathes slowly under its blanket.
      { geom: [800, 760, 330, 360], move: (t) => { const b = breath(t, 4.8); return [1 + 0.004 * b, 1 + 0.012 * b, 0, 0]; } },
    ],
  },
  // A mongrel puppy sniffs a brass compass on Kyiv cobbles.
  "lost-way": {
    tuning: { depthPx: 8, furPx: 3.2, wind: [1, -0.3] },
    actors: [
      // The needle hunts for north: a slow search with a fine tremble on top.
      { geom: [577, 668, 118, 62], move: (t) => [1, 1, 0.1 * Math.sin(t * 0.9) + 0.035 * Math.sin(t * 7.1) * (0.5 + 0.5 * Math.sin(t * 0.37)), 0] },
      // Two quick sniffs every few seconds.
      { geom: [527, 565, 46, 40], move: (t) => [1, 1, 0, 0.11 * (pulse(t, 4.6, 0, 0.32) + 0.8 * pulse(t, 4.6, 0.42, 0.3))] },
      { geom: [380, 600, 240, 230], move: (t) => { const b = breath(t, 3.6); return [1 + 0.005 * b, 1 + 0.012 * b, 0, 0]; } },
    ],
  },
  // Four animals in their medallions, each alive in its own way.
  "care-plate": {
    tuning: { depthPx: 7, furPx: 1.6, wind: [1, -0.2] },
    actors: [
      // The rabbit's nose: a triple twitch, then stillness.
      { geom: [405, 215, 24, 20], move: (t) => [1, 1, 0, 0.13 * (pulse(t, 2.6, 0, 0.16) + pulse(t, 2.6, 0.2, 0.16) + pulse(t, 2.6, 0.4, 0.16))] },
      // The budgie fluffs up now and then.
      { geom: [775, 245, 80, 125], move: (t) => { const f = pulse(t, 6.5, 2, 1.3); return [1 + 0.035 * f, 1 + 0.03 * f, 0, 0]; } },
      // The guinea pig breathes.
      { geom: [790, 650, 125, 90], move: (t) => { const b = breath(t, 2.8); return [1 + 0.008 * b, 1 + 0.014 * b, 0, 0]; } },
      // The turtle's head creeps out a little, and back.
      { geom: [402, 575, 44, 32], shift: (t) => { const e = breath(t, 7.5); return [3 * e, -0.6 * e]; } },
    ],
  },
};

function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export function LivingSceneView({ name, eager = false }: { name: LivingSceneName; eager?: boolean }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = frameRef.current, cv = canvasRef.current;
    if (!el || !cv) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const preset = PRESETS[name];
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let scene: LivingScene | null = null;
    let frame = 0, visible = false, disposed = false, started = 0, last = 0;
    const tilt = { x: 0, y: 0, vx: 0, vy: 0 };
    const pointer = { inside: false, x: 0.5, y: 0.5, pt: 0, vx: 0, vy: 0, gustAt: -1e9 };
    const state: SceneState = {
      time: 0, live: 0, tilt: [0, 0],
      actorGeom: new Float32Array(ACTORS * 4), actorMove: new Float32Array(ACTORS * 4), actorShift: new Float32Array(ACTORS * 4),
      breeze: new Float32Array(4), breezeLife: 0,
    };
    preset.actors.forEach((a, i) => { state.actorGeom.set(a.geom, i * 4); state.actorMove.set([1, 1, 0, 0], i * 4); });

    const step = (now: number) => {
      if (!scene) return;
      const t = now / 1000;
      const dt = last ? Math.min(0.05, t - last) : 1 / 60;
      last = t;
      if (!started) started = t;
      const age = t - started;
      const ramp = Math.min(1, age / 1.4);
      state.time = t;
      state.live = ramp * ramp * (3 - 2 * ramp);
      const tx = pointer.inside ? (pointer.x - 0.5) * 2 : Math.sin(t * 0.33) * 0.35;
      const ty = pointer.inside ? (pointer.y - 0.5) * 2 : Math.sin(t * 0.21 + 1) * 0.25;
      tilt.vx += (42 * (tx - tilt.x) - 12 * tilt.vx) * dt; tilt.x += tilt.vx * dt;
      tilt.vy += (42 * (ty - tilt.y) - 12 * tilt.vy) * dt; tilt.y += tilt.vy * dt;
      state.tilt[0] = tilt.x; state.tilt[1] = tilt.y;
      preset.actors.forEach((a, i) => {
        if (a.move) state.actorMove.set(a.move(t), i * 4);
        if (a.shift) state.actorShift.set(a.shift(t), i * 4);
      });
      state.breezeLife = Math.exp(-(t - pointer.gustAt) / 0.9);
      scene.render(state);
      frame = requestAnimationFrame(step);
    };
    const run = () => { if (scene && !frame && visible && !document.hidden) { last = 0; frame = requestAnimationFrame(step); } };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };

    const onMove = (event: PointerEvent) => {
      if (!mouse || event.pointerType === "touch") return;
      const r = el.getBoundingClientRect();
      const now = performance.now() / 1000;
      const x = (event.clientX - r.left) / r.width, y = (event.clientY - r.top) / r.height;
      if (pointer.pt) {
        const dt = Math.max(now - pointer.pt, 1 / 240);
        pointer.vx = pointer.vx * 0.6 + ((x - pointer.x) / dt) * 0.4;
        pointer.vy = pointer.vy * 0.6 + ((y - pointer.y) / dt) * 0.4;
      }
      pointer.x = x; pointer.y = y; pointer.pt = now; pointer.inside = true;
      const speed = Math.hypot(pointer.vx, pointer.vy);
      if (speed > 0.08) {
        const k = Math.min(1.6, speed * 0.7) / speed;
        state.breeze.set([x, y, pointer.vx * k, pointer.vy * k]);
        pointer.gustAt = now;
      }
    };
    const onLeave = () => { pointer.inside = false; pointer.pt = 0; pointer.vx = 0; pointer.vy = 0; };
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) run(); else stop(); });
    const onVisibility = () => (document.hidden ? stop() : run());
    const resize = new ResizeObserver(() => scene?.resize(el.clientWidth));
    const lost = (event: Event) => { event.preventDefault(); stop(); scene = null; setLive(false); };

    const start = () => {
      if (disposed) return;
      const small = window.matchMedia("(max-width: 699px)").matches || el.clientWidth < 520;
      Promise.all([
        load(`/atlas/scenes/${name}${small ? "-sm" : ""}.webp`), load(`/atlas/scenes/${name}-flow.webp`), load(`/atlas/scenes/${name}-map.webp`),
      ]).then(([picture, flow, map]) => {
        if (disposed) return;
        try { scene = new LivingScene(cv, { picture, flow, map }, preset.tuning); } catch { return; }
        scene.resize(el.clientWidth);
        scene.render(state); // live = 0: the engraving itself
        setLive(true);
        seen.observe(el);
        resize.observe(el);
        el.addEventListener("pointermove", onMove);
        el.addEventListener("pointerleave", onLeave);
        document.addEventListener("visibilitychange", onVisibility);
        cv.addEventListener("webglcontextlost", lost);
      }).catch(() => {});
    };
    // Load only when the scene comes near the screen: a hidden scene (the
    // urgent help page on a phone) never downloads a byte of it.
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      near.disconnect();
      if (idle) idle(start, { timeout: 1500 }); else window.setTimeout(start, 250);
    }, { rootMargin: "300px 0px" });
    near.observe(el);

    return () => {
      disposed = true;
      stop();
      near.disconnect(); seen.disconnect(); resize.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      cv.removeEventListener("webglcontextlost", lost);
      scene?.dispose();
      scene = null;
    };
  }, [name]);

  return (
    <div ref={frameRef} className={`${s.frame} ${s.stage}`} data-live={live ? "true" : "false"} aria-hidden="true">
      <picture className={s.picture}>
        <source media="(max-width: 699px)" srcSet={`/atlas/scenes/${name}-sm.webp`} />
        <img src={`/atlas/scenes/${name}.webp`} width={1100} height={883} alt="" loading={eager ? "eager" : "lazy"} decoding="async" />
      </picture>
      <canvas ref={canvasRef} className={s.living} />
    </div>
  );
}
