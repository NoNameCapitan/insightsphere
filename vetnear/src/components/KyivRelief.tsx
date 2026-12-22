"use client";

import { preferLightAtlas } from "@/components/atlasDevice";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AtlasCompass } from "./AtlasCompass";
import { DistrictMap3D } from "@/components/DistrictMap3D";
import { PLACES } from "@/lib/data/places";
import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { DISTRICT_SHAPES, KYIV_MAP_VIEWBOX } from "@/lib/geo/kyivDistrictShapes";
import { buildKyivRelief, RELIEF_DISTRICTS } from "@/lib/geo/kyivRelief";
import { ALL_DISTRICTS, DISTRICT_LABELS } from "@/lib/labels";
import type { KyivDistrict, PlaceCategory } from "@/lib/types";
import { ReliefScene, worldOf, type Palette, type View } from "./relief/reliefScene";
import styles from "./KyivRelief.module.css";

const REST = { yaw: -0.16, pitch: 0.86 };
const FLAT = { yaw: 0, pitch: 1.5 };
const YAW_LIMIT = 0.75;
const PITCH_RANGE: [number, number] = [0.62, 1.22];
const shortName = (d: KyivDistrict) => DISTRICT_LABELS[d].replace(" район", "");
// Quartic ease-out: confident start, long settle — the plate lands, it does not snap.
const ease = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(1 - t, 4));
// Pointing at a district brings the camera a little closer to it, after a
// short dwell so a pointer crossing the map does not drag the camera along.
const FOCUS_ZOOM = 1.22;
const FOCUS_PULL = 0.42;
const FOCUS_DWELL = 140;
const RELEASE_DWELL = 320;
/** Exponential approach: frame-rate independent, never overshoots. */
const approach = (from: number, to: number, dt: number, tau: number) => from + (to - from) * (1 - Math.exp(-dt / tau));

function placesWord(n: number): string {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return "заклад";
  if (d >= 2 && d <= 4 && (h < 10 || h > 20)) return "заклади";
  return "закладів";
}

function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const get = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    paper: get("--atlas-paper", "#f6f2e7"),
    ink: get("--atlas-ink", "#142f28"),
    ochre: get("--atlas-ochre", "#edc469"),
    dark: document.documentElement.dataset.theme === "dark",
  };
}

/** Beyond the limit the plate still turns, with growing resistance. */
function rubber(yaw: number): number {
  const excess = Math.abs(yaw) - YAW_LIMIT;
  return excess <= 0 ? yaw : Math.sign(yaw) * (YAW_LIMIT + excess * 0.3);
}

/**
 * Kyiv as an engraved relief plate: the printed district map lifts off the
 * page into a schematic 3D relief (high right bank, the Dnipro, the low left
 * bank). Drag to turn it, hover to read a district, click to open its places.
 * The flat print is the first paint and the no-WebGL / no-JS view; browsers
 * without WebGL2 (or saving data) get the CSS district map instead.
 */
export function KyivRelief({ onChange, category = "all" }: { onChange: (district: KyivDistrict) => void; category?: PlaceCategory | "all" }) {
  const compass = useRef<HTMLButtonElement>(null);
  const [angle, setAngle] = useState(41);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<Partial<Record<KyivDistrict, HTMLSpanElement | null>>>({});
  const sceneRef = useRef<ReliefScene | null>(null);
  const viewRef = useRef<View>({ ...FLAT, lift: 0, width: 1, height: 1 });
  const frameRef = useRef(0);
  const animRef = useRef(0);
  const reducedRef = useRef(false);
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number; moved: boolean; last: number; vx: number; mouse: boolean } | null>(null);
  const [mode, setMode] = useState<"print" | "relief" | "fallback">("print");
  const [hovered, setHovered] = useState<KyivDistrict | null>(null);
  const [turned, setTurned] = useState(false);
  const startLoopRef = useRef<() => void>(() => {});
  const hoveredRef = useRef<KyivDistrict | null>(null);
  const countsRef = useRef<Record<KyivDistrict, number>>({} as Record<KyivDistrict, number>);
  // Living plate: the camera's focus and zoom glide towards their targets,
  // and an idle sway that fades out while the reader is turning the plate.
  const focusRef = useRef({ fx: 0, fz: 0, zoom: 1 });
  const focusTargetRef = useRef({ fx: 0, fz: 0, zoom: 1 });
  const swayRef = useRef(0);
  const timeRef = useRef(0);
  const loopingRef = useRef(false);
  const renderedRef = useRef<View>({ ...FLAT, lift: 0, width: 1, height: 1 });
  const sizeRef = useRef({ width: 1, height: 1 });
  const platesRef = useRef(new Map<KyivDistrict, { w: number; h: number }>());
  // Where the mouse rests. When the camera settles with nothing under it, look
  // once more (the plate moved, not the mouse); never twice without a move,
  // so the camera can never chase the pointer back and forth.
  const pointerRef = useRef({ x: 0, y: 0, inside: false, looked: false });

  const counts = useMemo(() => {
    const map = {} as Record<KyivDistrict, number>;
    for (const d of ALL_DISTRICTS) map[d] = 0;
    for (const p of PLACES) if ((category === "all" || p.category === category) && isSearchablePublicPlace(p) && p.district && p.district in map) map[p.district] += 1;
    return map;
  }, [category]);
  useEffect(() => { countsRef.current = counts; }, [counts]);

  const draw = useCallback(() => {
    const scene = sceneRef.current, stage = stageRef.current;
    if (!scene || !stage) return;
    const camera = viewRef.current;
    camera.width = sizeRef.current.width; camera.height = sizeRef.current.height;
    const t = timeRef.current, sway = swayRef.current, focus = focusRef.current;
    const view: View = {
      ...camera,
      yaw: camera.yaw + Math.sin(t * 0.42) * 0.028 * sway,
      pitch: camera.pitch + Math.sin(t * 0.29 + 1.3) * 0.012 * sway,
      fx: focus.fx, fz: focus.fz, zoom: focus.zoom,
    };
    renderedRef.current = view;
    compass.current?.style.setProperty("--bearing", `${view.yaw}rad`);
    const mvp = scene.render(view);
    const anchors = scene.anchors(mvp, view);
    // Declutter: the busiest districts (and the one in focus) get the first
    // place; the rest rise on longer pins, and a label that still collides waits
    // for hover. Nothing ever sits on top of another name.
    const base = view.width < 560 ? 12 : 17;
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    const order = [...RELIEF_DISTRICTS].sort((a, b) =>
      Number(b === hoveredRef.current) - Number(a === hoveredRef.current) || countsRef.current[b] - countsRef.current[a]);
    for (const d of order) {
      const label = labelRefs.current[d];
      if (!label) continue;
      let size = platesRef.current.get(d);
      if (!size) {
        const plate = label.firstElementChild as HTMLElement | null;
        size = { w: plate?.offsetWidth || 80, h: plate?.offsetHeight || 18 };
        platesRef.current.set(d, size);
      }
      const { w, h } = size;
      const { x, y } = anchors[d];
      let rise = -1;
      for (const candidate of [base, base + h + 4, base + 2 * (h + 4)]) {
        const box = { x: x - w / 2 - 3, y: y - candidate - h - 2, w: w + 6, h: h + 4 };
        const clash = placed.some((p) => box.x < p.x + p.w && box.x + box.w > p.x && box.y < p.y + p.h && box.y + box.h > p.y);
        if (!clash && box.x > 0 && box.x + box.w < view.width && box.y > 1) { rise = candidate; placed.push(box); break; }
      }
      const active = d === hoveredRef.current;
      if (rise < 0 && active) rise = base;
      label.toggleAttribute("data-hidden", rise < 0);
      label.style.setProperty("--rise", `${Math.max(rise, base)}px`);
      const lx = Math.max(w / 2 + 1, Math.min(view.width - w / 2 - 1, x));
      label.style.transform = `translate3d(${lx.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
    stage.toggleAttribute("data-lifted", view.lift > 0.7);
  }, []);

  const requestDraw = useCallback(() => {
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => { frameRef.current = 0; draw(); });
  }, [draw]);

  /** Tween the camera; any drag cancels it. */
  const animateTo = useCallback((target: Partial<Pick<View, "yaw" | "pitch" | "lift">>, duration: number) => {
    cancelAnimationFrame(animRef.current);
    const from = { ...viewRef.current };
    if (reducedRef.current) { Object.assign(viewRef.current, target); requestDraw(); return; }
    const start = performance.now();
    const step = (now: number) => {
      const t = ease(Math.min(1, (now - start) / duration));
      const view = viewRef.current;
      for (const key of ["yaw", "pitch", "lift"] as const) {
        const to = target[key];
        if (to !== undefined) view[key] = from[key] + (to - from[key]) * t;
      }
      if (!loopingRef.current) draw();
      if (t < 1) animRef.current = requestAnimationFrame(step);
    };
    animRef.current = requestAnimationFrame(step);
  }, [draw, requestDraw]);

  // Set up the scene once the section comes near the viewport.
  useEffect(() => {
    const stage = stageRef.current, canvas = canvasRef.current;
    if (!stage || !canvas) return;
    reducedRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (preferLightAtlas(navigator) || typeof WebGL2RenderingContext === "undefined") { setMode("fallback"); return; }

    let disposed = false;
    let lifted = false;
    const lift = () => {
      if (lifted || !sceneRef.current) return;
      lifted = true;
      animateTo({ ...REST, lift: 1 }, 680);
    };
    // Two short steps between frames instead of one long task: geometry first,
    // then the GPU scene, so scrolling never stalls on the way past this section.
    let relief: ReturnType<typeof buildKyivRelief> | null = null;
    const prepare = () => {
      if (disposed) return;
      // Phones get a lighter grid; the plate is small there, the detail would not show.
      relief = buildKyivRelief(stage.clientWidth < 600 ? 121 : 161);
      requestAnimationFrame(() => window.setTimeout(init, 0));
    };
    const init = () => {
      if (disposed || sceneRef.current || !relief) return;
      try {
        const scene = new ReliefScene(canvas, relief);
        scene.paint(readPalette(), null, null);
        sceneRef.current = scene;
        setMode("relief");
        draw();
        startLoopRef.current();
        if (visibleEnough) lift();
      } catch {
        setMode("fallback");
      }
    };
    let visibleEnough = false;
    const near = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        near.disconnect();
        const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
        if (idle) idle(prepare, { timeout: 600 }); else window.setTimeout(prepare, 60);
      }
    }, { rootMargin: "400px 0px" });
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.intersectionRatio >= 0.35)) { visibleEnough = true; lift(); seen.disconnect(); }
    }, { threshold: [0, 0.35] });
    near.observe(stage); seen.observe(stage);

    const measure = () => {
      sizeRef.current = { width: stage.clientWidth || 1, height: stage.clientHeight || 1 };
      platesRef.current.clear();
    };
    measure();
    const resize = new ResizeObserver(() => { measure(); requestDraw(); });
    resize.observe(stage);
    document.fonts?.ready.then(() => { platesRef.current.clear(); requestDraw(); }).catch(() => {});

    // The frame loop runs only while the plate is on screen and motion is welcome.
    let loopFrame = 0, last = 0, onScreen = false;
    const loop = (now: number) => {
      const scene = sceneRef.current;
      if (!scene) { loopingRef.current = false; return; }
      if (!dragRef.current && now - last < 32) { loopFrame = requestAnimationFrame(loop); return; }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      timeRef.current = now / 1000;
      const focus = focusRef.current, target = focusTargetRef.current;
      focus.fx = approach(focus.fx, target.fx, dt, 0.42);
      focus.fz = approach(focus.fz, target.fz, dt, 0.42);
      focus.zoom = approach(focus.zoom, target.zoom, dt, 0.42);
      swayRef.current = approach(swayRef.current, dragRef.current ? 0 : hoveredRef.current ? 0.35 : 1, dt, 0.9);
      scene.tick(dt, timeRef.current);
      draw();
      const pointer = pointerRef.current;
      if (pointer.inside && !pointer.looked && !dragRef.current && !hoveredRef.current && Math.abs(focus.zoom - target.zoom) < 0.01) {
        pointer.looked = true;
        const district = scene.pick(renderedRef.current, pointer.x, pointer.y);
        if (district) setHovered(district);
      }
      loopFrame = requestAnimationFrame(loop);
    };
    const startLoop = () => {
      if (loopingRef.current || reducedRef.current || !onScreen || document.hidden || !sceneRef.current) return;
      loopingRef.current = true; last = 0;
      loopFrame = requestAnimationFrame(loop);
    };
    const stopLoop = () => { cancelAnimationFrame(loopFrame); loopingRef.current = false; };
    const screen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) startLoop(); else stopLoop();
    });
    screen.observe(stage);
    const onVisibility = () => (document.hidden ? stopLoop() : startLoop());
    document.addEventListener("visibilitychange", onVisibility);
    startLoopRef.current = startLoop;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motionChange = () => {
      reducedRef.current = motion.matches;
      if (motion.matches) {
        stopLoop();
        cancelAnimationFrame(animRef.current);
        viewRef.current.lift = 1;
        focusRef.current = { fx: 0, fz: 0, zoom: 1 };
        focusTargetRef.current = { ...focusRef.current };
        swayRef.current = 0;
        requestDraw();
      } else startLoop();
    };
    motion.addEventListener("change", motionChange);
    const theme = new MutationObserver(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      scene.paint(readPalette(), hoveredRef.current, null);
      requestDraw();
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const lost = (event: Event) => { event.preventDefault(); sceneRef.current = null; setMode("fallback"); };
    canvas.addEventListener("webglcontextlost", lost);

    return () => {
      disposed = true;
      motion.removeEventListener("change", motionChange);
      near.disconnect(); seen.disconnect(); resize.disconnect(); theme.disconnect(); screen.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      stopLoop();
      canvas.removeEventListener("webglcontextlost", lost);
      cancelAnimationFrame(animRef.current); cancelAnimationFrame(frameRef.current);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [animateTo, draw, requestDraw]);

  // Hover state → printed wash on the plate; the district rises at once, and
  // after a short dwell the camera leans in towards it.
  useEffect(() => {
    hoveredRef.current = hovered;
    const scene = sceneRef.current;
    if (!scene) return;
    scene.paint(scene.currentPalette ?? readPalette(), hovered, null);
    requestDraw();
    if (reducedRef.current) return;
    scene.setFocus(hovered);
    const timer = window.setTimeout(() => {
      if (!hovered) { focusTargetRef.current = { fx: 0, fz: 0, zoom: 1 }; return; }
      const { cx, cy } = DISTRICT_SHAPES[hovered];
      const [x, , z] = worldOf(cx / KYIV_MAP_VIEWBOX.width, cy / KYIV_MAP_VIEWBOX.height, 0, 1);
      focusTargetRef.current = { fx: x * FOCUS_PULL, fz: z * FOCUS_PULL, zoom: FOCUS_ZOOM };
    }, hovered ? FOCUS_DWELL : RELEASE_DWELL);
    return () => window.clearTimeout(timer);
  }, [hovered, requestDraw]);

  const pointAt = (event: ReactPointerEvent) => {
    const rect = stageRef.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!sceneRef.current || dragRef.current || !event.isPrimary || event.button !== 0 || (event.target as Element).closest("button")) return;
    cancelAnimationFrame(animRef.current);
    const view = viewRef.current;
    view.lift = 1;
    dragRef.current = { x: event.clientX, y: event.clientY, yaw: view.yaw, pitch: view.pitch, moved: false, last: performance.now(), vx: 0, mouse: event.pointerType === "mouse" };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current, scene = sceneRef.current;
    if (!scene) return;
    if (drag) {
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 5) {
        drag.moved = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      if (!drag.moved) return;
      const now = performance.now();
      const view = viewRef.current;
      const nextYaw = rubber(drag.yaw + dx * 0.0065);
      drag.vx = (nextYaw - view.yaw) / Math.max(now - drag.last, 1);
      drag.last = now;
      view.yaw = nextYaw;
      if (drag.mouse) {
        view.pitch = Math.min(PITCH_RANGE[1], Math.max(PITCH_RANGE[0], drag.pitch - dy * 0.004));
        setAngle(Math.round(90 - view.pitch * 180 / Math.PI));
      }
      setTurned(true);
      requestDraw();
      return;
    }
    if (event.pointerType !== "mouse") return;
    const { x, y } = pointAt(event);
    pointerRef.current = { x, y, inside: true, looked: false };
    const tag = (event.target as HTMLElement).closest<HTMLElement>("[data-district]")?.dataset.district as KyivDistrict | undefined;
    const district = tag ?? scene.pick(renderedRef.current, x, y);
    if (district !== hoveredRef.current) setHovered(district);
  };

  const settle = () => {
    // Glide on, then ease back inside the comfortable range.
    const view = viewRef.current;
    const drag = dragRef.current;
    let velocity = reducedRef.current ? 0 : (drag?.vx ?? 0) * 16;
    const glide = () => {
      velocity *= 0.9;
      view.yaw = rubber(view.yaw + velocity);
      if (!loopingRef.current) draw();
      if (Math.abs(velocity) > 0.0008) animRef.current = requestAnimationFrame(glide);
      else if (Math.abs(view.yaw) > YAW_LIMIT) animateTo({ yaw: Math.sign(view.yaw) * YAW_LIMIT }, 420);
    };
    animRef.current = requestAnimationFrame(glide);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.moved) settle();
    else if (sceneRef.current) {
      const { x, y } = pointAt(event);
      const tag = (event.target as HTMLElement).closest<HTMLElement>("[data-district]")?.dataset.district as KyivDistrict | undefined;
      const district = tag ?? sceneRef.current.pick(renderedRef.current, x, y);
      if (district) onChange(district);
    }
    dragRef.current = null;
  };

  const resetView = () => {
    setTurned(false); setAngle(41); setHovered(null);
    focusTargetRef.current = { fx: 0, fz: 0, zoom: 1 };
    animateTo({ ...REST, yaw: 0, lift: 1 }, 320);
  };
  const adjust = (yaw: number, degrees: number) => {
    setTurned(true);
    setAngle(degrees);
    animateTo({ yaw: Math.max(-YAW_LIMIT, Math.min(YAW_LIMIT, yaw)), lift: 1, pitch: (90 - degrees) * Math.PI / 180 }, 140);
  };

  if (mode === "fallback") {
    return <DistrictMap3D value={null} allowAll={false} countCategory={category} onChange={(d) => { if (d !== "all") onChange(d); }} />;
  }

  const { width: W, height: H } = KYIV_MAP_VIEWBOX;
  const shown = hovered;

  return (
    <div className={`district-map ${styles.relief}`} data-mode={mode}>
      <div
        ref={stageRef}
        className={`district-map__stage ${styles.stage}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { dragRef.current = null; }}
        onPointerLeave={(event) => { pointerRef.current.inside = false; if (!dragRef.current && event.pointerType === "mouse") setHovered(null); }}
      >
        {/* The flat print: first paint, no-JS view, and what lifts into relief. */}
        <svg className={styles.print} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          {RELIEF_DISTRICTS.map((d) => <path key={d} d={DISTRICT_SHAPES[d].path} fillRule="evenodd" />)}
        </svg>
        <canvas ref={canvasRef} className={styles.canvas} role="img" aria-label="Схематичний рельєф Києва: правий берег із пагорбами, Дніпро і лівий берег, поділені на райони" />
        <div className={styles.labels} aria-hidden="true">
          {RELIEF_DISTRICTS.map((d) => (
            <span key={d} ref={(node) => { labelRefs.current[d] = node; }} className={styles.label} data-active={shown === d || undefined}>
              <span data-district={d} className={styles.labelPlate}>{shortName(d)}</span>
            </span>
          ))}
        </div>
        {mode === "relief" && (
          <button type="button" ref={compass} className={styles.compass} onClick={resetView} aria-label="Повернути карту північчю догори" data-turned={turned || undefined}>
            <AtlasCompass />
          </button>
        )}
      </div>

      {mode === "relief" && (
        <div className={styles.adjust} role="group" aria-label="Поворот і нахил рельєфу" data-adjust>
          <button type="button" aria-label="Повернути рельєф ліворуч" onClick={() => adjust(viewRef.current.yaw - .24, angle)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v6h6M4 11a8 8 0 1 1 2 6" /></svg>
          </button>
          <label>Нахил
            <input type="range" aria-label="Нахил рельєфу" min="20" max="54" value={angle} aria-valuetext={`${angle}°`}
              onChange={e => adjust(viewRef.current.yaw, Number(e.target.value))} />
            <span>{angle}°</span>
          </label>
          <button type="button" aria-label="Повернути рельєф праворуч" onClick={() => adjust(viewRef.current.yaw + .24, angle)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 5v6h-6m6 0a8 8 0 1 0-2 6" /></svg>
          </button>
        </div>
      )}
      <p className="district-map__status" role="status">
        {shown ? (
          <><strong>{DISTRICT_LABELS[shown]}</strong><span> · {counts[shown]} {placesWord(counts[shown])}</span></>
        ) : (
          <span>{mode === "relief" ? "Оберіть район на рельєфі або у списку. Тут лише заклади, для яких відомий район." : "Оберіть район на схемі або у списку"}</span>
        )}
      </p>

      <ul className="district-map__legend" aria-label="Райони Києва">
        {ALL_DISTRICTS.map((d) => (
          <li key={d}>
            <button
              type="button"
              className="district-map__chip"
              style={{ ["--c" as string]: DISTRICT_SHAPES[d].color }}
              aria-label={`${DISTRICT_LABELS[d]}: ${counts[d]} ${placesWord(counts[d])}`}
              onClick={() => onChange(d)}
              onFocus={() => setHovered(d)}
              onBlur={() => setHovered(null)}
              onPointerEnter={(event) => event.pointerType !== "touch" && setHovered(d)}
              onPointerLeave={() => setHovered((current) => (current === d ? null : current))}
            >
              <span className="district-map__tag-dot" />
              {shortName(d)} <small className={styles.total}>{counts[d]}</small>
            </button>
          </li>
        ))}
      </ul>
      <p className="district-map__credit">Висоти умовні. Межі районів © OpenStreetMap contributors</p>
    </div>
  );
}
