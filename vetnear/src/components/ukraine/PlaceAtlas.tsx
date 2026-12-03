"use client";

// The place map (1.61): the engraved relief of Ukraine that the reader can
// fly into, down to the streets. Far out it is the atlas plate with its city
// pins; closer in, OpenStreetMap's street tiles are laid on the plate in the
// atlas's own inks, and every record of the cities in view stands on it —
// filled markers for the ones we checked, hollow ones for open data. A tap
// opens the same card as the search list, with the same honest status.
//
// Wheel, pinch or the buttons zoom; a drag moves the plate; shift-drag, the
// right button or a two-finger twist turns and tilts it. The keyboard works on
// the focused map (arrows, + and −), and every marker is a button.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { PlaceCard } from "@/components/PlaceCard";
import { CITIES, cityById, cityIdOf, citiesByStage, KYIV, KYIV_ID, nearestCity, STAGE_LABELS, STAGE_NOTES, type City } from "@/lib/cities";
import { OPEN_COVERAGE } from "@/lib/cities/openSnapshot";
import { saveSelectedCity, useOpenPlaces, useSelectedCity } from "@/lib/cities/selection";
import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { PLACES } from "@/lib/data/places";
import { buildUkraineRelief, UA_ASPECT, UA_RING, UA_RIVERS, uvOf } from "@/lib/geo/ukraine";
import type { Place, PlaceCategory } from "@/lib/types";
import { CityPinLayout, overlayBoxes } from "./cityPins";
import { chipOf, citiesInView, clusterPoints, isCheckedRecord, MAP_CATEGORIES, markerLabel, plural, toPoints, worldOf, zoomStep, type Cluster } from "./placeLayer";
import { geoOfWorld, subRect, TILE_ATTRIBUTION_URL, TileCache, tilesForView, tileWorldBox } from "./tiles";
import { groundAt, readPalette, screenOf, uaWorld, UkraineScene, UA_DEPTH, worldPerPixel, type TileDraw, type UaView } from "./ukraineScene";
import pin from "./UkraineCityMap.module.css";
import styles from "./PlaceAtlas.module.css";

const REST_PITCH = 1.1;
const FLAT_PITCH = 1.5;
const MIN_ZOOM = 1;
const MAX_ZOOM = 1400;
/** From here the records of the cities in view are on the map, and the city pins step aside. */
const PLACES_ZOOM = 14;
/** Street tiles fade in over this range; the relief flattens a little earlier, so markers sit on the streets. */
const TILES_FROM = 9;
const TILES_FULL = 15;
const FLAT_FROM = 5;
const FLAT_FULL = 13;
/** Markers closer than this on screen gather into one (at the start of a zoom step; up to twice as far by its end). */
const CLUSTER_PX = 52;
/** Close to the street, only records a few metres apart still gather: those at one address. */
const ADDRESS_PX = 24;
const PILOT_RADIUS_KM = 85;
/** Kilometres per world unit on the plate (both axes, at Ukraine's latitude). */
const KM_PER_WORLD = 707;
const TAU = 0.3;

const approach = (from: number, to: number, dt: number, tau: number) => from + (to - from) * (1 - Math.exp(-dt / tau));
const ease = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(1 - t, 4));
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const SVG_W = 1000;
const SVG_H = Math.round(SVG_W * UA_DEPTH);
const RING_PATH = `M${UA_RING.map(([u, v]) => `${(u * SVG_W).toFixed(1)},${(v * SVG_H).toFixed(1)}`).join(" ")}Z`;
const RIVER_PATHS = UA_RIVERS.map((r) => ({
  name: r.name, width: r.width,
  d: `M${r.points.map(([lat, lng]) => { const { u, v } = uvOf(lat, lng); return `${(u * SVG_W).toFixed(1)},${(v * SVG_H).toFixed(1)}`; }).join(" ")}`,
}));

/** Our checked Kyiv records that the public may see; they have their own pages. */
const KYIV_CHECKED = PLACES.filter(isSearchablePublicPlace);
const CHECKED_IDS = new Set(KYIV_CHECKED.map((p) => p.id));
const SHORT = new Map(MAP_CATEGORIES.map((c) => [c.id, c.short]));
const shortOf = (c: PlaceCategory) => SHORT.get(chipOf(c)) ?? "Заклад";

/** Records per city before anything loads: open data, plus the checked set in Kyiv. */
function cityTotal(id: string): number {
  return (OPEN_COVERAGE[id]?.total ?? 0) + (id === KYIV_ID ? KYIV_CHECKED.length : 0);
}

type Target = { fx: number; fz: number; zoom: number; yaw: number };
type Gesture = {
  mode: "pan" | "orbit" | "pinch";
  ground: { x: number; z: number } | null;
  start: { x: number; y: number };
  last: { x: number; y: number };
  dist: number;
  angle: number;
  zoom: number;
  moved: boolean;
  onControl: boolean;
};

const GLYPHS: Partial<Record<PlaceCategory, ReactNode>> = {
  veterinary_clinic: <path d="M12 6.5v11M6.5 12h11" strokeWidth="2.6" />,
  vet_pharmacy: <><rect x="4.5" y="9" width="15" height="6" rx="3" transform="rotate(-40 12 12)" /><path d="M12 9v6" transform="rotate(-40 12 12)" /></>,
  grooming: <><circle cx="7.5" cy="16.5" r="2.4" /><circle cx="16.5" cy="16.5" r="2.4" /><path d="M9.2 14.8 16.5 5.5M14.8 14.8 7.5 5.5" /></>,
  pet_store: <><path d="M6 9h12l-1.1 10.5H7.1Z" /><path d="M9.3 9V7.5a2.7 2.7 0 0 1 5.4 0V9" /></>,
  pet_boarding: <><path d="M4.5 11.5 12 5l7.5 6.5V19h-15Z" /><path d="M10 19v-4.5h4V19" /></>,
  shelter: <path d="M12 19s-6.5-4.2-6.5-9.2A3.7 3.7 0 0 1 12 7.6a3.7 3.7 0 0 1 6.5 2.2c0 5-6.5 9.2-6.5 9.2Z" />,
};

function Glyph({ category }: { category: PlaceCategory }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      {GLYPHS[chipOf(category)] ?? <circle cx="12" cy="12" r="3.5" />}
    </svg>
  );
}

export function PlaceAtlas() {
  const [stored] = useSelectedCity();
  const atlasRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pinRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const markerRefs = useRef(new Map<string, HTMLButtonElement>());
  const youRef = useRef<HTMLSpanElement>(null);
  const sceneRef = useRef<UkraineScene | null>(null);
  const viewRef = useRef<UaView>({ pitch: FLAT_PITCH, yaw: 0, fx: 0, fz: 0, zoom: 1, lift: 0, width: 1, height: 1 });
  const targetRef = useRef<Target>({ fx: 0, fz: 0, zoom: 1, yaw: 0 });
  const tiltRef = useRef(0);
  const flightRef = useRef<Target | null>(null);
  const reducedRef = useRef(false);
  const dirtyRef = useRef(true);
  const clustersRef = useRef<Cluster[]>([]);
  const youPointRef = useRef<{ u: number; v: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture | null>(null);
  const settleTimer = useRef(0);
  /** When the last drag ended: a click that follows it is the end of the drag, not a choice. */
  const dragEnded = useRef(0);
  const introDone = useRef(false);
  const pendingCity = useRef<City | null>(null);
  const pendingPlace = useRef<string | null>(null);
  const cityUv = useMemo(() => new Map(CITIES.map((c) => [c.id, uvOf(c.center.latitude, c.center.longitude)])), []);
  const relief = useMemo(() => (typeof window === "undefined" ? null : buildUkraineRelief(104)), []);

  const [mode, setMode] = useState<"print" | "relief" | "flat">("print");
  const [step, setStep] = useState(0);
  const [band, setBand] = useState<"country" | "region" | "streets">("country");
  const [size, setSize] = useState({ width: 1, height: 1 });
  const [center, setCenter] = useState<{ latitude: number; longitude: number; viewKm: number } | null>(null);
  const [category, setCategory] = useState<PlaceCategory | "all">("all");
  const [selected, setSelected] = useState<Place | null>(null);
  const [group, setGroup] = useState<Cluster | null>(null);
  const [turned, setTurned] = useState(false);
  const [geo, setGeo] = useState<{ state: "idle" | "asking" | "done" | "error"; message?: string }>({ state: "idle" });

  // Which cities' records to load: those whose circle reaches into the view, once the reader is close.
  const loadIds = useMemo(() => {
    if (!center || band === "country") return [];
    return citiesInView(center, center.viewKm).slice(0, 8).map((c) => c.id);
  }, [center, band]);
  const open = useOpenPlaces(loadIds);
  const places = useMemo(() => [...(loadIds.includes(KYIV_ID) ? KYIV_CHECKED : []), ...open.places], [loadIds, open.places]);
  const points = useMemo(() => toPoints(places, UA_DEPTH), [places]);
  const counts = useMemo(() => {
    const out = new Map<PlaceCategory, number>();
    for (const p of points) out.set(chipOf(p.place.category), (out.get(chipOf(p.place.category)) ?? 0) + 1);
    return out;
  }, [points]);
  const shown = useMemo(() => (category === "all" ? points : points.filter((p) => chipOf(p.place.category) === category)), [points, category]);
  const clusters = useMemo(() => {
    const radius = (step >= 10 ? ADDRESS_PX : CLUSTER_PX) * worldPerPixel({ zoom: 2 ** step, ...size });
    const rest = clusterPoints(shown.filter((p) => p.id !== selected?.id), radius);
    const mine = points.find((p) => p.id === selected?.id);
    return mine ? [...rest, { id: mine.id, x: mine.x, z: mine.z, points: [mine] }] : rest;
  }, [shown, points, step, size, selected]);
  useEffect(() => { clustersRef.current = clusters; dirtyRef.current = true; }, [clusters]);

  // The city in view: the open card's own, else the one under the middle of the map.
  const here = selected ? cityById(cityIdOf(selected)) ?? null : center && band !== "country" ? nearestCity(center, 25)?.city ?? null : null;
  // Counted from the city's own file, as on its pin; a record near two towns counts in both.
  const hereList = useMemo(() => {
    if (!here) return [];
    const all = [...(here.id === KYIV_ID ? KYIV_CHECKED : []), ...(open.byCity[here.id] ?? [])];
    return category === "all" ? all : all.filter((p) => chipOf(p.category) === category);
  }, [here, open.byCity, category]);
  const hereCount = hereList.length;
  const hereChecked = useMemo(() => hereList.filter(isCheckedRecord).length, [hereList]);

  // ── Camera ────────────────────────────────────────────────────────────
  const scale = useCallback(() => {
    const v = viewRef.current;
    return worldPerPixel({ zoom: 1, width: v.width, height: v.height });
  }, []);

  /** The zoom at which a span of the plate (world units) fills the shorter side of the screen. */
  const zoomFor = useCallback((span: number) => {
    const v = viewRef.current;
    return clamp((scale() * Math.min(v.width, v.height)) / Math.max(span, 1e-6), MIN_ZOOM, MAX_ZOOM);
  }, [scale]);

  const settle = useCallback(() => {
    const t = targetRef.current, v = viewRef.current;
    const g = geoOfWorld(t.fx, t.fz);
    const viewKm = (worldPerPixel({ zoom: t.zoom, width: v.width, height: v.height }) * Math.hypot(v.width, v.height) * KM_PER_WORLD) / 2;
    setCenter({ latitude: g.latitude, longitude: g.longitude, viewKm });
  }, []);
  const scheduleSettle = useCallback((ms = 220) => {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(settle, ms);
  }, [settle]);

  /** Glide to a target; a far one is reached by rising until both ends are in sight, then coming down. */
  const flyTo = useCallback((goal: Partial<Target> & { fx: number; fz: number; zoom: number }) => {
    const v = viewRef.current;
    const next: Target = { yaw: targetRef.current.yaw, ...goal, zoom: clamp(goal.zoom, MIN_ZOOM, MAX_ZOOM) };
    next.fx = clamp(next.fx, -1, 1); next.fz = clamp(next.fz, -UA_DEPTH, UA_DEPTH);
    flightRef.current = null;
    if (reducedRef.current) {
      targetRef.current = next;
      Object.assign(v, { fx: next.fx, fz: next.fz, zoom: next.zoom, yaw: next.yaw });
    } else {
      const distance = Math.hypot(next.fx - v.fx, next.fz - v.fz);
      const rise = zoomFor(distance * 1.4);
      if (rise < Math.min(v.zoom, next.zoom) * 0.7) {
        targetRef.current = { fx: (v.fx + next.fx) / 2, fz: (v.fz + next.fz) / 2, zoom: rise, yaw: next.yaw };
        flightRef.current = next;
      } else targetRef.current = next;
    }
    dirtyRef.current = true;
    scheduleSettle(reducedRef.current ? 0 : 700);
  }, [zoomFor, scheduleSettle]);

  const flyToCity = useCallback((city: City, remember = false) => {
    const { x, z } = worldOf(city.center.latitude, city.center.longitude, UA_DEPTH);
    flyTo({ fx: x, fz: z, zoom: Math.max(PLACES_ZOOM + 2, zoomFor((city.radiusKm * 1.7) / KM_PER_WORLD)) });
    setSelected(null); setGroup(null);
    if (remember) saveSelectedCity(city.id);
  }, [flyTo, zoomFor]);

  const zoomAt = useCallback((factor: number, x?: number, y?: number) => {
    const v = viewRef.current, t = targetRef.current;
    flightRef.current = null;
    const nextZoom = clamp(t.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    if (x !== undefined && y !== undefined) {
      // Keep the ground under the pointer where it is.
      const before = groundAt({ ...v, ...t }, x, y);
      const after = groundAt({ ...v, ...t, zoom: nextZoom }, x, y);
      if (before && after) { t.fx += before.x - after.x; t.fz += before.z - after.z; }
    }
    t.zoom = nextZoom;
    if (nextZoom <= 1.001) { t.fx = 0; t.fz = 0; }
    t.fx = clamp(t.fx, -1, 1); t.fz = clamp(t.fz, -UA_DEPTH, UA_DEPTH);
    if (reducedRef.current) Object.assign(v, t);
    dirtyRef.current = true;
    scheduleSettle();
  }, [scheduleSettle]);

  /** Move by screen pixels (keyboard). */
  const panBy = useCallback((dx: number, dy: number) => {
    const v = viewRef.current, t = targetRef.current;
    const a = groundAt({ ...v, ...t }, v.width / 2, v.height / 2), b = groundAt({ ...v, ...t }, v.width / 2 + dx, v.height / 2 + dy);
    if (!a || !b) return;
    t.fx = clamp(t.fx + b.x - a.x, -1, 1); t.fz = clamp(t.fz + b.z - a.z, -UA_DEPTH, UA_DEPTH);
    if (reducedRef.current) Object.assign(v, t);
    dirtyRef.current = true;
    scheduleSettle();
  }, [scheduleSettle]);

  const reset = useCallback(() => {
    tiltRef.current = 0;
    flyTo({ fx: 0, fz: 0, zoom: 1, yaw: 0 });
    setSelected(null); setGroup(null); setTurned(false);
  }, [flyTo]);

  const north = useCallback(() => {
    targetRef.current.yaw = 0; tiltRef.current = 0;
    if (reducedRef.current) viewRef.current.yaw = 0;
    setTurned(false); dirtyRef.current = true;
  }, []);

  /** Open a place's card and bring it into the part of the map the card leaves free. */
  const select = useCallback((place: Place) => {
    setSelected(place); setGroup(null);
    const v = viewRef.current, t = targetRef.current;
    const { x, z } = worldOf(place.latitude, place.longitude, UA_DEPTH);
    const zoom = Math.max(t.zoom, 90);
    const wide = v.width >= 760;
    const want = wide ? { x: 400 + (v.width - 400) / 2, y: v.height / 2 } : { x: v.width / 2, y: v.height * 0.27 };
    const probe = { ...v, ...t, zoom, fx: x, fz: z };
    const a = groundAt(probe, v.width / 2, v.height / 2), b = groundAt(probe, want.x, want.y);
    flyTo(a && b ? { fx: x + a.x - b.x, fz: z + a.z - b.z, zoom } : { fx: x, fz: z, zoom });
  }, [flyTo]);

  const onMarker = useCallback((c: Cluster) => {
    if (performance.now() - dragEnded.current < 350) return;
    if (c.points.length === 1) { select(c.points[0].place); return; }
    const spread = Math.max(...c.points.map((p) => Math.hypot(p.x - c.x, p.z - c.z)));
    // Records at one address stay together however close the reader gets: list them.
    if (targetRef.current.zoom >= MAX_ZOOM * 0.7 || spread * KM_PER_WORLD < 0.02) { setGroup(c); setSelected(null); return; }
    flyTo({ fx: c.x, fz: c.z, zoom: Math.min(MAX_ZOOM, Math.max(targetRef.current.zoom * 2.6, zoomFor(spread * 3.2))) });
  }, [select, flyTo, zoomFor]);

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) { setGeo({ state: "error", message: "Цей браузер не визначає місце. Оберіть місто зі списку." }); return; }
    setGeo({ state: "asking", message: "Чекаємо на дозвіл браузера…" });
    navigator.geolocation.getCurrentPosition((pos) => {
      const point = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      youPointRef.current = uvOf(point.latitude, point.longitude);
      const found = nearestCity(point, 90);
      const { x, z } = worldOf(point.latitude, point.longitude, UA_DEPTH);
      if (Math.abs(x) > 1 || Math.abs(z) > UA_DEPTH) { setGeo({ state: "done", message: "Ви поза мапою України. Оберіть місто зі списку." }); return; }
      flyTo({ fx: x, fz: z, zoom: 170 });
      setGeo({ state: "done", message: found ? `Поруч: ${found.city.name}. Місце лишається на цьому пристрої.` : "Поруч із вами поки немає міста з нашого списку." });
    }, (error) => {
      setGeo({ state: "error", message: error.code === error.PERMISSION_DENIED
        ? "Доступ до місця не надано. Оберіть місто зі списку або наблизьте мапу."
        : "Не вдалося визначити місце. Оберіть місто зі списку." });
    }, { enableHighAccuracy: false, timeout: 12_000, maximumAge: 600_000 });
  }, [flyTo]);

  // A note from the location button steps aside after a while; a question to the browser stays.
  useEffect(() => {
    if (geo.state !== "done" && geo.state !== "error") return;
    const timer = window.setTimeout(() => setGeo({ state: "idle" }), 7000);
    return () => window.clearTimeout(timer);
  }, [geo]);

  // ── The link: ?city=, ?place=, ?category= ───────────────────────────
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromLink = cityById(params.get("city"));
    pendingCity.current = fromLink ?? null;
    pendingPlace.current = params.get("place");
    const cat = params.get("category") as PlaceCategory | null;
    if (cat && MAP_CATEGORIES.some((c) => c.id === cat)) setCategory(cat);
  }, []);
  // Without a link, the reader's own city (once it is read from this device).
  useEffect(() => {
    if (stored && !pendingCity.current && !introDone.current && !new URLSearchParams(window.location.search).get("city")) pendingCity.current = stored;
  }, [stored]);
  // The place from a link, once its city's records are in.
  useEffect(() => {
    const id = pendingPlace.current;
    if (!id) return;
    const place = places.find((p) => p.id === id);
    if (place) { pendingPlace.current = null; select(place); }
  }, [places, select]);
  // Keep the link in step with what is open, so it can be shared or reloaded.
  useEffect(() => {
    if (!introDone.current) return;
    const url = new URL(window.location.href);
    const set = (k: string, v: string | null | undefined) => (v ? url.searchParams.set(k, v) : url.searchParams.delete(k));
    set("city", here?.id);
    set("place", selected?.id);
    set("category", category === "all" ? null : category);
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [here, selected, category]);

  // ── The scene ───────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current, stage = stageRef.current, atlas = atlasRef.current;
    if (!canvas || !stage || !atlas || !relief) return;
    reducedRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let scene: UkraineScene;
    // No WebGL2 (old phone, blocked GPU): the printed plate, the city list and search keep working.
    try { scene = new UkraineScene(canvas, relief); } catch { setMode("flat"); return; }
    sceneRef.current = scene;
    const tiles = new TileCache(scene.context, () => { dirtyRef.current = true; });
    const pilot = { ...KYIV.center, radiusKm: PILOT_RADIUS_KM };
    scene.paint(readPalette(), pilot);
    const view = viewRef.current;
    const resize = () => {
      const r = stage.getBoundingClientRect();
      view.width = r.width; view.height = r.height;
      setSize({ width: Math.round(r.width), height: Math.round(r.height) });
      dirtyRef.current = true;
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(stage);
    const themeObserver = new MutationObserver(() => { scene.paint(readPalette(), pilot); dirtyRef.current = true; });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const layout = new CityPinLayout(pinRefs.current, cityUv);
    layout.measure();
    document.fonts?.ready.then(() => layout.measure(), () => {});
    const started = performance.now();
    let last = started, frameNo = 0, raf = 0, shownOnce = false;
    let lastKey = "", lastBand = "", lastStep = -1;

    const tileDraws = (alpha: number, now: number): TileDraw[] => {
      const w = view.width, h = view.height;
      const corners = [[0, 0], [w / 2, 0], [w, 0], [w, h / 2], [w, h], [w / 2, h], [0, h], [0, h / 2]]
        .map(([x, y]) => groundAt(view, x, y)).filter((p): p is { x: number; z: number } => !!p);
      const mid = groundAt(view, w / 2, h / 2), side = groundAt(view, w / 2 + 50, h / 2);
      if (corners.length < 3 || !mid || !side) return [];
      const xs = corners.map((p) => p.x), zs = corners.map((p) => p.z);
      const nw = geoOfWorld(Math.min(...xs), Math.min(...zs)), se = geoOfWorld(Math.max(...xs), Math.max(...zs));
      const metresPerPixel = (Math.hypot(side.x - mid.x, side.z - mid.z) * KM_PER_WORLD * 1000) / 50;
      const keys = tilesForView({ west: nw.longitude, east: se.longitude, north: nw.latitude, south: se.latitude }, metresPerPixel, geoOfWorld(mid.x, mid.z));
      tiles.want(keys, frameNo);
      const standIns: TileDraw[] = [], own: TileDraw[] = [];
      for (const key of keys) {
        const ready = tiles.ready(key, frameNo);
        const fade = ready ? Math.min(1, (now - ready.readyAt) / 240) : 0;
        if (ready) own.push({ texture: ready.texture, box: tileWorldBox(key), rect: [0, 0, 1], alpha: alpha * fade });
        // While a tile loads or fades in, a coarser one already here stands in under it.
        if (fade < 1) {
          const standIn = tiles.standIn(key, frameNo);
          if (standIn) standIns.push({ texture: standIn.texture, box: tileWorldBox(key), rect: subRect(key, standIn.key), alpha });
        }
        if (fade < 1) dirtyRef.current = true;
      }
      return [...standIns, ...own];
    };

    const placeMarkers = (mvp: ReturnType<UkraineScene["render"]>, on: boolean) => {
      const w = view.width, h = view.height;
      for (const c of clustersRef.current) {
        const el = markerRefs.current.get(c.id);
        if (!el) continue;
        let inView = false;
        if (on) {
          const p = screenOf(mvp, view, [c.x, 0, c.z]);
          inView = !p.behind && p.x > -30 && p.y > -30 && p.x < w + 30 && p.y < h + 30;
          if (inView) {
            el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
            el.style.zIndex = String(el.dataset.selected ? 5000 : 1000 + Math.round(p.y));
          }
        }
        const want = inView ? "false" : "true";
        if (el.dataset.hidden !== want) el.dataset.hidden = want;
      }
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min((now - last) / 1000, 0.25);
      last = now;
      frameNo++;
      const t = targetRef.current;
      const intro = reducedRef.current ? 1 : ease(Math.min((now - started) / 1400, 1));
      if (reducedRef.current) {
        Object.assign(view, { fx: t.fx, fz: t.fz, zoom: t.zoom, yaw: t.yaw });
      } else {
        view.fx = approach(view.fx, t.fx, dt, TAU * 0.9);
        view.fz = approach(view.fz, t.fz, dt, TAU * 0.9);
        view.zoom = Math.exp(approach(Math.log(view.zoom), Math.log(t.zoom), dt, TAU));
        view.yaw = approach(view.yaw, t.yaw, dt, TAU * 0.7);
        // The second leg of a long flight starts once the first has nearly arrived.
        const flight = flightRef.current;
        if (flight && Math.abs(Math.log(view.zoom / t.zoom)) < 0.12 && Math.hypot(view.fx - t.fx, view.fz - t.fz) < worldPerPixel(view) * 40) {
          targetRef.current = flight; flightRef.current = null;
        }
      }
      const flat = 1 - smooth(FLAT_FROM, FLAT_FULL, view.zoom);
      view.lift = intro * flat;
      const pitch = clamp(REST_PITCH - 0.05 * Math.log(view.zoom), 0.8, REST_PITCH) + tiltRef.current;
      view.pitch = FLAT_PITCH + (clamp(pitch, 0.62, 1.45) - FLAT_PITCH) * intro;
      if (!introDone.current && now - started > (reducedRef.current ? 0 : 900)) {
        introDone.current = true;
        const city = pendingCity.current;
        pendingCity.current = null;
        if (city) flyToCity(city);
        else settle();
      }

      const tileAlpha = smooth(TILES_FROM, TILES_FULL, view.zoom);
      const key = [view.fx, view.fz, view.zoom, view.pitch, view.yaw, view.lift, view.width, view.height].map((n) => n.toFixed(6)).join("|");
      // Still and fully covered by tiles: nothing on screen changes, so nothing is drawn.
      const idle = key === lastKey && !dirtyRef.current && tileAlpha >= 1 && tiles.pending === 0;
      if (!idle) {
        lastKey = key;
        dirtyRef.current = false;
        const mvp = scene.render(view, reducedRef.current ? 0 : now / 1000);
        if (tileAlpha > 0.004) scene.renderTiles(mvp, tileDraws(tileAlpha, now));
        const placesOn = view.zoom >= PLACES_ZOOM;
        layout.place(mvp, view, scene, null, overlayBoxes(stage, atlas), () => placesOn);
        placeMarkers(mvp, placesOn);
        const you = youRef.current, yp = youPointRef.current;
        if (you && yp) {
          const p = screenOf(mvp, view, uaWorld(yp.u, yp.v, scene.height(yp.u, yp.v) + 0.03, view.lift));
          you.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
          you.dataset.hidden = p.behind ? "true" : "false";
        }
        atlas.dataset.tiles = tileAlpha > 0.05 ? "on" : "off";
      }
      const nextBand = view.zoom >= PLACES_ZOOM ? "streets" : view.zoom >= TILES_FROM - 2 ? "region" : "country";
      if (nextBand !== lastBand) { lastBand = nextBand; setBand(nextBand); }
      const nextStep = zoomStep(t.zoom);
      if (nextStep !== lastStep) { lastStep = nextStep; setStep(nextStep); }
      if (!shownOnce) { shownOnce = true; setMode("relief"); }
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    const onVisibility = () => { if (!document.hidden && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    document.addEventListener("visibilitychange", onVisibility);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect(); themeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      tiles.dispose();
      scene.dispose();
      sceneRef.current = null;
    };
  }, [relief, cityUv, flyToCity, settle]);

  // ── Gestures ────────────────────────────────────────────────────────
  const point = (e: { clientX: number; clientY: number }) => {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const startGesture = (orbit: boolean, onControl: boolean, moved = false) => {
    const pts = [...pointers.current.values()];
    const view = { ...viewRef.current, ...targetRef.current };
    if (pts.length === 1) {
      gesture.current = { mode: orbit ? "orbit" : "pan", ground: groundAt(view, pts[0].x, pts[0].y), start: pts[0], last: pts[0], dist: 0, angle: 0, zoom: targetRef.current.zoom, moved, onControl };
    } else if (pts.length === 2) {
      const [a, b] = pts;
      gesture.current = { mode: "pinch", ground: null, start: a, last: a, dist: Math.hypot(a.x - b.x, a.y - b.y), angle: Math.atan2(b.y - a.y, b.x - a.x), zoom: targetRef.current.zoom, moved: true, onControl: false };
    }
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (mode !== "relief") return;
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 2) return;
    pointers.current.set(e.pointerId, point(e));
    startGesture(e.shiftKey || e.button === 2, !!(e.target as HTMLElement).closest("a,button"));
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!pointers.current.has(e.pointerId) || !g) return;
    const p = point(e);
    pointers.current.set(e.pointerId, p);
    const pts = [...pointers.current.values()];
    const t = targetRef.current, v = viewRef.current;
    if (!g.moved) {
      if (Math.hypot(p.x - g.start.x, p.y - g.start.y) < 5) return;
      // A drag, not a tap: from here the map follows this pointer, wherever it started.
      g.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    flightRef.current = null;
    if (g.mode === "pan" && pts.length === 1 && g.ground) {
      // The ground under the finger stays under the finger.
      const now = groundAt({ ...v, ...t }, p.x, p.y);
      if (!now) return;
      t.fx = clamp(t.fx + g.ground.x - now.x, -1, 1); t.fz = clamp(t.fz + g.ground.z - now.z, -UA_DEPTH, UA_DEPTH);
      if (reducedRef.current) Object.assign(v, t); else { v.fx = t.fx; v.fz = t.fz; }
    } else if (g.mode === "orbit" && pts.length === 1) {
      t.yaw += (p.x - g.last.x) * 0.006;
      tiltRef.current = clamp(tiltRef.current + (p.y - g.last.y) * 0.004, -0.45, 0.35);
      if (reducedRef.current) v.yaw = t.yaw;
      setTurned(true);
    } else if (g.mode === "pinch" && pts.length === 2 && g.dist > 0) {
      const [a, b] = pts;
      const d = Math.hypot(a.x - b.x, a.y - b.y), angle = Math.atan2(b.y - a.y, b.x - a.x);
      let turn = angle - g.angle;
      if (turn > Math.PI) turn -= 2 * Math.PI; else if (turn < -Math.PI) turn += 2 * Math.PI;
      // A twist turns the map only once it is clearly meant (about 12°).
      if (Math.abs(turn) > 0.21 || turned) { t.yaw -= turn; g.angle = angle; if (!turned) setTurned(true); if (reducedRef.current) v.yaw = t.yaw; }
      zoomAt((g.zoom * (d / g.dist)) / t.zoom, (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
    g.last = p;
    dirtyRef.current = true;
    scheduleSettle();
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!pointers.current.has(e.pointerId)) return;
    const wasTap = g && !g.moved && pointers.current.size === 1 && !g.onControl;
    if (g?.moved) dragEnded.current = performance.now();
    pointers.current.delete(e.pointerId);
    // The finger left after a pinch carries on as a drag, never as a tap.
    if (pointers.current.size === 0) gesture.current = null;
    else startGesture(false, false, true);
    if (!wasTap || mode !== "relief") return;
    const p = point(e);
    if (viewRef.current.zoom >= PLACES_ZOOM) { setSelected(null); setGroup(null); return; }
    // Far out, a tap on the land flies to the nearest city around that point.
    const ground = groundAt({ ...viewRef.current, ...targetRef.current }, p.x, p.y);
    if (!ground) return;
    let best: City | null = null, bestD = Infinity;
    for (const c of CITIES) {
      const { x, z } = worldOf(c.center.latitude, c.center.longitude, UA_DEPTH);
      const d = Math.hypot(x - ground.x, z - ground.z);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (best && bestD < 0.16 / Math.sqrt(viewRef.current.zoom)) flyToCity(best, true);
    else zoomAt(2, p.x, p.y);
  };

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || mode !== "relief") return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = point(e);
      const delta = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 800 : 1);
      // A trackpad pinch arrives as a wheel with ctrl held, in small steps.
      zoomAt(Math.exp(-clamp(delta, -300, 300) * (e.ctrlKey ? 0.012 : 0.0055)), p.x, p.y);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [mode, zoomAt]);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const px = e.shiftKey ? 240 : 90;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => panBy(-px, 0), ArrowRight: () => panBy(px, 0), ArrowUp: () => panBy(0, -px), ArrowDown: () => panBy(0, px),
      "+": () => zoomAt(2), "=": () => zoomAt(2), "-": () => zoomAt(0.5), "_": () => zoomAt(0.5),
    };
    const run = keys[e.key];
    if (run) { e.preventDefault(); run(); }
  };

  useEffect(() => {
    if (!selected && !group) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setSelected(null); setGroup(null); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, group]);

  const groups = citiesByStage();
  const streets = band === "streets";
  const failedHere = open.failed.length > 0;

  return (
    <div ref={atlasRef} className={styles.atlas} data-tiles="off" data-band={band} data-card={selected || group ? "open" : undefined}>
      <div
        ref={stageRef}
        className={`${pin.stage} ${styles.stage}`}
        data-mode={mode === "flat" ? "print" : mode}
        tabIndex={mode === "relief" ? 0 : -1}
        role="region"
        aria-roledescription="мапа"
        aria-label="Мапа закладів. Стрілки рухають мапу, плюс і мінус змінюють масштаб."
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={(e) => { if (mode === "relief") e.preventDefault(); }}
        onDoubleClick={(e) => { if (mode === "relief" && !(e.target as HTMLElement).closest("a,button")) { const p = point(e); zoomAt(2, p.x, p.y); } }}
      >
        <canvas ref={canvasRef} className={pin.canvas} aria-hidden="true" />
        <div
          className={`${pin.sheet} ${styles.plate}`}
          // The printed plate (before WebGL starts, or without it) keeps its proportions inside the screen.
          style={mode !== "relief" ? { aspectRatio: `${UA_ASPECT}`, width: `min(100%, calc(100cqh * ${UA_ASPECT.toFixed(4)}))`, height: "auto" } : undefined}
        >
          <svg className={pin.print} viewBox={`0 0 ${SVG_W} ${SVG_H}`} aria-hidden="true" focusable="false">
            <rect x="6" y="6" width={SVG_W - 12} height={SVG_H - 12} className={pin.frame} />
            <path d={RING_PATH} className={pin.land} />
            {(() => { const { u, v } = uvOf(KYIV.center.latitude, KYIV.center.longitude); return <circle cx={u * SVG_W} cy={v * SVG_H} r={(PILOT_RADIUS_KM / 111) / 19.1 * SVG_W * 1.25} className={pin.pilot} />; })()}
            {RIVER_PATHS.map((r) => <path key={r.name} d={r.d} className={pin.river} strokeWidth={0.8 + r.width * 1.6} />)}
          </svg>
          <div className={pin.pins}>
            {CITIES.map((c) => {
              const { u, v } = cityUv.get(c.id)!;
              const total = cityTotal(c.id);
              return (
                <a
                  key={c.id}
                  ref={(el) => { pinRefs.current[c.id] = el; }}
                  href={`/nearby?city=${c.id}`}
                  className={pin.pin}
                  data-stage={c.stage}
                  data-mine={stored?.id === c.id || undefined}
                  style={mode !== "relief" ? { left: `${u * 100}%`, top: `${v * 100}%` } : undefined}
                  aria-label={`${c.name}: ${total} ${plural(total, "заклад", "заклади", "закладів")} на мапі`}
                  onClick={(e) => {
                    if (mode !== "relief") return;
                    e.preventDefault();
                    if (performance.now() - dragEnded.current > 350) flyToCity(c, true);
                  }}
                >
                  <span className={pin.dot} aria-hidden="true" />
                  <span className={pin.label} aria-hidden="true" data-pin-label>{c.name}<span className={styles.pinCount}>{total}</span></span>
                </a>
              );
            })}
            {clusters.map((c) => {
              const one = c.points.length === 1 ? c.points[0] : null;
              return (
                <button
                  key={c.id}
                  ref={(el) => { if (el) markerRefs.current.set(c.id, el); else markerRefs.current.delete(c.id); }}
                  type="button"
                  className={styles.marker}
                  data-hidden="true"
                  data-kind={one ? "place" : "group"}
                  data-cat={one ? chipOf(one.place.category) : undefined}
                  data-checked={(one ? one.checked : c.points.some((p) => p.checked)) || undefined}
                  data-selected={one && one.id === selected?.id ? "true" : undefined}
                  data-size={one ? undefined : c.points.length >= 100 ? "l" : c.points.length >= 10 ? "m" : "s"}
                  aria-label={markerLabel(c, shortOf)}
                  aria-pressed={one ? one.id === selected?.id : undefined}
                  onClick={() => onMarker(c)}
                >
                  {one ? <Glyph category={one.place.category} /> : <span>{c.points.length}</span>}
                  {one && one.id === selected?.id && <span className={styles.markerName} aria-hidden="true">{one.place.name}</span>}
                </button>
              );
            })}
            <span ref={youRef} className={pin.you} data-hidden="true" aria-hidden="true">Ви тут</span>
          </div>
        </div>
      </div>

      {/* What floats over the map. */}
      <div className={styles.top} data-map-overlay>
        <label className={styles.cityPick}>
          <span className="sr-only">Місто</span>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></svg>
          <select
            value={here?.id ?? ""}
            onChange={(e) => { const c = cityById(e.target.value); if (c) flyToCity(c, true); else reset(); }}
          >
            <option value="">{streets ? "Оберіть місто" : "Уся Україна"}</option>
            {groups.map(({ stage, cities }) => (
              <optgroup key={stage} label={STAGE_LABELS[stage]}>
                {cities.map((c) => <option key={c.id} value={c.id}>{c.name} · {cityTotal(c.id)}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        {streets && (
          <div className={styles.chips} role="group" aria-label="Що показати">
            <button type="button" aria-pressed={category === "all"} onClick={() => setCategory("all")}>Усі <small>{points.length}</small></button>
            {MAP_CATEGORIES.filter((c) => counts.get(c.id)).map((c) => (
              <button key={c.id} type="button" aria-pressed={category === c.id} data-cat={c.id} onClick={() => setCategory(category === c.id ? "all" : c.id)}>
                {c.label} <small>{counts.get(c.id)}</small>
              </button>
            ))}
          </div>
        )}
      </div>

      {mode === "relief" && (
        <div className={styles.controls} data-map-overlay>
          <button type="button" aria-label="Наблизити" onClick={() => zoomAt(2)}>+</button>
          <button type="button" aria-label="Віддалити" onClick={() => zoomAt(0.5)}>−</button>
          <button type="button" aria-label="Де я? Визначити місце" onClick={locate} disabled={geo.state === "asking"}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="2" fill="currentColor" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" /></svg>
          </button>
          {turned && (
            <button type="button" aria-label="Повернути північ угору" onClick={north}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="m12 3 4 9h-8Z" fill="currentColor" /><path d="m8 12 4 9 4-9" /></svg>
            </button>
          )}
          {band !== "country" && (
            <button type="button" aria-label="Уся Україна" onClick={reset}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
            </button>
          )}
        </div>
      )}

      <div className={styles.bottom}>
      {geo.message && <p className={styles.toast} role="status" data-map-overlay>{geo.message}</p>}

      {selected ? (
        <aside className={styles.sheet} aria-label={`Заклад: ${selected.name}`} data-map-overlay>
          <div className={styles.sheetHead}>
            <p>{shortOf(selected.category)}{cityById(cityIdOf(selected)) ? ` · ${cityById(cityIdOf(selected))!.name}` : ""}</p>
            <button type="button" className={styles.close} onClick={() => setSelected(null)} aria-label="Закрити картку">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
          <PlaceCard place={{ ...selected, distanceMeters: null }} publicSlug={CHECKED_IDS.has(selected.id) ? selected.slug : null} />
        </aside>
      ) : group ? (
        <aside className={styles.sheet} aria-label="Заклади за однією адресою" data-map-overlay>
          <div className={styles.sheetHead}>
            <p className={styles.sheetTitle}>{group.points.length} {plural(group.points.length, "заклад", "заклади", "закладів")} за однією адресою</p>
            <button type="button" className={styles.close} onClick={() => setGroup(null)} aria-label="Закрити список">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </div>
          <ul className={styles.groupList}>
            {group.points.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => select(p.place)} data-checked={p.checked || undefined}>
                  <span className={styles.groupGlyph}><Glyph category={p.place.category} /></span>
                  <span><strong>{p.place.name}</strong><small>{shortOf(p.place.category)} · {p.checked ? "перевірений" : "не перевірений"}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </aside>
      ) : streets ? (
        <div className={styles.bar} data-map-overlay aria-live="polite">
          <div className={styles.barText}>
            {here ? (
              <p>
                <strong>{here.name}</strong> · {hereCount} {plural(hereCount, "заклад", "заклади", "закладів")}
                {hereChecked > 0 && <> · {hereChecked} перевірених</>}
                {open.loading && <> · завантажуємо…</>}
              </p>
            ) : <p>{open.loading ? "Завантажуємо заклади…" : "Тут поки немає закладів із нашого списку міст."}</p>}
            <p className={styles.legend}>
              <span className={styles.key} data-checked="true" aria-hidden="true" /> перевірені
              <span className={styles.key} aria-hidden="true" /> з відкритих даних — телефонуйте перед виїздом
            </p>
            {failedHere && <p className={styles.legend}>Частина закладів не завантажилась. Перевірте зв’язок і посуньте мапу.</p>}
          </div>
          {here && <Link className={styles.list} href={`/nearby?city=${here.id}${category === "all" ? "" : `&category=${category}`}`}>Списком</Link>}
        </div>
      ) : (
        <div className={styles.bar} data-map-overlay>
          <div className={styles.barText}>
            <p>{mode === "flat"
              ? "Тривимірна мапа не працює в цьому браузері. Оберіть місто — заклади відкриються списком."
              : here ? <><strong>{here.name}</strong> · наблизьте ще, щоб побачити заклади</>
              : <>Оберіть місто вгорі або торкніться його на мапі. <span className={styles.forMouse}>Коліщатко наближає, перетягування рухає мапу.</span><span className={styles.forTouch}>Двома пальцями — наблизити.</span></>}</p>
            {here && mode !== "flat" && <p className={styles.legend}>{STAGE_NOTES[here.stage]}</p>}
          </div>
          {mode === "flat"
            ? <Link className={styles.list} href="/cities?next=/nearby">Обрати місто</Link>
            : here ? <button type="button" className={styles.list} onClick={() => flyToCity(here, true)}>Наблизити</button>
            : stored && <button type="button" className={styles.list} onClick={() => flyToCity(stored)}>{stored.name}</button>}
        </div>
      )}

      <p className={styles.credit} data-map-overlay>
        <span className={styles.creditFar}>Схема рельєфу · межа © OpenStreetMap</span>
        <a className={styles.creditNear} href={TILE_ATTRIBUTION_URL} target="_blank" rel="noopener noreferrer">© OpenStreetMap</a>
      </p>
      </div>
    </div>
  );
}
