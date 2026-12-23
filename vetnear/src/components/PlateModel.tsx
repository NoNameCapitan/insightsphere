"use client";
// The home plate of Kyiv stands up (1.68). The page ships the printed map as
// server-rendered SVG; this component reads the outlines and the places back
// from that SVG and raises them into a stacked-sheet model on a canvas, so it
// costs no second copy of the data and no 3D library.
//
// It follows the pointer, a sideways drag and the scroll, lights itself by the
// hour, and draws only while something moves. Reduced motion, data saver and
// weak phones keep the print; so does a page without JavaScript.
import { useEffect, useRef } from "react";
import { DISTRICT_HEIGHT, fitModel, isDistrictId, MODEL_TILT, planeMatrix, projectModel, shadowAt, SHEET, type ModelView } from "@/lib/geo/plateModel";
import { DISTRICT_SHAPES } from "@/lib/geo/kyivDistrictShapes";
import { projectKyiv } from "@/lib/geo/kyivPlate";
import { readReaderPoint } from "@/lib/geo/readerPoint";
import { preferLightAtlas } from "./atlasDevice";
import s from "./KyivPlate.module.css";

type Rgb = [number, number, number];
/** 1.69: one post per district, with how many of our places stand there. Sixty-odd pins were a crowd. */
interface Post { x: number; y: number; z: number; count: number; delay: number }

const mix = (a: Rgb, b: Rgb, t: number, alpha = 1) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(" ")} / ${alpha})`;
const easeOut = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const RISE_MS = 1300;
const BASE_YAW = -0.3;

export function PlateModel() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = canvas?.parentElement;
    const svg = stage?.querySelector("svg");
    const link = canvas?.closest("a");
    const ctx = canvas?.getContext("2d");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!canvas || !stage || !svg || !link || !ctx || reduced.matches || preferLightAtlas(navigator)) return;

    // ── What the print already holds.
    const districts = [...svg.querySelectorAll<SVGPathElement>("path[data-district]")].flatMap((el) => {
      const id = el.dataset.district ?? "";
      return isDistrictId(id) ? [{ path: new Path2D(el.getAttribute("d") ?? ""), height: DISTRICT_HEIGHT[id], cx: DISTRICT_SHAPES[id].cx, cy: DISTRICT_SHAPES[id].cy }] : [];
    });
    if (!districts.length) return;
    const river = new Path2D(svg.querySelector("path[data-river]")?.getAttribute("d") ?? "");
    const low = Math.min(...districts.map((d) => d.height));
    const top = Math.max(...districts.map((d) => d.height));
    const lowland = new Path2D();
    for (const d of districts) if (d.height <= low) lowland.addPath(d.path);
    const heightAt = (x: number, y: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      return districts.find((d) => ctx.isPointInPath(d.path, x, y, "evenodd"))?.height ?? 0;
    };
    const posts: Post[] = districts.map((d, i) => ({ x: d.cx, y: d.cy, z: d.height, count: 0, delay: i * 70 }));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const el of svg.querySelectorAll<SVGCircleElement>("circle[data-place]")) {
      const i = districts.findIndex((d) => ctx.isPointInPath(d.path, Number(el.getAttribute("cx")), Number(el.getAttribute("cy")), "evenodd"));
      if (i >= 0) posts[i].count += 1;
    }
    const saved = readReaderPoint();
    const at = saved && projectKyiv(saved.latitude, saved.longitude);
    const readerZ = at ? heightAt(at.x, at.y) : 0;
    const reader = at && readerZ > 0 ? { ...at, z: readerZ } : null;

    // Every third outline point, at the foot and at the head of the pins above it: what has to fit.
    const extent = [...svg.querySelectorAll<SVGPathElement>("path[data-district]")].flatMap((el) => {
      const n = (el.getAttribute("d") ?? "").match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
      const up = DISTRICT_HEIGHT[el.dataset.district as keyof typeof DISTRICT_HEIGHT] ?? 0;
      const out: [number, number, number][] = [];
      for (let i = 0; i + 1 < n.length; i += 6) out.push([n[i], n[i + 1], 0], [n[i], n[i + 1], up + 10]);
      return out;
    });

    // ── Colours follow the theme.
    let ink: Rgb = [20, 47, 40], paper: Rgb = [255, 252, 244], water: Rgb = [111, 154, 145], ochre: Rgb = [168, 116, 28];
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const rgb = (value: string, fallback: Rgb): Rgb => {
      if (!probe || !value.trim()) return fallback;
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = value.trim();
      probe.fillRect(0, 0, 1, 1);
      const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
      return [r, g, b];
    };
    const readColours = () => {
      const css = getComputedStyle(stage);
      ink = rgb(css.color, ink);
      paper = rgb(css.getPropertyValue("--folio-sheet"), paper);
      water = rgb(css.getPropertyValue("--plate-water"), water);
      ochre = rgb(css.getPropertyValue("--brand-north"), ochre);
    };
    readColours();

    // ── The view.
    let width = 0, height = 0, dpr = 1;
    let risen = 0; // time the model started to rise, 0 while it is still a print
    let yaw = BASE_YAW, wantYaw = BASE_YAW, tiltBy = 0, wantTiltBy = 0, turned = 0, spin = 0;
    let frame = 0, last = 0, visible = false, flow = 0;
    const north = svg.querySelector<SVGGElement>("[data-north]");

    const resize = () => {
      const box = canvas.getBoundingClientRect();
      width = box.width; height = box.height;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      wake();
    };

    const draw = (now: number) => {
      const t = risen ? (now - risen) / RISE_MS : 0;
      const up = easeOut(t);
      const turn = yaw * up;
      const flat: ModelView = { yaw: turn, tilt: Math.max(0, MODEL_TILT + tiltBy) * up, width, height, scale: stage.clientWidth / 412 };
      const fit = fitModel(flat, extent, stage.clientWidth * .97, height * .95);
      const view: ModelView = { ...flat, scale: flat.scale + (fit.scale - flat.scale) * up, dx: (fit.dx ?? 0) * up, dy: (fit.dy ?? 0) * up };
      const plane = (z: number) => { const m = planeMatrix(view, z); ctx.setTransform(dpr * m[0], dpr * m[1], dpr * m[2], dpr * m[3], dpr * m[4], dpr * m[5]); };
      const shade = shadowAt(new Date().getHours());
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineJoin = "round"; ctx.lineCap = "round";

      // The model's shadow on the sheet, falling with the hour.
      for (const [reach, alpha] of [[1.1, .05], [.75, .06], [.4, .08]] as const) {
        plane(0);
        ctx.translate(shade.x * 20 * reach * up, shade.y * 20 * reach * up);
        ctx.fillStyle = mix(ink, [0, 0, 0], .5, alpha * up);
        for (const d of districts) ctx.fill(d.path, "evenodd");
      }

      // Sheets, lowest first.
      for (let z = 0; z <= top; z += SHEET) {
        plane(z * up);
        for (const d of districts) {
          if (z > d.height) continue;
          const isTop = z + SHEET > d.height;
          if (isTop) {
            ctx.fillStyle = mix(paper, ochre, .07 + .3 * (d.height / top) ** 1.4);
            ctx.fill(d.path, "evenodd");
            ctx.strokeStyle = mix(paper, ink, .74);
            ctx.lineWidth = 1.1;
          } else {
            ctx.fillStyle = mix(paper, ink, z % (SHEET * 2) ? .46 : .36);
            ctx.fill(d.path, "evenodd");
            ctx.strokeStyle = mix(paper, ink, .62, .7);
            ctx.lineWidth = .6;
          }
          ctx.stroke(d.path);
        }
        if (z === low) {
          // The right bank's shade on the low bank, then the river along the foot of the hills.
          ctx.save();
          ctx.clip(lowland, "evenodd");
          ctx.translate(shade.x * 9 * up, shade.y * 9 * up);
          ctx.fillStyle = mix(ink, [0, 0, 0], .3, (shade.night ? .12 : .17) * up);
          for (const d of districts) if (d.height > low) ctx.fill(d.path, "evenodd");
          ctx.restore();
          ctx.strokeStyle = mix(water, paper, .12); ctx.lineWidth = 9; ctx.stroke(river);
          ctx.setLineDash([3, 15]); ctx.lineDashOffset = -flow;
          ctx.strokeStyle = mix(paper, water, .1, .85); ctx.lineWidth = 1.4; ctx.stroke(river);
          ctx.setLineDash([]);
        }
      }

      // A post on each district says how many of our places are there, the far ones first.
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const unit = view.scale;
      const standing = posts.filter((p) => p.count > 0).map((p) => ({ p, foot: projectModel(view, p.x, p.y, p.z * up) })).sort((a, b) => a.foot.y - b.foot.y);
      const size = Math.max(12, 11 * unit);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      // From the front row back, a post that would hide behind a nearer one stands taller.
      const lift = new Map<Post, number>();
      const set: { x: number; y: number }[] = [];
      for (const { p, foot } of [...standing].reverse()) {
        const own = foot.y - 16 * unit - size * .5;
        let y = own;
        for (const near of set) {
          const dx = Math.abs(near.x - foot.x), gap = size * 2.2;
          if (dx < gap && Math.abs(near.y - y) < Math.sqrt(gap * gap - dx * dx)) y = near.y - Math.sqrt(gap * gap - dx * dx);
        }
        set.push({ x: foot.x, y });
        lift.set(p, own - y);
      }
      for (const { p, foot } of standing) {
        const grow = easeOut((now - risen - 480 - p.delay) / 480);
        if (grow <= 0) continue;
        const head = foot.y - (16 * unit + size * .5 + (lift.get(p) ?? 0)) * grow, round = size * .98;
        ctx.globalAlpha = Math.min(1, grow * 1.6);
        ctx.strokeStyle = mix(ink, paper, .1); ctx.lineWidth = 1.6 * unit;
        ctx.beginPath(); ctx.moveTo(foot.x, foot.y); ctx.lineTo(foot.x, head); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(foot.x, foot.y, 3 * unit, 1.6 * unit, 0, 0, 7); ctx.fillStyle = mix(ink, paper, .1, .5); ctx.fill();
        ctx.beginPath(); ctx.arc(foot.x, head, round, 0, 7);
        ctx.fillStyle = mix(ink, paper, 0); ctx.fill();
        ctx.lineWidth = 1.4 * unit; ctx.strokeStyle = mix(ochre, paper, .15); ctx.stroke();
        ctx.fillStyle = mix(paper, ink, 0);
        ctx.font = `750 ${size}px "Manrope Variable", "Manrope Fallback", sans-serif`;
        ctx.fillText(String(p.count), foot.x, head + size * .06);
      }
      ctx.globalAlpha = 1;
      if (reader) {
        const grow = easeOut((now - risen - 900) / 420);
        const foot = projectModel(view, reader.x, reader.y, reader.z * up);
        const head = foot.y - 25 * unit * grow;
        ctx.globalAlpha = Math.max(0, grow);
        ctx.strokeStyle = mix(ochre, ink, .25); ctx.lineWidth = 1.8 * unit;
        ctx.beginPath(); ctx.moveTo(foot.x, foot.y); ctx.lineTo(foot.x, head); ctx.stroke();
        const font = Math.max(11, 9 * unit);
        ctx.font = `750 ${font}px "Manrope Variable", "Manrope Fallback", sans-serif`;
        const w = ctx.measureText("Ви").width + font;
        ctx.fillStyle = mix(ink, paper, 0);
        ctx.beginPath(); ctx.roundRect(foot.x - w / 2, head - font * 1.5, w, font * 1.6, 4); ctx.fill();
        ctx.fillStyle = mix(paper, ink, 0); ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("Ви", foot.x, head - font * .68);
        ctx.globalAlpha = 1;
      }
      // The brand's rose is the plate's north arrow: it turns with the model.
      north?.style.setProperty("rotate", `${turn.toFixed(4)}rad`);
      return t;
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(48, last ? now - last : 16);
      last = now;
      if (spin) { wantYaw += spin * dt; spin *= Math.exp(-dt / 260); if (Math.abs(spin) < 2e-5) spin = 0; }
      const k = 1 - Math.exp(-dt / 130);
      yaw += (wantYaw + turned - yaw) * k;
      tiltBy += (wantTiltBy - tiltBy) * k;
      flow += dt * .012;
      const t = draw(now);
      const moving = Math.abs(wantYaw + turned - yaw) > 6e-4 || Math.abs(wantTiltBy - tiltBy) > 6e-4 || spin !== 0;
      if (visible && (moving || t < 1.9)) wake(); else last = 0;
    };
    function wake() { if (!frame && visible && risen) frame = requestAnimationFrame(tick); }

    // ── It rises once it is well in view and the print has drawn itself.
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (entry.intersectionRatio > .3 && !risen) {
        const since = performance.now();
        const wait = Math.max(0, 1500 - since);
        window.setTimeout(() => {
          if (risen || !canvas.isConnected) return;
          risen = performance.now();
          resize();
          stage.dataset.model = "on";
          wake();
        }, wait);
      }
      wake();
    }, { threshold: [0, .3, .5] });
    seen.observe(stage);
    const sized = new ResizeObserver(() => { if (risen) resize(); });
    sized.observe(stage);
    const themed = new MutationObserver(() => { readColours(); wake(); });
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });

    // ── Hand and eye.
    let drag: { id: number; x: number; y: number; from: number; t: number; live: boolean } | null = null;
    let dragged = false;
    const down = (e: PointerEvent) => {
      if (e.button || !risen) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: wantYaw, t: e.timeStamp, live: false };
      dragged = false; spin = 0;
    };
    const move = (e: PointerEvent) => {
      if (drag?.id === e.pointerId) {
        const dx = e.clientX - drag.x;
        if (!drag.live && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) { drag.live = dragged = true; stage.setPointerCapture(e.pointerId); }
        if (drag.live) {
          const next = drag.from + (dx / Math.max(1, width)) * 2.6;
          const dt = Math.max(1, e.timeStamp - drag.t);
          spin = Math.max(-.006, Math.min(.006, (next - wantYaw) / dt)) * .6;
          drag.t = e.timeStamp; wantYaw = next;
        }
      } else if (e.pointerType === "mouse") {
        const box = stage.getBoundingClientRect();
        turned = ((e.clientX - box.left) / box.width - .5) * .5;
        wantTiltBy = ((e.clientY - box.top) / box.height - .5) * -.2;
      }
      wake();
    };
    const up = (e: PointerEvent) => {
      if (drag?.id !== e.pointerId) return;
      if (e.timeStamp - drag.t > 80 || e.type === "pointercancel") spin = 0;
      drag = null; wake();
    };
    const leave = () => { if (!drag) { turned = 0; wantTiltBy = 0; wake(); } };
    // A turn of the model is not a tap on the link.
    const click = (e: MouseEvent) => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } };
    const noGhost = (e: DragEvent) => e.preventDefault();
    // Without a mouse the scroll itself walks the reader around the model.
    const touch = window.matchMedia("(hover: none)").matches;
    const onScroll = () => {
      if (!risen || !visible) return;
      const box = stage.getBoundingClientRect();
      turned = Math.max(-1, Math.min(1, (box.top + box.height / 2) / window.innerHeight * 2 - 1)) * -.42;
      wake();
    };
    stage.addEventListener("pointerdown", down);
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
    stage.addEventListener("pointerleave", leave);
    link.addEventListener("click", click, true);
    link.addEventListener("dragstart", noGhost);
    if (touch) window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      risen = 0; visible = false;
      seen.disconnect(); sized.disconnect(); themed.disconnect();
      stage.removeEventListener("pointerdown", down);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", up);
      stage.removeEventListener("pointerleave", leave);
      link.removeEventListener("click", click, true);
      link.removeEventListener("dragstart", noGhost);
      window.removeEventListener("scroll", onScroll);
      delete stage.dataset.model;
      north?.style.removeProperty("rotate");
    };
  }, []);
  return <canvas ref={canvasRef} className={s.model} aria-hidden="true" />;
}
