"use client";

import { askPosition } from "@/lib/geo/readerPoint";
import { preferLightAtlas } from "@/components/atlasDevice";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { CITIES, citiesByStage, KYIV, nearestCity, STAGE_LABELS, STAGE_NOTES, type City } from "@/lib/cities";
import { saveSelectedCity, useSelectedCity } from "@/lib/cities/selection";
import { UA_ASPECT, UA_RING, UA_RIVERS, uvOf } from "@/lib/geo/ukraine";
import { CityPinLayout, overlayBoxes } from "./cityPins";
import { groundAt, readPalette, screenOf, uaWorld, UkraineScene, UA_DEPTH, type UaView } from "./ukraineScene";
import styles from "./UkraineCityMap.module.css";

import { pitchAt } from "./atlasCamera";

const REST_PITCH = pitchAt(35);
const FLAT_PITCH = pitchAt(0);
const MIN_ZOOM = 1;
const MAX_ZOOM = 9;
/** From this zoom on, the city nearest the middle of the view is offered for choosing. */
const CHOOSE_ZOOM = 2.2;
const PILOT_RADIUS_KM = 85;
const approach = (from: number, to: number, dt: number, tau: number) => from + (to - from) * (1 - Math.exp(-dt / tau));
const ease = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(1 - t, 4));
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);


const cityPlurals = new Intl.PluralRules("uk");
/** "22 міста", "25 міст", "21 місто". */
function citiesCount(n: number): string {
  const form = cityPlurals.select(n);
  return `${n} ${form === "one" ? "місто" : form === "few" ? "міста" : "міст"}`;
}
export function withCity(next: string, id: string): string {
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

const PILOT = { ...KYIV.center, radiusKm: PILOT_RADIUS_KM };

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
  const sheetRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pinRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const youRef = useRef<HTMLSpanElement>(null);
  const [scene, setScene] = useState<UkraineScene | null>(null);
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
  const [near, setNear] = useState(false);
  const [flat, setFlat] = useState(false);
  const flatRef = useRef(false);
  const [failed, setFailed] = useState(false);
  // Avoid building a second terrain mesh while the user is reading the cover.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !window.WebGL2RenderingContext || preferLightAtlas(navigator)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNear(true); observer.disconnect(); }
    }, { rootMargin: "260px" });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !near || failed) return;
    let alive = true, made: UkraineScene | null = null;
    // No WebGL2 (old phone, blocked GPU): the printed map and the city list keep working.
    UkraineScene.prepare(canvas, compact ? 84 : 104, PILOT, () => alive).then((ready) => { made = ready; if (ready) setScene(ready); }, () => {});
    return () => { alive = false; setScene(null); made?.dispose(); };
  }, [near, compact, failed]);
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
    askPosition((point) => {
      youPointRef.current = uvOf(point.latitude, point.longitude);
      const found = nearestCity(point, 90);
      if (!found) { setGeo({ state: "done", message: "Поруч із вами поки немає міста з нашого списку. Оберіть найближче на мапі." }); return; }
      flyTo(found.city);
      const km = found.distanceKm < 1 ? "до 1 км" : `${Math.round(found.distanceKm)} км`;
      setGeo({ state: "done", message: `Найближче: ${found.city.name} (${km}). Місце лишається на цьому пристрої.` });
    }, (why) => {
      setGeo({ state: "error", message: why === "silent" ? "Браузер ще чекає на вашу відповідь. Дозвольте доступ або оберіть місто самі."
        : why === "denied" ? "Доступ до місця не надано. Нічого страшного: оберіть місто на мапі чи в списку."
        : "Не вдалося визначити місце. Оберіть місто на мапі чи в списку." });
    }, { enableHighAccuracy: false, maximumAge: 600_000 });
  }, [flyTo]);

  // WebGL relief: set up once, run the loop only while on screen.
  useEffect(() => {
    const canvas = canvasRef.current, stage = stageRef.current;
    if (!canvas || !stage || !scene) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motionChange = () => { reducedRef.current = motion.matches; };
    motionChange();
    const loss = () => {
      setMode("print"); setFailed(true);
      for (const pin of Object.values(pinRefs.current)) {
        if (!pin) continue;
        for (const name of ["hidden", "label", "tiny", "side"]) pin.removeAttribute("data-" + name);
      }
    };
    canvas.addEventListener("webglcontextlost", loss);
    motion.addEventListener("change", motionChange);
    const view = viewRef.current;
    const resize = () => { const r = stage.getBoundingClientRect(); view.width = r.width; view.height = r.height; };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(stage);
    const themeObserver = new MutationObserver(() => scene.paint(readPalette(), PILOT));
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const io = new IntersectionObserver(([entry]) => { visibleRef.current = entry.isIntersecting; if (entry.isIntersecting) start(); }, { rootMargin: "200px 0px" });
    io.observe(stage);
    const started = performance.now();
    let last = started;
    let running = false;
    let shown = false, lastDraw = 0, lastStatic = "";
    let layer = 0;
    const invalidate = () => { lastStatic = ""; };
    const refresh = new MutationObserver(invalidate);
    refresh.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const layout = new CityPinLayout(pinRefs.current, cityUv);
    layout.measure();
    document.fonts?.ready.then(() => layout.measure(), () => {});

    const placePins = (mvp: ReturnType<UkraineScene["render"]>) => {
      // What floats over the map (zoom buttons, hint, credit, the city card) is read
      // before this frame writes anything, so it costs no extra layout.
      layout.place(mvp, view, scene, focusRef.current, overlayBoxes(stage));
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
      const reduced = reducedRef.current;
      const targetLift = flatRef.current ? 0 : 1;
      layer = reduced ? targetLift : approach(layer, targetLift, dt, .13);
      if (Math.abs(layer - targetLift) < .001) layer = targetLift;
      const intro = reduced ? 1 : ease(Math.min((now - started) / 740, 1));
      view.lift = layer * intro;
      view.pitch = FLAT_PITCH + (REST_PITCH + 0.04 * Math.log(view.zoom) - FLAT_PITCH) * view.lift;
      view.yaw = 0;
      if (reduced) Object.assign(view, t);
      else {
        view.fx = approach(view.fx, t.fx, dt, .21);
        view.fz = approach(view.fz, t.fz, dt, .21);
        view.zoom = approach(view.zoom, t.zoom, dt, .23);
      }
      const key = [view.fx, view.fz, view.zoom, view.lift, view.width, view.height, focusRef.current, youPointRef.current?.u].join("|");
      const idle = Math.abs(view.zoom - t.zoom) < .001 && Math.abs(view.fx - t.fx) + Math.abs(view.fz - t.fz) < .0001 && layer === targetLift;
      if (!shown || (!reduced && (!idle || now - lastDraw > 85)) || (reduced && key !== lastStatic)) {
        lastDraw = now; lastStatic = key;
        const mvp = scene.render(view, reduced ? 0 : now / 1000);
        placePins(mvp);
      }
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
      ro.disconnect(); io.disconnect(); themeObserver.disconnect(); refresh.disconnect();
      motion.removeEventListener("change", motionChange);
      canvas.removeEventListener("webglcontextlost", loss);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [scene, cityUv]);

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
    if (wasTap && mode === "relief" && e.type !== "pointercancel") {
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

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet || mode === "relief") return;
    return new CityPinLayout(pinRefs.current, cityUv).watchPrint(sheet, focused?.id ?? null);
  }, [mode, cityUv, focused?.id]);
  useEffect(() => { focusRef.current = focused?.id ?? null; }, [focused]);

  const groups = citiesByStage();
  const current = focused ?? null;

  return (
    <section className={styles.atlas} data-compact={compact || undefined} aria-labelledby="ua-map-title">
      <div className={styles.head}>
        <div>
          <h2 id="ua-map-title" className={styles.title}>Оберіть місто</h2>
          {/* What each stage means, under the title rather than as an eyebrow over it. */}
          <p className={styles.stageLine}>
            Київ — перевірені заклади. Київщина — обдзвонюємо. Ще {citiesCount(groups.find((g) => g.stage === "next")?.cities.length ?? 0)} — відкриті дані.
          </p>
          {compact && <Link href="/map" className={styles.mapLink}>Усі заклади на мапі <span aria-hidden="true">→</span></Link>}
        </div>
        <button type="button" data-key="enamel" className={styles.locate} onClick={locate} disabled={geo.state === "asking"}>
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
          <div ref={sheetRef} className={styles.sheet} style={{ aspectRatio: mode === "print" ? `${UA_ASPECT}` : undefined }}>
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
              <button type="button" className={styles.reliefToggle} aria-label={flat ? "Показати рельєф у 3D" : "Показати мапу у 2D"}
                onClick={() => { flatRef.current = !flat; setFlat(!flat); }}>{flat ? "3D" : "2D"}</button>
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
              <div className={styles.actions}>
                {!next.startsWith("/map") && <Link href={`/map?city=${current.id}`} className={styles.onMap} onClick={() => saveSelectedCity(current.id)}>На мапі</Link>}
                <button type="button" className={styles.go} onClick={() => choose(current)}>
                  {next.startsWith("/map") ? `Заклади ${current.locative} на мапі` : `Показати заклади ${current.locative}`}
                </button>
              </div>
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
                    <Link data-key="paper" href={withCity(next, c.id)} onClick={() => saveSelectedCity(c.id)} data-mine={stored?.id === c.id || undefined}>{c.name}</Link>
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
