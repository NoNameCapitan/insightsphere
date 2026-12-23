// Ukraine as an engraved relief plate for choosing a city (1.60).
//
// The border is real (OpenStreetMap, see ukraineOutline.ts). The relief is a
// schematic in broad strokes — the Carpathians, the Crimean Mountains, the
// Podolian and Dnipro uplands, the Donets ridge — and the rivers are drawn
// through the cities they pass. No elevation data is claimed; the interface
// labels it "схема рельєфу". Pure and deterministic, so it is tested.
import { insideRings } from "./kyivRelief";
import { UKRAINE_OUTLINE } from "./ukraineOutline";

/** The sheet: Ukraine with a printed margin around it. */
export const UA_SHEET = { minLng: 21.6, maxLng: 40.7, minLat: 43.9, maxLat: 52.75 };
const COS = Math.cos((48.3 * Math.PI) / 180);
/** Width / height of the sheet in true proportions at Ukraine's latitude. */
export const UA_ASPECT = ((UA_SHEET.maxLng - UA_SHEET.minLng) * COS) / (UA_SHEET.maxLat - UA_SHEET.minLat);

/** Sheet coordinates: u from west (0) to east (1), v from north (0) to south (1). */
export function uvOf(latitude: number, longitude: number): { u: number; v: number } {
  return {
    u: (longitude - UA_SHEET.minLng) / (UA_SHEET.maxLng - UA_SHEET.minLng),
    v: (UA_SHEET.maxLat - latitude) / (UA_SHEET.maxLat - UA_SHEET.minLat),
  };
}

export function latLngOf(u: number, v: number): { latitude: number; longitude: number } {
  return {
    latitude: UA_SHEET.maxLat - v * (UA_SHEET.maxLat - UA_SHEET.minLat),
    longitude: UA_SHEET.minLng + u * (UA_SHEET.maxLng - UA_SHEET.minLng),
  };
}

/** The border ring in sheet coordinates. */
export const UA_RING: [number, number][] = UKRAINE_OUTLINE.map(([lng, lat]) => {
  const { u, v } = uvOf(lat, lng);
  return [u, v];
});

export function insideUkraine(u: number, v: number): boolean {
  return insideRings([UA_RING], u, v);
}

/** Main rivers as [latitude, longitude], drawn through the towns on their banks. */
export const UA_RIVERS: { name: string; width: number; points: [number, number][] }[] = [
  { name: "Дніпро", width: 1, points: [
    [51.27, 30.55], [50.98, 30.42], [50.72, 30.48], [50.45, 30.57], [50.22, 30.78], [49.98, 31.2], [49.75, 31.47],
    [49.45, 32.1], [49.22, 32.72], [49.07, 33.42], [48.82, 34.05], [48.51, 34.61], [48.46, 35.05], [48.2, 35.16],
    [47.84, 35.14], [47.6, 34.68], [47.42, 34.1], [47.05, 33.72], [46.76, 33.37], [46.64, 32.68], [46.55, 32.25], [46.58, 31.75],
  ] },
  { name: "Десна", width: 0.6, points: [[52.3, 33.5], [52.0, 33.26], [51.75, 32.5], [51.5, 31.35], [51.2, 31.0], [50.9, 30.75], [50.55, 30.56]] },
  { name: "Південний Буг", width: 0.6, points: [[49.75, 26.7], [49.42, 27.0], [49.23, 28.47], [48.75, 29.6], [48.05, 30.85], [47.4, 31.3], [46.97, 32.0], [46.62, 31.92]] },
  { name: "Дністер", width: 0.6, points: [[49.2, 22.95], [49.3, 24.0], [49.13, 24.73], [48.75, 25.9], [48.5, 26.55], [48.45, 27.8], [48.17, 28.3], [47.6, 29.1], [46.85, 29.65], [46.45, 30.05], [46.2, 30.33]] },
  { name: "Сіверський Донець", width: 0.5, points: [[50.45, 36.65], [49.85, 36.95], [49.2, 37.3], [48.92, 38.0], [48.7, 38.9], [48.55, 39.55], [48.45, 39.95]] },
];

export interface UkraineRelief {
  /** Grid columns × rows; the grid keeps the sheet's true proportions. */
  cols: number;
  rows: number;
  heights: Float32Array;
  /** 1 inside Ukraine, 0 on the margin. */
  land: Float32Array;
  /** 0..1 near a river. */
  water: Float32Array;
}

/** Schematic highlands: centre (lat, lng), reach in degrees along and across, height, and the ridge's bearing. */
const HIGHLANDS: { lat: number; lng: number; along: number; across: number; height: number; angle: number }[] = [
  { lat: 48.55, lng: 23.9, along: 1.9, across: 0.42, height: 1, angle: -0.55 },     // Ukrainian Carpathians
  { lat: 44.68, lng: 34.35, along: 0.95, across: 0.16, height: 0.72, angle: 0.28 }, // Crimean Mountains
  { lat: 49.35, lng: 26.6, along: 1.9, across: 0.75, height: 0.26, angle: 0.15 },   // Podolian upland
  { lat: 50.55, lng: 25.0, along: 1.4, across: 0.38, height: 0.15, angle: 0 },      // Volhynian upland
  { lat: 49.3, lng: 30.4, along: 1.6, across: 0.75, height: 0.22, angle: -0.6 },    // Dnipro upland
  { lat: 48.2, lng: 38.4, along: 1.3, across: 0.45, height: 0.3, angle: 0.1 },      // Donets ridge
  { lat: 47.25, lng: 36.9, along: 1.0, across: 0.35, height: 0.16, angle: -0.2 },   // Azov upland
  { lat: 50.9, lng: 35.8, along: 1.3, across: 0.7, height: 0.15, angle: 0.3 },      // Central Russian upland's edge
];

function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Distance (in degrees, longitude scaled to true width) from a point to a polyline. */
function distanceToLine(lat: number, lng: number, points: [number, number][]): number {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const [aLat, aLng] = points[i], [bLat, bLng] = points[i + 1];
    const ax = aLng * COS, bx = bLng * COS, px = lng * COS;
    const dx = bx - ax, dy = bLat - aLat;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (lat - aLat) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(px - (ax + dx * t), lat - (aLat + dy * t)));
  }
  return best;
}

/** The relief, row by row: the caller decides whether to stop for breath between rows. */
function* reliefRows(rows: number): Generator<void, UkraineRelief> {
  const cols = Math.round(rows * UA_ASPECT);
  const n = cols * rows;
  const heights = new Float32Array(n), land = new Float32Array(n), water = new Float32Array(n);
  for (let r = 0; r < rows; r++) { yield; for (let c = 0; c < cols; c++) {
    const u = c / (cols - 1), v = r / (rows - 1);
    const i = r * cols + c;
    const inside = insideUkraine(u, v);
    land[i] = inside ? 1 : 0;
    if (!inside) { heights[i] = 0; continue; }
    const { latitude: lat, longitude: lng } = latLngOf(u, v);
    let h = 0.06 + noise(u * 18, v * 12) * 0.022 + noise(u * 47, v * 31) * 0.012;
    for (const k of HIGHLANDS) {
      const dx = (lng - k.lng) * COS, dy = lat - k.lat;
      const a = Math.cos(k.angle), b = Math.sin(k.angle);
      const along = (dx * a + dy * b) / k.along, across = (-dx * b + dy * a) / k.across;
      const ridge = Math.exp(-(along * along + across * across) * 1.6);
      h += k.height * ridge * (0.82 + noise(u * 40 + k.lng, v * 40) * 0.36);
    }
    let wet = 0;
    for (const river of UA_RIVERS) {
      const d = distanceToLine(lat, lng, river.points);
      const reach = 0.11 + river.width * 0.12;
      wet = Math.max(wet, Math.max(0, 1 - d / reach) * river.width);
      // Rivers sit in their valleys: the land dips towards the water.
      h -= Math.max(0, 1 - d / (reach * 3)) * 0.05 * river.width;
    }
    water[i] = wet;
    heights[i] = Math.max(0.01, h);
  } }
  return { cols, rows, heights, land, water };
}

export function buildUkraineRelief(rows = 96): UkraineRelief {
  const work = reliefRows(rows);
  for (;;) { const step = work.next(); if (step.done) return step.value; }
}

const reliefs = new Map<number, Promise<UkraineRelief>>();

/** The same relief without holding the page: at most ~12 ms at a time (1.72). Built once per visit. */
export function ukraineRelief(rows: number): Promise<UkraineRelief> {
  let ready = reliefs.get(rows);
  if (!ready) {
    ready = (async () => {
      const work = reliefRows(rows);
      let since = performance.now();
      for (;;) {
        const step = work.next();
        if (step.done) return step.value;
        if (performance.now() - since > 12) { await breath(); since = performance.now(); }
      }
    })();
    reliefs.set(rows, ready);
  }
  return ready;
}

/** Let the page draw and answer a tap before the next piece of work. */
export const breath = () => new Promise<void>((resolve) => { setTimeout(resolve, 0); });

/** Bilinear height at sheet coordinates. */
export function sampleUkraine(relief: UkraineRelief, u: number, v: number): number {
  const x = Math.min(Math.max(u, 0), 1) * (relief.cols - 1), y = Math.min(Math.max(v, 0), 1) * (relief.rows - 1);
  const c = Math.floor(x), r = Math.floor(y), fx = x - c, fy = y - r;
  const at = (rr: number, cc: number) => relief.heights[Math.min(rr, relief.rows - 1) * relief.cols + Math.min(cc, relief.cols - 1)];
  return (at(r, c) * (1 - fx) + at(r, c + 1) * fx) * (1 - fy) + (at(r + 1, c) * (1 - fx) + at(r + 1, c + 1) * fx) * fy;
}
