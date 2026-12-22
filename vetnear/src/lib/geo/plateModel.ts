// The home plate as a standing model (1.68): plain geometry, no DOM.
//
// The model is stacked sheets, like a hand-made relief: every district is cut
// from as many sheets as it is high. It is drawn lowest sheet first. Seen from
// above, a higher sheet is always nearer the eye, so that order alone hides
// what should be hidden, whatever way the model is turned.
import type { KyivDistrict } from "@/lib/types";
import { KYIV_MAP_VIEWBOX } from "./kyivDistrictShapes";

/** Height in map units. Schematic: the hills of the right bank over the flat left one, not a survey. */
export const DISTRICT_HEIGHT: Record<KyivDistrict, number> = {
  pecherskyi: 34, holosiivskyi: 28, shevchenkivskyi: 30, solomianskyi: 28, sviatoshynskyi: 24,
  podilskyi: 20, obolonskyi: 12, desnianskyi: 8, dniprovskyi: 8, darnytskyi: 8,
};
export const isDistrictId = (id: string): id is KyivDistrict => Object.hasOwn(DISTRICT_HEIGHT, id);
/** One sheet of the stack. */
export const SHEET = 2;
export const MODEL_TILT = 0.7; // radians from straight down, 40°

export interface ModelView {
  /** Turn around the vertical, radians, clockwise as seen from above. */
  yaw: number;
  /** Radians from straight down: 0 is the flat print. */
  tilt: number;
  /** Pixels per map unit. */
  scale: number;
  width: number;
  height: number;
  /** Shift of the whole drawing, pixels. */
  dx?: number;
  dy?: number;
}

const CX = KYIV_MAP_VIEWBOX.width / 2;
const CY = KYIV_MAP_VIEWBOX.height / 2;

/** The canvas matrix [a b c d e f] that lays the flat map at height z. */
export function planeMatrix({ yaw, tilt, scale, width, height, dx = 0, dy = 0 }: ModelView, z = 0): [number, number, number, number, number, number] {
  const cos = Math.cos(yaw), sin = Math.sin(yaw), flat = Math.cos(tilt);
  const a = scale * cos, b = scale * sin * flat, c = -scale * sin, d = scale * cos * flat;
  return [a, b, c, d, width / 2 + dx - a * CX - c * CY, height / 2 + dy - b * CX - d * CY - z * Math.sin(tilt) * scale];
}

/** Where a point of the map lands on the canvas. */
export function projectModel(view: ModelView, x: number, y: number, z = 0): { x: number; y: number } {
  const [a, b, c, d, e, f] = planeMatrix(view, z);
  return { x: a * x + c * y + e, y: b * x + d * y + f };
}

/**
 * The same view, scaled and moved so that everything stays in a box of w×h
 * around the canvas centre, however the model is turned. `points` are x, y, z.
 */
export function fitModel(view: ModelView, points: readonly (readonly [number, number, number])[], w: number, h: number): ModelView {
  const unit = { ...view, scale: 1, dx: 0, dy: 0 };
  const [a, b, c, d, e, f] = planeMatrix(unit);
  const lift = Math.sin(view.tilt);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y, z] of points) {
    const px = a * x + c * y + e, py = b * x + d * y + f - z * lift;
    if (px < x0) x0 = px; if (px > x1) x1 = px;
    if (py < y0) y0 = py; if (py > y1) y1 = py;
  }
  const scale = Math.min(w / (x1 - x0), h / (y1 - y0));
  return { ...view, scale, dx: (view.width / 2 - (x0 + x1) / 2) * scale, dy: (view.height / 2 - (y0 + y1) / 2) * scale };
}

/**
 * Which way shadows fall on the map at an hour of the day (x east, y south):
 * the sun comes up in the east, stands in the south at noon and sets in the
 * west. At night the lamp of the atlas stays in the north-west.
 */
export function shadowAt(hour: number): { x: number; y: number; night: boolean } {
  if (hour < 6 || hour >= 20) return { x: 0.7, y: 0.7, night: true };
  const day = (hour - 6) / 14;
  const angle = Math.PI * day; // 0: sun in the east, π: in the west
  const x = -Math.cos(angle), y = -Math.sin(angle);
  const long = 1.35 - 0.6 * Math.sin(angle);
  return { x: x * long, y: y * long, night: false };
}
