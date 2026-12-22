// Geometry for the home "plate" of Kyiv (1.66): the district map's projection
// to latitude/longitude, and the Dnipro traced where the two banks meet.
//
// The district outlines (OpenStreetMap, ODbL) are drawn in a 400×401 box. Its
// projection was fitted to the districts' area centroids (residual < 0.5 px):
// an equirectangular map, |y scale| / x scale = 1/cos(50.45°), Kyiv's latitude.
import { DISTRICT_SHAPES } from "./kyivDistrictShapes";
import { LEFT_BANK, parseRings, RELIEF_DISTRICTS } from "./kyivRelief";

export function projectKyiv(latitude: number, longitude: number): { x: number; y: number } {
  return { x: 649.0112 * longitude - 19615.593, y: -1019.4196 * latitude + 51581.467 };
}

type Pt = [number, number];

function distToSegment([px, py]: Pt, [ax, ay]: Pt, [bx, by]: Pt): number {
  const dx = bx - ax, dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * The Dnipro as one smoothed line: left-bank boundary points that touch the
 * right bank, ordered north to south. Schematic, like the relief it matches.
 */
export function traceDnipro(tolerance = 1.6): Pt[] {
  const rings = (left: boolean) =>
    RELIEF_DISTRICTS.filter((d) => LEFT_BANK.has(d) === left).flatMap((d) => parseRings(DISTRICT_SHAPES[d].path)) as Pt[][];
  const segments: [Pt, Pt][] = [];
  for (const ring of rings(false)) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) segments.push([ring[j], ring[i]]);
  const touching: Pt[] = [];
  for (const ring of rings(true)) {
    for (const pt of ring) if (segments.some(([a, b]) => distToSegment(pt, a, b) <= tolerance)) touching.push(pt);
  }
  touching.sort((a, b) => a[1] - b[1]);
  if (!touching.length) return [];
  // North of the banks' meeting the river comes from the reservoir, due north;
  // south of it the river is Holosiiv's eastern edge.
  const [x0, top] = touching[0];
  const bottom = touching[touching.length - 1][1];
  const north: Pt[] = [60, 45, 30, 15].map((d) => [x0 + d * 0.06, top - d]);
  const south = eastEdge("holosiivskyi", bottom + 4, Infinity);
  const line = [...north, ...touching, ...south];
  // Moving average along the line irons out the boundary's zigzags.
  const k = 4;
  return line.map((_, i) => {
    let sx = 0, sy = 0, c = 0;
    for (let j = Math.max(0, i - k); j <= Math.min(line.length - 1, i + k); j++) { sx += line[j][0]; sy += line[j][1]; c++; }
    return [sx / c, sy / c] as Pt;
  });
}

/** The easternmost boundary point of a district per 8-unit band of height. */
function eastEdge(district: "holosiivskyi", from: number, to: number): Pt[] {
  const bands = new Map<number, Pt>();
  for (const ring of parseRings(DISTRICT_SHAPES[district].path) as Pt[][]) {
    for (const pt of ring) {
      if (pt[1] < from || pt[1] > to) continue;
      const band = Math.floor(pt[1] / 8);
      const best = bands.get(band);
      if (!best || pt[0] > best[0]) bands.set(band, pt);
    }
  }
  return [...bands.values()].sort((a, b) => a[1] - b[1]);
}

export function pathOf(points: Pt[]): string {
  return points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
}

export const KYIV_DNIPRO_PATH = pathOf(traceDnipro());
