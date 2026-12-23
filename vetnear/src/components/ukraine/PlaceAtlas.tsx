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
import { preferLightAtlas } from "@/components/atlasDevice";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AtlasGlyph } from "@/components/icons/AtlasGlyphs";
import { glyphOf } from "@/components/icons/ServiceIcons";
import { PlaceCard } from "@/components/PlaceCard";
import { CITIES, cityById, cityIdOf, citiesByStage, KYIV, KYIV_ID, nearestCity, STAGE_LABELS, STAGE_NOTES, type City } from "@/lib/cities";
import { OPEN_COVERAGE } from "@/lib/cities/openSnapshot";
import { saveSelectedCity, useOpenPlaces, useSelectedCity, readSelectedCity } from "@/lib/cities/selection";
import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { PLACES } from "@/lib/data/places";
import { askPosition, locationAllowed, readReaderPoint, saveReaderPoint } from "@/lib/geo/readerPoint";
import { UA_ASPECT, UA_RING, UA_RIVERS, uvOf } from "@/lib/geo/ukraine";
import type { Place, PlaceCategory } from "@/lib/types";
import { CityPinLayout, overlayBoxes } from "./cityPins";
import { chipOf, citiesInView, cityList, featurePoints, formatDistance, isCheckedRecord, MAP_CATEGORIES, markerLabel, markersOf, nearestPlaces, plural, ringKm, spreadPoints, toPoints, worldOf, zoomStep, type Cluster, type Marker } from "./placeLayer";
import { geoOfWorld, subRect, TILE_ATTRIBUTION_URL, TileCache, tilesForView, tileWorldBox } from "./tiles";
import { groundAt, readPalette, screenOf, uaWorld, UkraineScene, UA_DEPTH, worldPerPixel, type TileDraw, type UaView } from "./ukraineScene";
import pin from "./UkraineCityMap.module.css";
import styles from "./PlaceAtlas.module.css";

import { CameraControls } from "./CameraControls";
import { MapFilter } from "./MapFilter";
import { DistrictSpread } from "../DistrictSpread";
import { DEFAULT_TILT, DEGREE, MAX_TILT, bearingOf, nearestNorth, pitchAt, reliefAt } from "./atlasCamera";
import { ALL_DAY_NOT_FROM_OPEN_MAP, NO_MAP_TOGGLES, passesQuickToggles } from "@/lib/places/quickToggles";
import { easeFlight, planFlight, type Flight } from "./flight";

const FLAT_PITCH = pitchAt(0);
const MIN_ZOOM = 1;
const MAX_ZOOM = 1400;
/** From here the records of the cities in view are on the map, and the city pins step aside. */
const PLACES_ZOOM = 14;
/** Street tiles fade in over this range; the relief flattens a little earlier, so markers sit on the streets. */
const TILES_FROM = 9;
const TILES_FULL = 15;

/** Markers closer than this on screen gather into one (at the start of a zoom step; up to twice as far by its end). */
const CLUSTER_PX = 52;
/** Close to the street, only records a few metres apart still gather: those at one address. */
const ADDRESS_PX = 24;
/** Two full pins never stand closer than this on screen (1.68). */
const PIN_GAP_PX = 46;
/** With this few records in view there is no crowd: every one of them is a full pin. */
const SPARSE = 12;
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
const KYIV_CHECKED_COUNT = KYIV_CHECKED.filter(isCheckedRecord).length;
/** What a city row in the list can honestly say about its records. */
function cityRowNote(city: City): string {
  if (city.stage === "pilot") return `${KYIV_CHECKED_COUNT} перевірених`;
  return city.stage === "pilot_region" ? "відкриті дані · обдзвонюємо" : "відкриті дані";
}
const SHORT = new Map(MAP_CATEGORIES.map((c) => [c.id, c.short]));
const shortOf = (c: PlaceCategory) => SHORT.get(chipOf(c)) ?? "Заклад";

/** One tap from the whole country: the reader's own city first, then the largest. */
const QUICK_CITY_IDS = ["kyiv", "lviv", "kharkiv", "odesa", "dnipro"];
/** Words for a plain Google Maps search. It is only a link out: no Google data is shown on this map. */
const MAPS_QUERY: Record<string, string> = {
  all: "ветклініка", veterinary_clinic: "ветклініка", vet_pharmacy: "ветаптека", grooming: "грумінг для тварин",
  pet_store: "зоомагазин", pet_boarding: "перетримка тварин", shelter: "притулок для тварин",
};
const mapsSearch = (city: City, category: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${MAPS_QUERY[category] ?? MAPS_QUERY.all} ${city.name}`)}`;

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

const Glyph = ({ category }: { category: PlaceCategory }) => <AtlasGlyph name={glyphOf(chipOf(category))} />;

/** Where the reader is: measured now, or the point they chose or shared earlier on this device. */
type Reader = { latitude: number; longitude: number; live: boolean };

const PILOT = { ...KYIV.center, radiusKm: PILOT_RADIUS_KM };

export function PlaceAtlas() {
  const router = useRouter();
  const [stored] = useSelectedCity();
  const atlasRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pinRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const markerRefs = useRef(new Map<string, HTMLButtonElement>());
  const youRef = useRef<HTMLSpanElement>(null);
  const ringRef = useRef<SVGPathElement>(null);
  const ringLabelRef = useRef<HTMLSpanElement>(null);
  const [scene, setScene] = useState<UkraineScene | null>(null);
  const viewRef = useRef<UaView>({ pitch: FLAT_PITCH, yaw: 0, fx: 0, fz: 0, zoom: 1, lift: 0, width: 1, height: 1 });
  const targetRef = useRef<Target>({ fx: 0, fz: 0, zoom: 1, yaw: 0 });
  const tiltRef = useRef(DEFAULT_TILT);
  const [tilt, setTilt] = useState(DEFAULT_TILT);
  const [districts, setDistricts] = useState(false);
  const dial = useRef<HTMLButtonElement>(null);
  const [noStreets, setNoStreets] = useState(false);
  const [lost, setLost] = useState(false);
  const [linkedCity, setLinkedCity] = useState<City | null>(null);
  /** A camera flight under way (1.66): one arc, interrupted by any touch, wheel or key. */
  const flightRef = useRef<{ plan: Flight; startedAt: number } | null>(null);
  const reducedRef = useRef(false);
  const dirtyRef = useRef(true);
  const clustersRef = useRef<Marker[]>([]);
  const youPointRef = useRef<{ u: number; v: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture | null>(null);
  const settleTimer = useRef(0);
  /** When the last drag ended: a click that follows it is the end of the drag, not a choice. */
  const dragEnded = useRef(0);
  const introDone = useRef(false);
  const pendingCity = useRef<City | null>(null);
  const pendingPlace = useRef<string | null>(null);
  /** The reader's point to open the map at, and whether to frame their nearest places once those are loaded. */
  const pendingReader = useRef<Reader | null>(null);
  const fitReader = useRef(false);
  /** The reader has moved the map: from then on it never moves by itself. */
  const touched = useRef(false);
  const focusRef = useRef<{ x: number; z: number; viewKm: number } | null>(null);
  const cityUv = useMemo(() => new Map(CITIES.map((c) => [c.id, uvOf(c.center.latitude, c.center.longitude)])), []);

  const [mode, setMode] = useState<"print" | "relief" | "flat">("print");
  const [step, setStep] = useState(0);
  const [band, setBand] = useState<"country" | "region" | "streets">("country");
  const [size, setSize] = useState({ width: 1, height: 1 });
  const [center, setCenter] = useState<{ latitude: number; longitude: number; viewKm: number } | null>(null);
  const [category, setCategory] = useState<PlaceCategory | "all">("all");
  // 1.67: quick toggles over the map; what each one admits is decided in lib/places/quickToggles.
  const [only, setOnly] = useState(NO_MAP_TOGGLES);
  const anyOnly = only.checked || only.phone || only.allDay;
  const passes = useCallback((p: Place) => (!only.checked || isCheckedRecord(p)) && passesQuickToggles(p, only), [only]);
  const [selected, setSelected] = useState<Place | null>(null);
  const [group, setGroup] = useState<Cluster | null>(null);
  const [turned, setTurned] = useState(false);
  const [geo, setGeo] = useState<{ state: "idle" | "asking" | "done" | "error"; message?: string }>({ state: "idle" });
  // 1.62: the list on the map, and where the reader is once they share it (it never leaves this page).
  const [listOpen, setListOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [you, setYou] = useState<Reader | null>(null);
  /** The part of the map the pins are chosen for: follows the reader's pan in strides, not pixel by pixel. */
  const [focus, setFocus] = useState<{ x: number; z: number; viewKm: number } | null>(null);
  const listButton = useRef<HTMLButtonElement>(null);
  const listInput = useRef<HTMLInputElement>(null);
  const refocusList = useRef(false);

  // Which cities' records to load: those whose circle reaches into the view, once the reader is close.
  const loadIds = useMemo(() => {
    if (!center || band === "country") return [];
    return citiesInView(center, center.viewKm).slice(0, 8).map((c) => c.id);
  }, [center, band]);
  const open = useOpenPlaces(loadIds);
  const places = useMemo(() => [...(loadIds.includes(KYIV_ID) ? KYIV_CHECKED : []), ...open.places], [loadIds, open.places]);
  const points = useMemo(() => toPoints(places, UA_DEPTH), [places]);
  const shown = useMemo(() => points.filter((p) => (category === "all" || chipOf(p.place.category) === category) && passes(p.place)), [points, category, passes]);
  const youAt = useMemo(() => (you ? worldOf(you.latitude, you.longitude, UA_DEPTH) : null), [you]);
  /** The reader stands in the part of the map in view: the pins are the places nearest to them. */
  const aroundYou = !!youAt && !!focus && band === "streets" && Math.hypot(youAt.x - focus.x, youAt.z - focus.z) * KM_PER_WORLD <= focus.viewKm * 1.1;
  const unit = worldPerPixel({ zoom: 2 ** step, ...size });
  const featured = useMemo(() => {
    const from = aroundYou ? youAt : focus;
    if (!from || !focus) return [];
    const inView = shown.filter((p) => Math.hypot(p.x - focus.x, p.z - focus.z) * KM_PER_WORLD <= focus.viewKm);
    // A view nobody stands in: pins spread over it, and none is cut by the edge of the screen.
    const clear = aroundYou ? inView : inView.filter((p) => Math.abs(p.x - focus.x) <= (size.width / 2 - 64) * unit);
    return (aroundYou ? featurePoints : spreadPoints)(clear.length ? clear : inView, from, PIN_GAP_PX * unit, category === "all", inView.length <= SPARSE ? SPARSE : undefined);
  }, [shown, focus, youAt, aroundYou, unit, category, size.width]);
  const clusters = useMemo(() => {
    // Dots a little beyond the edges only: enough for the next pan, not the whole city's buttons.
    const around = focus ? shown.filter((p) => Math.hypot(p.x - focus.x, p.z - focus.z) * KM_PER_WORLD <= focus.viewKm * 2.2) : shown;
    return markersOf(points, around, new Set([...featured.map((p) => p.id), selected?.id ?? ""]), (step >= 10 ? ADDRESS_PX : CLUSTER_PX) * unit);
  }, [shown, points, focus, featured, step, unit, selected]);
  useEffect(() => { clustersRef.current = clusters; dirtyRef.current = true; }, [clusters]);

  // The city in view: the open card's own, else the one under the middle of the map.
  const here = selected ? cityById(cityIdOf(selected)) ?? null : center && band !== "country" ? nearestCity(center, 25)?.city ?? null : null;
  // Counted from the city's own file, as on its pin; a record near two towns counts in both.
  const hereAll = useMemo(() => (here ? [...(here.id === KYIV_ID ? KYIV_CHECKED : []), ...(open.byCity[here.id] ?? [])].filter(passes) : []), [here, open.byCity, passes]);
  const hereList = useMemo(() => (category === "all" ? hereAll : hereAll.filter((p) => chipOf(p.category) === category)), [hereAll, category]);
  const hereCount = hereList.length;
  const hereChecked = useMemo(() => hereList.filter(isCheckedRecord).length, [hereList]);
  // The chips count what the bar, the list and the search page count: the city in view
  // (1.62; they used to count every town loaded around it, so the numbers disagreed).
  const counts = useMemo(() => {
    const out = new Map<PlaceCategory, number>();
    for (const p of here ? hereAll : points.map((pt) => pt.place).filter(passes)) out.set(chipOf(p.category), (out.get(chipOf(p.category)) ?? 0) + 1);
    return out;
  }, [here, hereAll, points, passes]);
  const countAll = here ? hereAll.length : points.filter((pt) => passes(pt.place)).length;

  // The list on the map: the city's records nearest the reader (or the middle of the map), or the cities.
  const listMode: "places" | "cities" = band === "streets" && here ? "places" : "cities";
  const fromLat = you?.latitude ?? center?.latitude ?? here?.center.latitude ?? KYIV.center.latitude;
  const fromLng = you?.longitude ?? center?.longitude ?? here?.center.longitude ?? KYIV.center.longitude;
  const nearby = useMemo(
    () => (listOpen && listMode === "places" ? nearestPlaces(hereList, { latitude: fromLat, longitude: fromLng }, query, 60) : null),
    [listOpen, listMode, hereList, fromLat, fromLng, query],
  );
  const cityRows = useMemo(() => (listOpen && listMode === "cities" ? cityList(query, you) : []), [listOpen, listMode, query, you]);
  // Around the reader, nearest first, one tap each: chosen by the pins' own rule but without their
  // spacing, so a place next door to another is not missed, and the row stays put while zooming.
  const strip = useMemo(
    () => (you && youAt && aroundYou ? nearestPlaces(featurePoints(shown, youAt, 0, category === "all").map((p) => p.place), you, "", 8).items : []),
    [you, youAt, aroundYou, shown, category],
  );
  const quickCities = useMemo(
    () => [...new Set([...(stored ? [stored.id] : []), ...QUICK_CITY_IDS])].slice(0, 5).map((id) => cityById(id)).filter((c): c is City => !!c),
    [stored],
  );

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
    const was = focusRef.current;
    if (!was || Math.hypot(t.fx - was.x, t.fz - was.z) * KM_PER_WORLD > was.viewKm * 0.35 || Math.abs(Math.log2(viewKm / was.viewKm)) > 0.6) {
      focusRef.current = { x: t.fx, z: t.fz, viewKm };
      setFocus(focusRef.current);
    }
  }, []);
  const scheduleSettle = useCallback((ms = 220) => {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(settle, ms);
  }, [settle]);

  /** Stop a flight where the camera is now: the reader took over. */
  const land = useCallback(() => {
    if (!flightRef.current) return;
    flightRef.current = null;
    const v = viewRef.current;
    Object.assign(targetRef.current, { fx: v.fx, fz: v.fz, zoom: v.zoom, yaw: v.yaw });
  }, []);

  /**
   * Fly to a target in one arc: up just enough to see both ends, across, and
   * down (see ./flight). The list and the card follow the destination at once.
   */
  const flyTo = useCallback((goal: Partial<Target> & { fx: number; fz: number; zoom: number }) => {
    const v = viewRef.current;
    const next: Target = { yaw: targetRef.current.yaw, ...goal, zoom: clamp(goal.zoom, MIN_ZOOM, MAX_ZOOM) };
    next.fx = clamp(next.fx, -1, 1); next.fz = clamp(next.fz, -UA_DEPTH, UA_DEPTH);
    flightRef.current = null;
    if (reducedRef.current) {
      targetRef.current = next;
      Object.assign(v, { fx: next.fx, fz: next.fz, zoom: next.zoom, yaw: next.yaw });
    } else {
      const plan = planFlight({ fx: v.fx, fz: v.fz, zoom: v.zoom, yaw: v.yaw }, next, scale() * Math.min(v.width, v.height));
      targetRef.current = { ...plan.to };
      flightRef.current = { plan, startedAt: performance.now() };
    }
    dirtyRef.current = true;
    scheduleSettle(reducedRef.current ? 0 : Math.min(flightRef.current?.plan.duration ?? 700, 900));
  }, [scale, scheduleSettle]);

  const flyToCity = useCallback((city: City, remember = false) => {
    const { x, z } = worldOf(city.center.latitude, city.center.longitude, UA_DEPTH);
    flyTo({ fx: x, fz: z, zoom: Math.max(PLACES_ZOOM + 2, zoomFor((city.radiusKm * 1.7) / KM_PER_WORLD)) });
    setSelected(null); setGroup(null);
    if (remember) saveSelectedCity(city.id);
  }, [flyTo, zoomFor]);

  const zoomAt = useCallback((factor: number, x?: number, y?: number) => {
    land();
    const v = viewRef.current, t = targetRef.current;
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
  }, [land, scheduleSettle]);

  /** Move by screen pixels (keyboard). */
  const panBy = useCallback((dx: number, dy: number) => {
    land();
    const v = viewRef.current, t = targetRef.current;
    const a = groundAt({ ...v, ...t }, v.width / 2, v.height / 2), b = groundAt({ ...v, ...t }, v.width / 2 + dx, v.height / 2 + dy);
    if (!a || !b) return;
    t.fx = clamp(t.fx + b.x - a.x, -1, 1); t.fz = clamp(t.fz + b.z - a.z, -UA_DEPTH, UA_DEPTH);
    if (reducedRef.current) Object.assign(v, t);
    dirtyRef.current = true;
    scheduleSettle();
  }, [land, scheduleSettle]);

  const changeTilt = useCallback((degrees: number) => {
    const value = Math.round(clamp(degrees, 0, MAX_TILT));
    tiltRef.current = value;
    setTilt(value);
    dirtyRef.current = true;
  }, []);

  const rotate = useCallback((degrees: number) => {
    const t = targetRef.current;
    t.yaw += degrees * DEGREE;
    if (flightRef.current) flightRef.current.plan.to.yaw = t.yaw;
    if (reducedRef.current) viewRef.current.yaw = t.yaw;
    setTurned(bearingOf(t.yaw) !== 0);
    dirtyRef.current = true;
  }, []);

  const reset = useCallback(() => {
    changeTilt(DEFAULT_TILT);
    flyTo({ fx: 0, fz: 0, zoom: 1, yaw: 0 });
    setSelected(null); setGroup(null); setTurned(false);
  }, [flyTo, changeTilt]);

  const north = useCallback(() => {
    const yaw = nearestNorth(targetRef.current.yaw);
    targetRef.current.yaw = yaw;
    if (flightRef.current) flightRef.current.plan.to.yaw = yaw;
    if (reducedRef.current) viewRef.current.yaw = yaw;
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

  /** Bring the map to the reader; their nearest places are framed as soon as they are loaded. */
  const goToReader = useCallback((point: Reader): boolean => {
    const { x, z } = worldOf(point.latitude, point.longitude, UA_DEPTH);
    if (Math.abs(x) > 1 || Math.abs(z) > UA_DEPTH) return false;
    youPointRef.current = uvOf(point.latitude, point.longitude);
    fitReader.current = true;
    setYou(point); setSelected(null); setGroup(null);
    flyTo({ fx: x, fz: z, zoom: 170 });
    return true;
  }, [flyTo]);

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) { setGeo({ state: "error", message: "Цей браузер не визначає місце. Оберіть місто зі списку." }); return; }
    setGeo({ state: "asking", message: "Чекаємо на дозвіл браузера…" });
    askPosition((at) => {
      const point: Reader = { ...at, live: true };
      const found = nearestCity(point, 90);
      if (!goToReader(point)) { setGeo({ state: "done", message: "Ви поза мапою України. Оберіть місто зі списку." }); return; }
      saveReaderPoint({ latitude: point.latitude, longitude: point.longitude });
      setGeo({ state: "done", message: found ? "Ваше місце лишається на цьому пристрої." : "Поруч із вами поки немає міста з нашого списку." });
    }, (why) => {
      setGeo({ state: "error", message: why === "silent" ? "Браузер ще чекає на вашу відповідь. Дозвольте доступ або оберіть місто зі списку."
        : why === "denied" ? "Доступ до місця не надано. Оберіть місто зі списку або наблизьте мапу."
        : "Не вдалося визначити місце. Оберіть місто зі списку." });
    }, { enableHighAccuracy: false, maximumAge: 600_000 });
  }, [goToReader]);

  // 1.68: the map opens around the reader when it already may — the point saved on this
  // device, then a fresh one if they have allowed location before. It never asks by itself,
  // a link to another city or to a place wins, and a map the reader has moved stays put.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("place")) return;
    let alive = true;
    const linked = cityById(params.get("city"));
    const fits = (point: Reader, chosen: City | null) => {
      const city = nearestCity(point, 90)?.city;
      return !!city && (!chosen || city.id === chosen.id);
    };
    const saved = readReaderPoint();
    if (saved && fits({ ...saved, live: false }, linked ?? readSelectedCity() ?? null)) pendingReader.current = { ...saved, live: false };
    void locationAllowed().then((allowed) => {
      if (!allowed || !alive) return;
      navigator.geolocation.getCurrentPosition((pos) => {
        const point: Reader = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, live: true };
        if (!alive || touched.current || !fits(point, linked ?? null)) return;
        saveReaderPoint({ latitude: point.latitude, longitude: point.longitude });
        if (introDone.current) goToReader(point); else pendingReader.current = point;
      }, () => {}, { enableHighAccuracy: false, timeout: 8_000, maximumAge: 300_000 });
    });
    return () => { alive = false; };
  }, [goToReader]);

  // Frame the reader's nearest places: close enough to tell the streets, wide enough to hold them.
  useEffect(() => {
    if (!fitReader.current || !youAt || band !== "streets" || open.loading || !shown.length) return;
    fitReader.current = false;
    const near = featurePoints(shown, youAt, 0, category === "all").slice(0, 6);
    const km = Math.max(...near.map((p) => Math.hypot(p.x - youAt.x, p.z - youAt.z))) * KM_PER_WORLD;
    const zoom = zoomFor(clamp(km * 2.5, 1.2, 16) / KM_PER_WORLD);
    if (Math.abs(Math.log2(zoom / targetRef.current.zoom)) > 0.25) flyTo({ fx: youAt.x, fz: youAt.z, zoom });
  }, [youAt, band, open.loading, shown, category, zoomFor, flyTo]);
  const chooseCategory = useCallback((kind: PlaceCategory | "all") => {
    setCategory(kind);
    if (aroundYou) fitReader.current = true;
  }, [aroundYou]);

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
    setLinkedCity(fromLink ?? null);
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
    if (!introDone.current || mode === "flat") return;
    const url = new URL(window.location.href);
    const set = (k: string, v: string | null | undefined) => (v ? url.searchParams.set(k, v) : url.searchParams.delete(k));
    set("city", here?.id);
    set("place", selected?.id);
    set("category", category === "all" ? null : category);
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [here, selected, category, mode]);

  // ── The scene ───────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || lost) return;
    if (preferLightAtlas(navigator) || !window.WebGL2RenderingContext) {
      setMode("flat");
      return;
    }
    let alive = true, made: UkraineScene | null = null;
    // No WebGL2 (old phone, blocked GPU): the printed plate, the city list and search keep working.
    UkraineScene.prepare(canvas, 104, PILOT, () => alive).then((ready) => { made = ready; if (ready) setScene(ready); }, () => { if (alive) setMode("flat"); });
    return () => { alive = false; setScene(null); made?.dispose(); };
  }, [lost]);

  useEffect(() => {
    const canvas = canvasRef.current, stage = stageRef.current, atlas = atlasRef.current;
    if (!canvas || !stage || !atlas || !scene) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedRef.current = motion.matches;
    const onLoss = () => {
      setMode("flat");
      setLost(true);
      setSelected(null); setListOpen(false); setGroup(null);
      for (const pin of Object.values(pinRefs.current)) {
        if (!pin) continue;
        pin.removeAttribute("data-hidden");
        pin.removeAttribute("data-side");
        pin.removeAttribute("data-label");
        pin.removeAttribute("data-tiny");
      }
    };
    const updateMotion = () => {
      reducedRef.current = motion.matches;
      if (motion.matches && flightRef.current) {
        targetRef.current = { ...flightRef.current.plan.to };
        flightRef.current = null;
        settle();
      }
      dirtyRef.current = true;
    };
    canvas.addEventListener("webglcontextlost", onLoss);
    motion.addEventListener("change", updateMotion);
    const tiles = new TileCache(scene.context, () => { dirtyRef.current = true; });
    const view = viewRef.current;
    const resize = () => {
      const r = stage.getBoundingClientRect();
      view.width = r.width; view.height = r.height;
      setSize({ width: Math.round(r.width), height: Math.round(r.height) });
      dirtyRef.current = true;
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(stage);
    const themeObserver = new MutationObserver(() => { scene.paint(readPalette(), PILOT); dirtyRef.current = true; });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const layout = new CityPinLayout(pinRefs.current, cityUv);
    layout.measure();
    document.fonts?.ready.then(() => layout.measure(), () => {});
    const started = performance.now();
    let last = started, frameNo = 0, raf = 0, shownOnce = false;
    /** The opening print (1.66): from the reader's city, or Kyiv, outwards. */
    let printFrom = -1;
    const PRINT_MS = 1700;
    let lastKey = "", lastBand = "", lastStem = "", lastStep = -1, missing = false, lastWater = 0, lastRetry = 0;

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
        const fade = ready ? (reducedRef.current ? 1 : Math.min(1, (now - ready.readyAt) / 240)) : 0;
        if (ready) own.push({ texture: ready.texture, box: tileWorldBox(key), rect: [0, 0, 1], alpha: alpha * fade });
        // While a tile loads or fades in, a coarser one already here stands in under it.
        if (fade < 1) {
          const standIn = tiles.standIn(key, frameNo);
          if (standIn) standIns.push({ texture: standIn.texture, box: tileWorldBox(key), rect: subRect(key, standIn.key), alpha });
        }
        if (ready && fade < 1) dirtyRef.current = true;
      }
      const nextMissing = keys.length > 0 && tiles.pending === 0 && own.length < keys.length;
      if (missing !== nextMissing) { missing = nextMissing; setNoStreets(missing); }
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
            // The position goes in `translate`, so the marker's own `scale` (hover, choice)
            // grows it where it stands instead of pushing it away from the corner (1.66).
            el.style.translate = `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`;
            el.style.zIndex = String(el.dataset.selected ? 5000 : 1000 + Math.round(p.y));
            // A marker comes onto the map once, settling on its point; those nearer the
            // middle of the view first, so a city's places spread out from where the reader looks.
            if (!el.dataset.enter && !reducedRef.current) {
              const delay = Math.min(Math.hypot(p.x - w / 2, p.y - h / 2) * 0.55, 320);
              el.style.setProperty("--enter-delay", `${Math.round(delay)}ms`);
              el.dataset.enter = "";
            }
          }
        } else if (el.dataset.enter !== undefined) {
          // Back above the streets: the next time they show, they settle again.
          delete el.dataset.enter;
        }
        const want = inView ? "false" : "true";
        if (el.dataset.hidden !== want) el.dataset.hidden = want;
      }
    };

    const frame = (now: number) => {
      raf = 0;
      if (atlas.querySelector("dialog[open]")) {
        if (!document.hidden) raf = requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.25);
      last = now;
      frameNo++;
      const t = targetRef.current;
      const intro = reducedRef.current ? 1 : ease(Math.min((now - started) / 740, 1));
      if (printFrom < 0) {
        printFrom = now;
        const origin = cityUv.get((pendingCity.current ?? KYIV).id);
        if (origin && !reducedRef.current) {
          scene.printFrom(origin.u, origin.v);
          // Each city is stamped as the print reaches it (the inverse of the easing below).
          const reach = scene.revealMax;
          for (const [id, el] of Object.entries(pinRefs.current)) {
            const at = cityUv.get(id);
            if (!el || !at) continue;
            const r = Math.min(Math.hypot(at.u - origin.u, (at.v - origin.v) * UA_DEPTH) / reach, 1);
            el.style.setProperty("--stamp-delay", `${Math.round(PRINT_MS * (1 - Math.sqrt(1 - r)))}ms`);
            el.dataset.stamp = "";
          }
        }
      }
      // The radius grows at an easing pace: quick around the city, slower as the ring widens.
      const pp = Math.min((now - printFrom) / PRINT_MS, 1);
      const printed = reducedRef.current ? 1 : 1 - (1 - pp) * (1 - pp);
      if (scene.reveal !== printed) { scene.reveal = printed; dirtyRef.current = true; }
      const flight = flightRef.current;
      if (reducedRef.current) {
        Object.assign(view, { fx: t.fx, fz: t.fz, zoom: t.zoom, yaw: t.yaw });
      } else if (flight) {
        // On the arc: the camera is wherever the flight says, frame by frame.
        const p = Math.min((now - flight.startedAt) / flight.plan.duration, 1);
        Object.assign(view, flight.plan.at(easeFlight(p)));
        if (p >= 1) { flightRef.current = null; Object.assign(t, flight.plan.to); settle(); }
        dirtyRef.current = true;
      } else {
        view.fx = approach(view.fx, t.fx, dt, TAU * 0.9);
        view.fz = approach(view.fz, t.fz, dt, TAU * 0.9);
        view.zoom = Math.exp(approach(Math.log(view.zoom), Math.log(t.zoom), dt, TAU));
        view.yaw = approach(view.yaw, t.yaw, dt, TAU * 0.7);
      }
      const goal = pitchAt(tiltRef.current);
      view.pitch = reducedRef.current ? goal : approach(view.pitch, goal, dt, .105);
      if (Math.abs(goal - view.pitch) < .0003) view.pitch = goal;
      const degrees = (Math.PI / 2 - view.pitch) / DEGREE;
      view.lift = intro * reliefAt(view.zoom, degrees < .01 ? 0 : degrees);
      if (!introDone.current && (pendingReader.current || pendingCity.current || reducedRef.current || now - started > 600)) {
        introDone.current = true;
        const city = pendingCity.current, reader = pendingReader.current;
        pendingCity.current = null; pendingReader.current = null;
        if (reader && goToReader(reader)) { /* flying to the reader */ }
        else if (city) flyToCity(city);
        else settle();
      }

      const tileAlpha = smooth(TILES_FROM, TILES_FULL, view.zoom);
      const key = [view.fx, view.fz, view.zoom, view.pitch, view.yaw, view.lift, view.width, view.height].map((n) => n.toFixed(6)).join("|");
      // Still and fully covered by tiles: nothing on screen changes, so nothing is drawn.
      const idle = key === lastKey && !dirtyRef.current &&
        (tileAlpha >= 1 || reducedRef.current || now - lastWater < 66);
      const retry = missing && tileAlpha > .05 && now - lastRetry > 31000;
      if (retry) lastRetry = now;
      if (!idle || retry) {
        lastKey = key;
        lastWater = now;
        dial.current?.style.setProperty("--bearing", `${view.yaw}rad`);
        dirtyRef.current = false;
        const mvp = scene.render(view, reducedRef.current ? 0 : now / 1000);
        if (tileAlpha > 0.004) scene.renderTiles(mvp, tileDraws(tileAlpha, now));
        const placesOn = view.zoom >= PLACES_ZOOM;
        layout.place(mvp, view, scene, null, overlayBoxes(stage, atlas), () => placesOn);
        placeMarkers(mvp, placesOn);
        const you = youRef.current, yp = youPointRef.current;
        if (you && yp) {
          const p = screenOf(mvp, view, uaWorld(yp.u, yp.v, scene.height(yp.u, yp.v) + 0.03, view.lift));
          you.style.translate = `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`;
          you.dataset.hidden = p.behind ? "true" : "false";
        }
        // A ring on the ground around the reader, one round distance wide: it lies in the
        // map's own perspective, so it turns and tilts with it and gives the pins a scale.
        const ring = ringRef.current, ringLabel = ringLabelRef.current;
        if (ring && ringLabel) {
          const show = !!yp && placesOn;
          ring.style.display = ringLabel.style.display = show ? "" : "none";
          if (show) {
            const cx = (yp.u - 0.5) * 2, cz = (yp.v - 0.5) * 2 * UA_DEPTH;
            const km = ringKm(worldPerPixel(view) * KM_PER_WORLD * Math.min(view.width, view.height) * 0.4);
            const at = (a: number) => screenOf(mvp, view, [cx + (Math.cos(a) * km) / KM_PER_WORLD, 0, cz + (Math.sin(a) * km) / KM_PER_WORLD]);
            let d = "", top = { x: 0, y: Infinity }, behind = false;
            for (let i = 0; i < 48; i++) {
              const q = at((i / 48) * Math.PI * 2);
              behind ||= q.behind;
              if (q.y < top.y) top = q;
              d += `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
            }
            if (behind) ring.style.display = ringLabel.style.display = "none";
            else {
              ring.setAttribute("d", `${d}Z`);
              ringLabel.style.translate = `${top.x.toFixed(1)}px ${top.y.toFixed(1)}px`;
              const text = formatDistance(km);
              if (ringLabel.textContent !== text) ringLabel.textContent = text;
            }
          }
        }
        // Pins stand up with the plate and lie down on a flat map.
        const stem = `${Math.round(5 + Math.max(0, degrees) * 0.42)}px`;
        if (stem !== lastStem) { lastStem = stem; stage.style.setProperty("--stem", stem); }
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
      canvas.removeEventListener("webglcontextlost", onLoss);
      motion.removeEventListener("change", updateMotion);
      window.clearTimeout(settleTimer.current);
      tiles.dispose();
    };
  }, [cityUv, flyToCity, goToReader, settle, scene]);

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
    touched.current = true; fitReader.current = false;
    // A touch stops a flight where it is, as a hand stops a turning globe.
    land();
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
    land();
    if (g.mode === "pan" && pts.length === 1 && g.ground) {
      // The ground under the finger stays under the finger.
      const now = groundAt({ ...v, ...t }, p.x, p.y);
      if (!now) return;
      t.fx = clamp(t.fx + g.ground.x - now.x, -1, 1); t.fz = clamp(t.fz + g.ground.z - now.z, -UA_DEPTH, UA_DEPTH);
      if (reducedRef.current) Object.assign(v, t); else { v.fx = t.fx; v.fz = t.fz; }
    } else if (g.mode === "orbit" && pts.length === 1) {
      t.yaw += (p.x - g.last.x) * 0.006;
      tiltRef.current = clamp(tiltRef.current - (p.y - g.last.y) * .24, 0, MAX_TILT);
      setTilt(Math.round(tiltRef.current));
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
    if (!wasTap || mode !== "relief" || e.type === "pointercancel") return;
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
      touched.current = true; fitReader.current = false;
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
    if (e.altKey) {
      keys.ArrowLeft = () => rotate(-15); keys.ArrowRight = () => rotate(15);
      keys.ArrowUp = () => changeTilt(tilt - 5); keys.ArrowDown = () => changeTilt(tilt + 5);
    }
    const run = keys[e.key];
    if (run) { e.preventDefault(); touched.current = true; fitReader.current = false; run(); }
  };

  useEffect(() => {
    if (!selected && !group && !listOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (selected || group) { setSelected(null); setGroup(null); return; }
      // Escape in a filled search field first empties it (the browser does that); the next one closes the list.
      if (e.target === listInput.current && listInput.current?.value) return;
      refocusList.current = true;
      setListOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, group, listOpen]);
  // A new kind of list starts with an empty search.
  useEffect(() => { setQuery(""); }, [listMode]);
  // With a mouse the search takes the keyboard at once; on a phone the keyboard would cover the list.
  useEffect(() => {
    if (listOpen && window.matchMedia("(pointer: fine)").matches) listInput.current?.focus();
    if (!listOpen && refocusList.current) { refocusList.current = false; listButton.current?.focus(); }
  }, [listOpen]);
  const closeList = () => { refocusList.current = true; setListOpen(false); };

  const groups = citiesByStage();
  const streets = mode === "relief" && band === "streets";
  const failedHere = open.failed.length > 0;
  const fallbackCity = here ?? linkedCity ?? stored;
  const categoryName = MAP_CATEGORIES.find(c => c.id === category)?.label;
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet || mode === "relief") return;
    return new CityPinLayout(pinRefs.current, cityUv).watchPrint(sheet, fallbackCity?.id ?? null);
  }, [mode, cityUv, fallbackCity?.id]);
  const cityListHref = (city: City) => `/nearby?city=${city.id}${category === "all" ? "" : "&category=" + category}`;
  const changeCity = (id: string) => {
    const city = cityById(id);
    touched.current = true; fitReader.current = false;
    if (!city) { reset(); return; }
    if (mode === "flat") { saveSelectedCity(id); router.push(cityListHref(city)); }
    else flyToCity(city, true);
  };

  return (
    <div ref={atlasRef} className={styles.atlas} data-tiles="off" data-band={band} data-tilt={tilt} data-card={selected || group || listOpen ? "open" : undefined}>
      <div
        ref={stageRef}
        className={`${pin.stage} ${styles.stage}`}
        data-mode={mode === "flat" ? "print" : mode}
        tabIndex={mode === "relief" ? 0 : -1}
        role="region"
        aria-roledescription="мапа"
        aria-label="Мапа закладів. Стрілки рухають мапу, плюс і мінус змінюють масштаб. Alt зі стрілками змінює поворот і нахил."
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
          ref={sheetRef}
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
                  href={cityListHref(c)}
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
            {mode === "relief" && you && <>
              <svg className={styles.ring} aria-hidden="true" focusable="false"><path ref={ringRef} /></svg>
              <span ref={ringLabelRef} className={styles.ringLabel} aria-hidden="true" />
            </>}
            {mode === "relief" && clusters.map((c) => {
              const one = c.points.length === 1 ? c.points[0] : null;
              const full = c.look === "pin";
              return (
                <button
                  key={c.id}
                  ref={(el) => { if (el) markerRefs.current.set(c.id, el); else markerRefs.current.delete(c.id); }}
                  type="button"
                  className={styles.marker}
                  data-hidden="true"
                  data-kind={full ? "place" : "dot"}
                  data-cat={one ? chipOf(one.place.category) : undefined}
                  data-checked={(one ? one.checked : c.points.some((p) => p.checked)) || undefined}
                  data-selected={one && one.id === selected?.id ? "true" : undefined}
                  data-size={full ? undefined : c.points.length >= 40 ? "l" : c.points.length >= 6 ? "m" : "s"}
                  aria-label={markerLabel(c, shortOf)}
                  aria-pressed={one ? one.id === selected?.id : undefined}
                  onClick={() => onMarker(c)}
                >
                  {one && full && <span className={styles.head}><Glyph category={one.place.category} /></span>}
                  <span className={styles.markerName} aria-hidden="true">{one ? one.place.name : `${c.points.length} ${plural(c.points.length, "заклад", "заклади", "закладів")}`}</span>
                  {full && <span className={styles.markerRing} aria-hidden="true" />}
                </button>
              );
            })}
            <span ref={youRef} className={`${pin.you} ${styles.you}`} data-hidden="true" aria-hidden="true">{you && !you.live ? "Ваша точка" : "Ви тут"}</span>
          </div>
        </div>
      </div>

      {/* What floats over the map. */}
      <div className={styles.top} data-map-overlay>
        <div className={styles.placeRow}>
        <label className={styles.cityPick}>
          <span className="sr-only">Місто</span>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></svg>
          <select aria-label="Місто"
            value={mode === "flat" ? fallbackCity?.id ?? "" : here?.id ?? ""}
            onChange={(e) => changeCity(e.target.value)}
          >
            <option value="">{streets ? "Оберіть місто" : "Уся Україна"}</option>
            {groups.map(({ stage, cities }) => (
              <optgroup key={stage} label={STAGE_LABELS[stage]}>
                {cities.map((c) => <option key={c.id} value={c.id}>{c.name}{c.id !== here?.id && ` · ${cityTotal(c.id)}`}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        {((streets && here?.id === KYIV_ID) || (mode === "flat" && fallbackCity?.id === KYIV_ID)) && (
          <button type="button" className={styles.districts} aria-haspopup="dialog" onClick={() => setDistricts(true)}>Райони</button>
        )}
        </div>
        {streets && (
          <MapFilter category={category} counts={counts} total={countAll} only={only}
            onCategory={chooseCategory} onToggle={(key) => setOnly((was) => ({ ...was, [key]: !was[key] }))} />
        )}
      </div>

      {districts && <DistrictSpread onDismiss={() => setDistricts(false)} category={category} categoryName={categoryName} fromMap />}
      {mode === "relief" && (
        <CameraControls tilt={tilt} onTilt={changeTilt} onRotate={rotate} onNorth={north} dial={dial} />
      )}
      {mode === "relief" && (
        <div className={styles.controls} data-map-overlay>
          <button type="button" aria-label="Наблизити" onClick={() => zoomAt(2)}>+</button>
          <button type="button" aria-label="Віддалити" onClick={() => zoomAt(0.5)}>−</button>
          <button type="button" aria-label="Де я? Визначити місце" onClick={locate} disabled={geo.state === "asking"}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="2" fill="currentColor" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" /></svg>
          </button>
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
      ) : listOpen ? (
        <aside id="atlas-list" className={styles.sheet} aria-label={listMode === "places" && here ? `Заклади: ${here.name}` : "Міста"} data-map-overlay>
          <div className={`${styles.sheetHead} ${styles.listHead}`}>
            <div className={styles.listHeadRow}>
              <p className={styles.sheetTitle}>
                {listMode === "places" && here
                  ? <>{here.name} <small>{hereCount} {plural(hereCount, "заклад", "заклади", "закладів")}</small></>
                  : <>Міста <small>{CITIES.length}</small></>}
              </p>
              <button type="button" className={styles.close} onClick={closeList} aria-label="Закрити список">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>
            <label className={styles.listSearch}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
              <span className="sr-only">{listMode === "places" ? "Пошук закладу за назвою чи вулицею" : "Пошук міста"}</span>
              <input
                ref={listInput}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={listMode === "places" ? "Назва або вулиця…" : "Назва міста…"}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
              />
            </label>
          </div>
          {listMode === "places" && here && nearby ? (
            <>
              <p className={styles.listNote} aria-live="polite">
                {you ? "Найближчі до вас" : "Найближчі до середини мапи"}
                {nearby.matched > nearby.items.length ? ` · показано ${nearby.items.length} із ${nearby.matched}` : nearby.matched ? ` · ${nearby.matched}` : ""}
              </p>
              {nearby.items.length > 0 ? (
                <ul className={styles.groupList}>
                  {nearby.items.map(({ place, km, checked }) => (
                    <li key={place.id}>
                      <button type="button" onClick={() => select(place)} data-checked={checked || undefined}>
                        <span className={styles.groupGlyph}><Glyph category={place.category} /></span>
                        <span className={styles.rowText}><strong>{place.name}</strong><small>{shortOf(place.category)} · {checked ? "перевірений" : "відкриті дані"}</small></span>
                        <span className={styles.km}>{formatDistance(km)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.listEmpty}>
                  {query.trim() ? <>Нічого не знайдено за «{query.trim()}». </> : <>Тут поки немає таких закладів. </>}
                  {query.trim() && <button type="button" onClick={() => setQuery("")}>Очистити пошук</button>}
                </p>
              )}
              <div className={styles.listFoot}>
                <Link href={`/nearby?city=${here.id}${category === "all" ? "" : `&category=${category}`}${query.trim() ? `&q=${encodeURIComponent(query.trim())}` : ""}`}>
                  Відкрити в пошуку з фільтрами
                </Link>
                <a href={mapsSearch(here, category)} target="_blank" rel="noopener noreferrer">
                  Шукати ще в Google Maps<span className="sr-only"> (відкриється нова вкладка; це не наші дані)</span>
                </a>
              </div>
            </>
          ) : (
            <ul className={styles.groupList}>
              {cityRows.map(({ city, km }) => {
                const total = cityTotal(city.id);
                return (
                  <li key={city.id}>
                    <button type="button" onClick={() => { setListOpen(false); flyToCity(city, true); }} data-mine={stored?.id === city.id || undefined}>
                      <span className={styles.rowText}>
                        <strong>{city.name}</strong>
                        <small>{stored?.id === city.id ? "Ваше місто · " : ""}{total} {plural(total, "заклад", "заклади", "закладів")} · {cityRowNote(city)}</small>
                      </span>
                      {km !== null && <span className={styles.km}>{formatDistance(km)}</span>}
                    </button>
                  </li>
                );
              })}
              {cityRows.length === 0 && <li className={styles.listEmpty}>Такого міста поки немає в «Ветнір». Спробуйте іншу назву.</li>}
            </ul>
          )}
        </aside>
      ) : streets ? (
        <div className={`${styles.bar} ${styles.streetBar}`} data-map-overlay data-wait={!here || undefined} data-around={strip.length > 0 || undefined}>
          <div className={styles.barText} aria-live="polite">
            {strip.length > 0 && here ? (
              <p><strong>{you?.live ? "Поруч із вами" : "Біля вашої точки"}</strong> <span className={styles.rest}>ще {Math.max(0, hereCount - strip.length)} {here.locative}</span></p>
            ) : here ? (
              <p>
                <strong>{here.name}</strong> · {hereCount} {plural(hereCount, "заклад", "заклади", "закладів")}
                {hereChecked > 0 && <> · {hereChecked} перевірених</>}
                {open.loading && <> · завантажуємо…</>}
              </p>
            ) : <p>{open.loading || !center || center.viewKm > 60 ? "Завантажуємо заклади…" : "Тут поки немає закладів із нашого списку міст."}</p>}
          </div>
          {here && (
            <div className={styles.barActions}>
              {strip.length === 0 && (
                <button type="button" data-key="enamel" className={styles.nearMe} onClick={() => (you ? goToReader(you) : locate())} disabled={geo.state === "asking"}>
                  <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="2" fill="currentColor" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" /></svg>
                  Поруч зі мною
                </button>
              )}
              <button ref={listButton} type="button" data-key="paper" className={styles.list} onClick={() => setListOpen(true)}>Список</button>
            </div>
          )}
          {strip.length > 0 && (
            <ul key={strip[0].place.id} className={styles.strip} aria-label="Найближчі місця">
              {strip.map(({ place, km, checked }) => (
                <li key={place.id}>
                  <button type="button" onClick={() => select(place)} data-checked={checked || undefined}>
                    <span className={styles.groupGlyph}><Glyph category={place.category} /></span>
                    <span><strong>{place.name}</strong><small><b>{formatDistance(km)}</b> {checked ? "перевірений" : "відкриті дані"}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className={styles.barNotes}>
            {/* The "checked" key only where checked records are: elsewhere it would suggest some are. */}
            <p className={styles.legend}>
              {hereChecked > 0 && <><span className={styles.key} data-checked="true" aria-hidden="true" /> перевірені </>}
              {only.checked ? "— однаково телефонуйте перед виїздом"
                : <><span className={styles.key} aria-hidden="true" /> {hereChecked > 0 ? "" : "усі "}з відкритих даних — телефонуйте перед виїздом</>}
            </p>
            {anyOnly && here && hereCount === 0 && !open.loading && <p className={styles.legend}>
              Під ці перемикачі тут нічого немає.{only.allDay && ` ${ALL_DAY_NOT_FROM_OPEN_MAP}`}
              {" "}<button type="button" className={styles.inlineReset} onClick={() => setOnly(NO_MAP_TOGGLES)}>Показати все</button>
            </p>}
            {noStreets && <p className={styles.legend}>Бракує даних про вулиці. Адреси є у списку.</p>}
            {failedHere && <p className={styles.legend}>Частина закладів не завантажилась. Перевірте зв’язок і посуньте мапу.</p>}
          </div>
        </div>
      ) : (
        <div className={styles.bar} data-map-overlay>
          <div className={styles.barText}>
            <p>{mode === "flat"
              ? fallbackCity ? `${fallbackCity.name}${categoryName ? " · " + categoryName : ""}. Відкрита спрощена мапа. Адреси є у списку.` : "Відкрита спрощена мапа. Оберіть місто, щоб переглянути заклади."
              : here ? <><strong>{here.name}</strong> · наблизьте ще, щоб побачити заклади</>
              : <><strong>Оберіть місто</strong> на мапі або зі списку. <span className={styles.forMouse}>Коліщатко наближає, перетягування рухає мапу.</span><span className={styles.forTouch}>Розведіть два пальці, щоб наблизити.</span></>}</p>
            {here && mode !== "flat" && <p className={styles.legend}>{STAGE_NOTES[here.stage]}</p>}
            {!here && mode !== "flat" && (
              <div className={styles.quickCities} role="group" aria-label="Швидкий вибір міста">
                <button ref={listButton} type="button" data-all onClick={() => setListOpen(true)}>Усі міста</button>
                {quickCities.map((c) => (
                  <button key={c.id} type="button" onClick={() => flyToCity(c, true)} data-mine={stored?.id === c.id || undefined}>{c.name}</button>
                ))}
              </div>
            )}
          </div>
          {mode === "flat"
            ? <Link data-key="paper" className={styles.list} href={fallbackCity ? cityListHref(fallbackCity) : "/cities?next=/nearby"}>{fallbackCity ? "Список" : "Обрати місто"}</Link>
            : here && <button type="button" data-key="paper" className={styles.list} onClick={() => flyToCity(here, true)}>Наблизити</button>}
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
