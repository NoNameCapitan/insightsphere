// A schematic relief of Kyiv for the atlas: the real district boundaries
// (OpenStreetMap, see kyivDistrictShapes.ts) raised into a heightfield that
// tells the city's true shape in broad strokes — the high right bank with its
// hills along the Dnipro, the low left bank, and the river between them.
//
// Honest by construction: heights are relative and stylised (no elevation
// data is claimed), the river is derived from where the two banks meet, and
// the interface labels the result "схема рельєфу, не топографія".
// Pure and deterministic, so it is tested like any other data.

import { DISTRICT_SHAPES, KYIV_MAP_VIEWBOX } from "./kyivDistrictShapes";
import type { KyivDistrict } from "@/lib/types";

export const RELIEF_DISTRICTS: KyivDistrict[] = [
  "holosiivskyi", "darnytskyi", "desnianskyi", "dniprovskyi", "obolonskyi",
  "pecherskyi", "podilskyi", "sviatoshynskyi", "solomianskyi", "shevchenkivskyi",
];

export const LEFT_BANK: ReadonlySet<KyivDistrict> = new Set(["darnytskyi", "desnianskyi", "dniprovskyi"]);

/**
 * Relative plateau height per district (0 = river level, 1 = highest hills).
 * Pechersk, Shevchenkivskyi and Holosiiv sit on the hills; Podil and Obolon
 * are the right bank's lowlands; the left bank is a plain.
 */
const BASE_HEIGHT: Record<KyivDistrict, number> = {
  pecherskyi: 0.66, shevchenkivskyi: 0.6, holosiivskyi: 0.58, solomianskyi: 0.52,
  sviatoshynskyi: 0.46, podilskyi: 0.28, obolonskyi: 0.17,
  dniprovskyi: 0.1, darnytskyi: 0.1, desnianskyi: 0.13,
};
/** Districts whose edge along the Dnipro is a steep bluff. */
const BLUFF: Partial<Record<KyivDistrict, number>> = { pecherskyi: 0.2, holosiivskyi: 0.15, shevchenkivskyi: 0.1, podilskyi: 0.05 };

export const WATER_LEVEL = -0.05;

type Ring = [number, number][];

/** Parse the generator's "M x,y x,y … Z" paths into rings (holes included). */
export function parseRings(path: string): Ring[] {
  return path.split("M").map((part) => part.replace("Z", "").trim()).filter(Boolean).map((part) =>
    part.split(/\s+/).map((pair) => pair.split(",").map(Number) as [number, number]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
}

/** Even-odd point-in-polygon over all rings: holes cut out naturally. */
export function insideRings(rings: Ring[], x: number, y: number): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

// Deterministic value noise: the same hills on every device and every build.
function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function smoothNoise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number): number {
  let sum = 0, amp = 0.5, freq = 1;
  for (let o = 0; o < 4; o++) { sum += amp * smoothNoise(x * freq, y * freq); freq *= 2.03; amp *= 0.5; }
  return sum; // ~0..1
}

export interface KyivRelief {
  /** Vertices per side; the grid covers the map's viewBox. */
  size: number;
  /** Relative heights, row-major from the map's top-left (north-west). */
  heights: Float32Array;
  /** 0 = outside the city, otherwise index into RELIEF_DISTRICTS + 1. */
  district: Uint8Array;
  /** 1 where the Dnipro runs. */
  water: Uint8Array;
}

export function buildKyivRelief(size = 161, riverHalfWidth = 3): KyivRelief {
  const { width: W, height: H } = KYIV_MAP_VIEWBOX;
  const n = size * size;
  const heights = new Float32Array(n);
  const district = new Uint8Array(n);
  const water = new Uint8Array(n);
  // 1. Which district does each vertex belong to? A scanline fill (even-odd,
  //    holes included): per grid row, intersect each district's edges once and
  //    fill between pairs — far cheaper than testing every vertex.
  RELIEF_DISTRICTS.forEach((d, k) => {
    const edges: [number, number, number, number][] = [];
    for (const ring of parseRings(DISTRICT_SHAPES[d].path)) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) edges.push([ring[j][0], ring[j][1], ring[i][0], ring[i][1]]);
    }
    const xs: number[] = [];
    for (let row = 0; row < size; row++) {
      const y = (row / (size - 1)) * H;
      xs.length = 0;
      for (const [x1, y1, x2, y2] of edges) {
        if ((y1 > y) !== (y2 > y)) xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
      }
      xs.sort((p, q) => p - q);
      for (let p = 0; p + 1 < xs.length; p += 2) {
        const from = Math.max(0, Math.ceil((xs[p] / W) * (size - 1)));
        const to = Math.min(size - 1, Math.floor((xs[p + 1] / W) * (size - 1)));
        for (let col = from; col <= to; col++) if (!district[row * size + col]) district[row * size + col] = k + 1;
      }
    }
  });
  const bankOf = (i: number) => (district[i] === 0 ? 0 : LEFT_BANK.has(RELIEF_DISTRICTS[district[i] - 1]) ? 2 : 1);

  // 2. The Dnipro: a band around the line where the two banks meet.
  const dist = new Int16Array(n).fill(-1);
  const queue: number[] = [];
  for (let i = 0; i < n; i++) {
    const bank = bankOf(i);
    if (!bank) continue;
    const row = Math.floor(i / size), col = i % size;
    for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const r = row + dr, c = col + dc;
      if (r < 0 || c < 0 || r >= size || c >= size) continue;
      const other = bankOf(r * size + c);
      if (other && other !== bank) { dist[i] = 0; queue.push(i); break; }
    }
  }
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    if (dist[i] >= riverHalfWidth * 4) continue;
    const row = Math.floor(i / size), col = i % size;
    for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const r = row + dr, c = col + dc;
      if (r < 0 || c < 0 || r >= size || c >= size) continue;
      const j = r * size + c;
      if (dist[j] === -1 && district[j]) { dist[j] = dist[i] + 1; queue.push(j); }
    }
  }
  for (let i = 0; i < n; i++) if (dist[i] >= 0 && dist[i] <= riverHalfWidth) water[i] = 1;

  // 2b. Where the banks do not touch, the river still flows: through gaps
  //     between them (the northern reach) and along the right bank's eastern
  //     edge beyond the left bank (the southern reach to Koncha-Zaspa).
  const seedRows = queue.filter((i) => dist[i] === 0).map((i) => Math.floor(i / size));
  const firstRow = Math.min(...seedRows), lastRow = Math.max(...seedRows);
  const reach = Math.round(size / 6);
  for (let row = 0; row < size; row++) {
    const banks = Array.from({ length: size }, (_, col) => bankOf(row * size + col));
    for (let col = 0; col < size; col++) {
      if (banks[col]) continue;
      const west = banks.slice(Math.max(0, col - reach), col).includes(1);
      const east = banks.slice(col + 1, col + 1 + reach).includes(2);
      // Only the northern reach: further south the banks meet and the band above covers it.
      if (west && east && row <= firstRow + 2) water[row * size + col] = 1;
    }
    if (row > lastRow || row < firstRow) {
      if (banks.includes(2)) continue;
      const eastmost = banks.lastIndexOf(1);
      if (eastmost < 0) continue;
      for (let col = eastmost - riverHalfWidth + 1; col <= Math.min(size - 1, eastmost + riverHalfWidth); col++) water[row * size + col] = 1;
    }
  }

  // 3. Heights: district plateau, gentle hills on the right bank, bluffs along the river.
  //    Land beyond the city continues the nearest district's terrain, so the
  //    city limit is a printed line, not a cliff.
  const owner = new Int16Array(n).fill(-1);
  const grow: number[] = [];
  for (let i = 0; i < n; i++) if (district[i]) { owner[i] = district[i]; grow.push(i); }
  for (let head = 0; head < grow.length; head++) {
    const i = grow[head], row = Math.floor(i / size), col = i % size;
    for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const r = row + dr, c = col + dc;
      if (r < 0 || c < 0 || r >= size || c >= size) continue;
      const j = r * size + c;
      if (owner[j] === -1) { owner[j] = owner[i]; grow.push(j); }
    }
  }
  for (let i = 0; i < n; i++) {
    const d = RELIEF_DISTRICTS[Math.max(owner[i], 1) - 1];
    const row = Math.floor(i / size), col = i % size;
    const right = !LEFT_BANK.has(d);
    const noise = fbm(col / 14, row / 14);
    const nearRiver = dist[i] >= 0 ? Math.exp(-(dist[i] - riverHalfWidth) / 5) : 0;
    // Beyond the city limit the terrain continues, quieter, so the city reads first.
    const calm = district[i] ? 1 : 0.35;
    heights[i] = BASE_HEIGHT[d] * (district[i] ? 1 : 0.85) + (right ? (noise - 0.5) * 0.22 : (noise - 0.5) * 0.04) * calm + (BLUFF[d] ?? 0) * nearRiver;
    if (water[i]) heights[i] = WATER_LEVEL;
  }

  // 4. Soften everything — seams between districts and the river banks — then
  //    keep the river at water level so banks slope down into it.
  for (let pass = 0; pass < 6; pass++) {
    const next = heights.slice();
    for (let row = 1; row < size - 1; row++) {
      for (let col = 1; col < size - 1; col++) {
        let sum = 0;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) sum += heights[(row + dr) * size + col + dc];
        next[row * size + col] = sum / 9;
      }
    }
    heights.set(next);
    for (let i = 0; i < n; i++) if (water[i]) heights[i] = Math.min(heights[i], WATER_LEVEL);
  }
  return { size, heights, district, water };
}

/** Height at a map position (bilinear), in the same relative units. */
export function sampleRelief(relief: KyivRelief, u: number, v: number): number {
  const s = relief.size - 1;
  const x = Math.min(Math.max(u, 0), 1) * s, y = Math.min(Math.max(v, 0), 1) * s;
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, s), y1 = Math.min(y0 + 1, s);
  const fx = x - x0, fy = y - y0;
  const h = (c: number, r: number) => relief.heights[r * relief.size + c];
  return (h(x0, y0) * (1 - fx) + h(x1, y0) * fx) * (1 - fy) + (h(x0, y1) * (1 - fx) + h(x1, y1) * fx) * fy;
}

/** District under a map position, or null outside the city or on the river. */
export function districtAt(relief: KyivRelief, u: number, v: number): KyivDistrict | null {
  const s = relief.size - 1;
  const i = Math.round(Math.min(Math.max(v, 0), 1) * s) * relief.size + Math.round(Math.min(Math.max(u, 0), 1) * s);
  return relief.district[i] && !relief.water[i] ? RELIEF_DISTRICTS[relief.district[i] - 1] : null;
}
