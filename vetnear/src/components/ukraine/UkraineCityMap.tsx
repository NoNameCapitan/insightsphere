"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { BY_SIZE, CITIES, citiesByStage, KYIV, nearestCity, STAGE_LABELS, STAGE_NOTES, type City } from "@/lib/cities";
import { saveSelectedCity, useSelectedCity } from "@/lib/cities/selection";
import { buildUkraineRelief, UA_ASPECT, UA_RING, UA_RIVERS, uvOf } from "@/lib/geo/ukraine";
import { groundAt, screenOf, uaWorld, UkraineScene, UA_DEPTH, type UaPalette, type UaView } from "./ukraineScene";
import styles from "./UkraineCityMap.module.css";

const REST_PITCH = 1.1;
const FLAT_PITCH = 1.5;
const MIN_ZOOM = 1;
const MAX_ZOOM = 9;
/** From this zoom on, the city nearest the middle of the view is offered for choosing. */
const CHOOSE_ZOOM = 2.2;
const PILOT_RADIUS_KM = 85;
const approach = (from: number, to: number, dt: number, tau: number) => from + (to - from) * (1 - Math.exp(-dt / tau));
const ease = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(1 - t, 4));
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** Bigger cities win a label when two would overlap. */
const PRIORITY: Record<City["stage"], number> = { pilot: 3, next: 2, pilot_region: 1 };
const SIZE_RANK = new Map(BY_SIZE.map((id, i) => [id, i]));
/** Half the dot size in the stylesheet, per stage. */
const DOT_RADIUS: Record<City["stage"], number> = { pilot: 8, next: 5, pilot_region: 4 };
type Box = { x0: number; x1: number; y0: number; y1: number };
/** Where a label may sit around its dot, in the order it is tried: beside it, then a little above or below. */
type Side = "e" | "w" | "ne" | "se" | "nw" | "sw";
const SIDES: Side[] = ["e", "w", "ne", "se", "nw", "sw"];
const overlaps = (a: Box, b: Box, gap: number) => a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 && b.y0 < a.y1;

function readPalette(): UaPalette {
  const style = getComputedStyle(document.documentElement);
  const get = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    paper: get("--atlas-paper", "#f6f2e7"),
    ink: get("--atlas-ink", "#142f28"),
    ochre: get("--atlas-ochre", "#edc469"),
    dark: document.documentElement.dataset.theme === "dark",
  };
}

function withCity(next: string, id: string): string {
  const [path, query = ""] = next.split("?");
  const params = new URLSearchParams(query);
  params.set("city", id);
  return `${path}?${params.toString()}`;
}

const SVG_W = 1000;
const SVG_H = Math.round(SVG_W * UA_DEPTH);
const RING_PATH = `M${UA_RING.map(([u, v]) => `${(u * SVG_W).toFixed(1)},${(v * SVG_H).toFixed(1)}`).join(" ")}Z`;
const RIVER_PATHS = UA_RIVERS.map((r) => ({
  name: r.name, width: r.width,
  d: `M${r.points.map(([lat, lng]) => { const { u, v } = uvOf(lat, lng); return `${(u * SVG_W).toFixed(1)},${(v * SVG_H).toFixed(1)}`; }).join(" ")}`,
}));

/**
 * Ukraine as an engraved relief plate for choosing a city. The flat print with
 * links is the first paint and the no-WebGL / no-JS view; with WebGL2 the
 * plate lifts into relief. Drag to move, wheel or pinch to zoom; zooming in
 * offers the city in the middle of the view; "Визначити моє місто" asks for
 * the position only when pressed and keeps it on the device.
 */
export function UkraineCityMap({ next = "/nearby", compact = false }: { next?: string; compact?: boolean }) {
  const router = useRouter();
  const [stored] = useSelectedCity();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pinRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const youRef = useRef<HTMLSpanElement>(null);
  const sceneRef = useRef<UkraineScene | null>(null);
  const viewRef = useRef<UaView>({ pitch: FLAT_PITCH, yaw: 0, fx: 0, fz: 0, zoom: 1, lift: 0, width: 1, height: 1 });
  const targetRef = useRef({ fx: 0, fz: 0, zoom: 1 });
  const reducedRef = useRef(false);
  const visibleRef = useRef(true);
  const frameRef = useRef(0);
  const youPointRef = useRef<{ u: number; v: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ ground: { x: number; z: number } | null; dist: number; zoom: number; moved: boolean } | null>(null);
  const settleTimer = useRef(0);
  const [mode, setMode] = useState<"print" | "relief">("print");
  const [focused, setFocused] = useState<City | null>(null);
  const focusRef = useRef<string | null>(null);
  const [geo, setGeo] = useState<{ state: "idle" | "asking" | "done" | "error"; message?: string }>({ state: "idle" });
  const [zoomed, setZoomed] = useState(false);
  const relief = useMemo(() => (typeof window === "undefined" ? null : buildUkraineRelief(compact ? 84 : 104)), [compact]);
  const cityUv = useMemo(() => new Map(CITIES.map((c) => [c.id, uvOf(c.center.latitude, c.center.longitude)])), []);

  const choose = useCallback((city: City) => {
    saveSelectedCity(city.id);
    router.push(withCity(next, city.id));
  }, [next, router]);

  const flyTo = useCallback((city: City, zoom?: number) => {
    const { u, v } = cityUv.get(city.id)!;
    const [x, , z] = uaWorld(u, v, 0, 1);
    targetRef.current = { fx: x, fz: z, zoom: clamp(zoom ?? (city.stage === "pilot_region" ? 5.5 : 3.2), MIN_ZOOM, MAX_ZOOM) };
    if (reducedRef.current) Object.assign(viewRef.current, targetRef.current);
    setFocused(city);
  }, [cityUv]);

  /** After the reader stops moving the plate: offer the city in the middle of the view. */
  const settle = useCallback(() => {
    const view = viewRef.current;
    setZoomed(targetRef.current.zoom > 1.05);
    if (targetRef.current.zoom < CHOOSE_ZOOM) return;
    let best: City | null = null, bestD = Infinity;
    for (const c of CITIES) {
      const { u, v } = cityUv.get(c.id)!;
      const [x, , z] = uaWorld(u, v, 0, 1);
      const d = Math.hypot(x - targetRef.current.fx, z - targetRef.current.fz);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (best && bestD < 0.55 / view.zoom) setFocused(best);
  }, [cityUv]);

  const scheduleSettle = useCallback(() => {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(settle, 260);
  }, [settle]);

  const zoomAt = useCallback((factor: number, x?: number, y?: number) => {
    const view = viewRef.current;
    const t = targetRef.current;
    const nextZoom = clamp(t.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    if (x !== undefined && y !== undefined) {
      // Keep the ground under the pointer where it is.
      const before = groundAt({ ...view, ...t }, x, y);
      const after = groundAt({ ...view, ...t, zoom: nextZoom }, x, y);
      if (before && after) { t.fx += before.x - after.x; t.fz += before.z - after.z; }
    }
    t.zoom = nextZoom;
    if (nextZoom <= 1.001) { t.fx = 0; t.fz = 0; }
    t.fx = clamp(t.fx, -1, 1); t.fz = clamp(t.fz, -UA_DEPTH, UA_DEPTH);
    if (reducedRef.current) Object.assign(view, t);
    scheduleSettle();
  }, [scheduleSettle]);

  const reset = useCallback(() => {
    targetRef.current = { fx: 0, fz: 0, zoom: 1 };
    if (reducedRef.current) Object.assign(viewRef.current, targetRef.current);
    setFocused(null);
    setZoomed(false);
  }, []);

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) { setGeo({ state: "error", message: "Цей браузер не визначає місце. Оберіть місто на мапі чи в списку." }); return; }
    setGeo({ state: "asking", message: "Чекаємо на дозвіл браузера…" });
    navigator.geolocation.getCurrentPosition((pos) => {
      const point = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      youPointRef.current = uvOf(point.latitude, point.longitude);
      const found = nearestCity(point, 90);
      if (!found) { setGeo({ state: "done", message: "Поруч із вами поки немає міста з нашого списку. Оберіть найближче на мапі." }); return; }
      flyTo(found.city);
      const km = found.distanceKm < 1 ? "до 1 км" : `${Math.round(found.distanceKm)} км`;
      setGeo({ state: "done", message: `Найближче: ${found.city.name} (${km}). Місце лишається на цьому пристрої.` });
    }, (error) => {
      setGeo({ state: "error", message: error.code === error.PERMISSION_DENIED
        ? "Доступ до місця не надано. Нічого страшного: оберіть місто на мапі чи в списку."
        : "Не вдалося визначити місце. Оберіть місто на мапі чи в списку." });
    }, { enableHighAccuracy: false, timeout: 12_000, maximumAge: 600_000 });
  }, [flyTo]);

  // WebGL relief: set up once, run the loop only while on screen.
  useEffect(() => {
    const canvas = canvasRef.current, stage = stageRef.current;
    if (!canvas || !stage || !relief) return;
    reducedRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let scene: UkraineScene;
    // No WebGL2 (old phone, blocked GPU): the printed map and the city list keep working.
    try { scene = new UkraineScene(canvas, relief); } catch { return; }
    sceneRef.current = scene;
    const pilot = { ...KYIV.center, radiusKm: PILOT_RADIUS_KM };
    scene.paint(readPalette(), pilot);
    const view = viewRef.current;
    const resize = () => { const r = stage.getBoundingClientRect(); view.width = r.width; view.height = r.height; };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(stage);
    const themeObserver = new MutationObserver(() => scene.paint(readPalette(), pilot));
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const io = new IntersectionObserver(([entry]) => { visibleRef.current = entry.isIntersecting; if (entry.isIntersecting) start(); }, { rootMargin: "200px 0px" });
    io.observe(stage);
    const started = performance.now();
    let last = started;
    let running = false;
    let shown = false;
    const rank = (c: City) => (c.id === focusRef.current ? 1e4 : PRIORITY[c.stage] * 100 - (SIZE_RANK.get(c.id) ?? 99));
    // Real label widths (they change once the display font arrives); an estimate until then.
    const labelWidth = new Map<string, number>();
    const measureLabels = () => {
      for (const c of CITIES) {
        const width = pinRefs.current[c.id]?.querySelector<HTMLElement>("[data-pin-label]")?.offsetWidth;
        if (width) labelWidth.set(c.id, width);
      }
    };
    measureLabels();
    document.fonts?.ready.then(measureLabels, () => {});
    const spots = new Map<string, { x: number; y: number; inView: boolean; tiny: boolean }>();
    const labels: Box[] = [];
    const dots: (Box & { id: string })[] = [];

    const placePins = (mvp: ReturnType<UkraineScene["render"]>) => {
      spots.clear(); labels.length = 0; dots.length = 0;
      // What floats over the map (zoom buttons, hint, credit, the city card) is read
      // before this frame writes anything, so it costs no extra layout.
      const sr = stage.getBoundingClientRect();
      const covers: Box[] = [];
      stage.parentElement?.querySelectorAll<HTMLElement>("[data-map-overlay]").forEach((overlay) => {
        const r = overlay.getBoundingClientRect();
        if (r.width && r.height) covers.push({ x0: r.left - sr.left, x1: r.right - sr.left, y0: r.top - sr.top, y1: r.bottom - sr.top });
      });
      for (const c of CITIES) {
        const el = pinRefs.current[c.id];
        if (!el) continue;
        const { u, v } = cityUv.get(c.id)!;
        const p = screenOf(mvp, view, uaWorld(u, v, scene.height(u, v) + 0.03, view.lift));
        const inView = !p.behind && p.x > -20 && p.y > -20 && p.x < view.width + 20 && p.y < view.height + 20;
        const tiny = c.stage === "pilot_region" && view.zoom < 2.4;
        el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
        el.dataset.hidden = inView ? "false" : "true";
        el.dataset.tiny = tiny ? "true" : "false";
        spots.set(c.id, { x: p.x, y: p.y, inView, tiny });
        // The tiny towns around Kyiv at country scale are too small to hide a label.
        if (inView && !tiny) { const r = DOT_RADIUS[c.stage] + 1; dots.push({ id: c.id, x0: p.x - r, x1: p.x + r, y0: p.y - r, y1: p.y + r }); }
      }
      // Greedy labels: the city in focus speaks first, then the bigger ones. A label
      // sits beside its dot (right, then left), else a little above or below, wherever
      // no other label, dot, overlay or edge is in the way; one with no room waits for
      // more zoom. Kyiv and the city in focus always keep theirs. A label stays where it
      // is while that place is free, so nothing jumps while the map moves.
      const order = [...CITIES].sort((a, b) => rank(b) - rank(a));
      for (const c of order) {
        const el = pinRefs.current[c.id], s = spots.get(c.id);
        if (!el || !s) continue;
        if (!s.inView || s.tiny) { el.dataset.label = "false"; continue; }
        const w = labelWidth.get(c.id) ?? c.name.length * (c.stage === "pilot" ? 8.8 : 7.6) + 10;
        const off = c.stage === "pilot" ? 13 : 10;
        const box = (side: Side): Box => {
          const dy = side[0] === "n" ? -12 : side[0] === "s" ? 12 : 0;
          return side.endsWith("w")
            ? { x0: s.x - off - w, x1: s.x - off, y0: s.y - 10 + dy, y1: s.y + 10 + dy }
            : { x0: s.x + off, x1: s.x + off + w, y0: s.y - 10 + dy, y1: s.y + 10 + dy };
        };
        // A neighbour's dot may graze the pill's padding (2 px), never its letters.
        const free = (b: Box) => b.x0 >= 0 && b.x1 <= view.width && b.y0 >= 0 && b.y1 <= view.height
          && !labels.some((q) => overlaps(b, q, 3)) && !covers.some((q) => overlaps(b, q, 4))
          && !dots.some((d) => d.id !== c.id && overlaps({ ...b, y0: b.y0 + 2, y1: b.y1 - 2 }, d, 0));
        const was = el.dataset.side as Side | undefined;
        const tries = was && SIDES.includes(was) ? [was, ...SIDES.filter((side) => side !== was)] : SIDES;
        const must = c.id === focusRef.current || c.stage === "pilot";
        const side = tries.find((t) => free(box(t))) ?? (must ? tries[0] : null);
        el.dataset.label = side ? "true" : "false";
        if (!side) continue;
        el.dataset.side = side;
        labels.push(box(side));
      }
      const you = youRef.current, yp = youPointRef.current;
      if (you && yp) {
        const p = screenOf(mvp, view, uaWorld(yp.u, yp.v, scene.height(yp.u, yp.v) + 0.03, view.lift));
        you.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
        you.dataset.hidden = "false";
      }
    };

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.25);
      last = now;
      const t = targetRef.current;
      if (reducedRef.current) {
        // Reduced motion: the plate is simply there, the camera jumps, the water and clouds stand still.
        view.lift = 1; view.pitch = REST_PITCH; view.yaw = 0;
        Object.assign(view, t);
      } else {
        const intro = ease(Math.min((now - started) / 1500, 1));
        view.lift = intro;
        view.pitch = FLAT_PITCH + (REST_PITCH + 0.04 * Math.log(view.zoom) - FLAT_PITCH) * intro;
        view.fx = approach(view.fx, t.fx, dt, 0.28);
        view.fz = approach(view.fz, t.fz, dt, 0.28);
        view.zoom = approach(view.zoom, t.zoom, dt, 0.3);
        view.yaw = Math.sin(now / 9000) * 0.035 * (1 - Math.min(1, (view.zoom - 1) / 2));
      }
      const mvp = scene.render(view, reducedRef.current ? 0 : now / 1000);
      placePins(mvp);
      if (!shown) { shown = true; setMode("relief"); }
      if (visibleRef.current && !document.hidden) frameRef.current = requestAnimationFrame(frame);
      else running = false;
    };
    function start() {
      if (running) return;
      running = true;
      last = performance.now();
      frameRef.current = requestAnimationFrame(frame);
    }
    const onVisibility = () => { if (!document.hidden && visibleRef.current) start(); };
    document.addEventListener("visibilitychange", onVisibility);
    start();
    return () => {
      cancelAnimationFrame(frameRef.current);
      ro.disconnect(); io.disconnect(); themeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      scene.dispose();
      sceneRef.current = null;
    };
  }, [relief, cityUv]);

  const point = (e: { clientX: number; clientY: number }) => {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (mode !== "relief" || (e.target as HTMLElement).closest("a,button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, point(e));
    const pts = [...pointers.current.values()];
    const view = { ...viewRef.current, ...targetRef.current };
    if (pts.length === 1) gesture.current = { ground: groundAt(view, pts[0].x, pts[0].y), dist: 0, zoom: targetRef.current.zoom, moved: false };
    else if (pts.length === 2) gesture.current = { ground: null, dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), zoom: targetRef.current.zoom, moved: true };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, point(e));
    const pts = [...pointers.current.values()];
    const t = targetRef.current;
    const g = gesture.current;
    if (pts.length === 1 && g.ground) {
      // The ground under the finger stays under the finger.
      const now = groundAt({ ...viewRef.current, ...t }, pts[0].x, pts[0].y);
      if (!now) return;
      const dx = g.ground.x - now.x, dz = g.ground.z - now.z;
      if (Math.abs(dx) + Math.abs(dz) > 0.002) g.moved = true;
      t.fx = clamp(t.fx + dx, -1, 1); t.fz = clamp(t.fz + dz, -UA_DEPTH, UA_DEPTH);
      if (!reducedRef.current) { viewRef.current.fx = t.fx; viewRef.current.fz = t.fz; } else Object.assign(viewRef.current, t);
    } else if (pts.length === 2 && g.dist > 0) {
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      zoomAt((g.zoom * (d / g.dist)) / t.zoom, mid.x, mid.y);
    }
    scheduleSettle();
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    const wasTap = g && !g.moved && pointers.current.size === 1;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) gesture.current = null;
    if (wasTap && mode === "relief") {
      // A tap on the land picks the nearest city around that point.
      const p = point(e);
      const ground = groundAt({ ...viewRef.current, ...targetRef.current }, p.x, p.y);
      if (!ground) return;
      let best: City | null = null, bestD = Infinity;
      for (const c of CITIES) {
        const { u, v } = cityUv.get(c.id)!;
        const [x, , z] = uaWorld(u, v, 0, 1);
        const d = Math.hypot(x - ground.x, z - ground.z);
        if (d < bestD) { bestD = d; best = c; }
      }
      if (best && bestD < 0.16 / Math.sqrt(viewRef.current.zoom)) flyTo(best);
      else zoomAt(1.8, p.x, p.y);
    }
  };

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || mode !== "relief") return;
    const onWheel = (e: WheelEvent) => {
      // On the home page the wheel scrolls the page unless the reader means the map (ctrl/⌘, or already zoomed).
      if (compact && !(e.ctrlKey || e.metaKey || targetRef.current.zoom > 1.02)) return;
      // Zooming out of a whole-country view hands the wheel back to the page.
      if (targetRef.current.zoom <= MIN_ZOOM + 0.001 && e.deltaY > 0) return;
      e.preventDefault();
      const p = point(e);
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), p.x, p.y);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [mode, zoomAt, compact]);

  useEffect(() => { focusRef.current = focused?.id ?? null; }, [focused]);

  const groups = citiesByStage();
  const current = focused ?? null;

  return (
    <section className={styles.atlas} data-compact={compact || undefined} aria-labelledby="ua-map-title">
      <div className={styles.head}>
        <div>
          <p className={styles.kicker}>Пілот: Київ і Київщина · далі великі міста</p>
          <h2 id="ua-map-title" className={styles.title}>Оберіть місто</h2>
        </div>
        <button type="button" className={styles.locate} onClick={locate} disabled={geo.state === "asking"}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="2.2" fill="currentColor" /><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" /></svg>
          Визначити моє місто
        </button>
      </div>
      {geo.message && <p className={styles.geoNote} role="status">{geo.message}</p>}

      <div className={styles.mapWrap}>
        <div
          ref={stageRef}
          className={styles.stage}
          data-mode={mode}
          style={{ aspectRatio: `${UA_ASPECT}` }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={(e) => { if (mode === "relief") { const p = point(e); zoomAt(2, p.x, p.y); } }}
        >
          <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
          {/* The sheet: in print it keeps the map's proportions (pins sit on the drawing); in relief it fills the stage. */}
          <div className={styles.sheet} style={{ aspectRatio: mode === "print" ? `${UA_ASPECT}` : undefined }}>
            <svg className={styles.print} viewBox={`0 0 ${SVG_W} ${SVG_H}`} aria-hidden="true" focusable="false">
              <rect x="6" y="6" width={SVG_W - 12} height={SVG_H - 12} className={styles.frame} />
              <path d={RING_PATH} className={styles.land} />
              {(() => { const { u, v } = uvOf(KYIV.center.latitude, KYIV.center.longitude); return <circle cx={u * SVG_W} cy={v * SVG_H} r={(PILOT_RADIUS_KM / 111) / 19.1 * SVG_W * 1.25} className={styles.pilot} />; })()}
              {RIVER_PATHS.map((r) => <path key={r.name} d={r.d} className={styles.river} strokeWidth={0.8 + r.width * 1.6} />)}
            </svg>
            <div className={styles.pins}>
              {CITIES.map((c) => {
                const { u, v } = cityUv.get(c.id)!;
                return (
                  <a
                    key={c.id}
                    ref={(el) => { pinRefs.current[c.id] = el; }}
                    href={withCity(next, c.id)}
                    className={styles.pin}
                    data-stage={c.stage}
                    data-focus={current?.id === c.id || undefined}
                    data-mine={stored?.id === c.id || undefined}
                    style={mode === "print" ? { left: `${u * 100}%`, top: `${v * 100}%` } : undefined}
                    aria-label={`${c.name} — ${STAGE_LABELS[c.stage]}`}
                    onClick={(e) => { e.preventDefault(); if (current?.id === c.id) choose(c); else flyTo(c); }}
                  >
                    <span className={styles.dot} aria-hidden="true" />
                    <span className={styles.label} aria-hidden="true" data-pin-label>{c.name}</span>
                  </a>
                );
              })}
              <span ref={youRef} className={styles.you} data-hidden="true" aria-hidden="true">Ви тут</span>
            </div>
          </div>
          {mode === "relief" && (
            <div className={styles.controls} data-map-overlay>
              <button type="button" aria-label="Наблизити" onClick={() => zoomAt(1.7)}>+</button>
              <button type="button" aria-label="Віддалити" onClick={() => zoomAt(1 / 1.7)}>−</button>
              {zoomed && <button type="button" aria-label="Уся Україна" onClick={reset}>⤢</button>}
            </div>
          )}
          {mode === "relief" && !current && <p className={styles.hint} aria-hidden="true" data-map-overlay>Наблизьте мапу або торкніться міста</p>}
          <p className={styles.legend} data-map-overlay>Схема рельєфу · межа © OpenStreetMap</p>
        </div>

        <div className={styles.choice} aria-live="polite" data-float={current || stored ? "" : undefined} data-map-overlay>
          {current ? (
            <>
              <div>
                <p className={styles.choiceStage}>{STAGE_LABELS[current.stage]}</p>
                <p className={styles.choiceName}>{current.name}</p>
                <p className={styles.choiceNote}>{STAGE_NOTES[current.stage]}</p>
              </div>
              <button type="button" className={styles.go} onClick={() => choose(current)}>
                Показати заклади {current.locative}
              </button>
            </>
          ) : (
            <p className={styles.choiceNote}>
              {stored ? <>Ваше місто: <strong>{stored.name}</strong>. <button type="button" className={styles.inline} onClick={() => choose(stored)}>Відкрити</button></>
                : "Торкніться міста на мапі, наблизьте її або визначте своє місто."}
            </p>
          )}
        </div>
      </div>

      <details className={styles.list} open={!compact}>
        <summary>Список міст</summary>
        <nav aria-label="Міста">
          {groups.map(({ stage, cities }) => (
            <div key={stage} className={styles.group}>
              <p className={styles.groupTitle}>{STAGE_LABELS[stage]}</p>
              <ul>
                {cities.map((c) => (
                  <li key={c.id}>
                    <Link href={withCity(next, c.id)} onClick={() => saveSelectedCity(c.id)} data-mine={stored?.id === c.id || undefined}>{c.name}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </details>
    </section>
  );
}
