// The Ветнір mark (1.66): a compass whose four points make a cross.
//
// Help in every direction, north in ochre. Each point is cut in two halves,
// a full one and a lit one, the way engraved compass roses are shaded, and the
// centre is left open for the point that means "you are here". Geometry lives
// here (one 64-unit grid) so the header, the favicon, the app icons and the
// share image draw exactly the same shape.

export const MARK = {
  /** Distance from the centre to the tip of each point. */
  tip: 27.5,
  /** Half the width of a point's straight part (the bar of the cross). */
  half: 6.4,
  /** Where the straight part ends and the point begins. */
  shoulder: 15,
  /** The open centre. */
  hole: 7.6,
  /** The "you are here" ring and dot inside it. */
  ring: 4.6,
  ringWidth: 2,
  dot: 2,
} as const;

const C = 32;
type Pt = readonly [number, number];
const n = (v: number) => String(Math.round(v * 100) / 100);
const p = ([x, y]: Pt) => `${n(x)} ${n(y)}`;

/** Rotates a point a quarter turn clockwise `k` times around the centre. */
function turn([x, y]: Pt, k: number): Pt {
  let dx = x - C;
  let dy = y - C;
  for (let i = 0; i < k; i++) [dx, dy] = [-dy, dx];
  return [C + dx, C + dy];
}

export type MarkPoint = { north: boolean; full: string; lit: string };

/**
 * Which half of each point faces the light. One lamp at the upper left, as in
 * an engraving: north and south are lit on their left, east and west on top.
 * (Lit halves that follow each other round the centre would make it spin.)
 */
const LIT_SIDE = [-1, -1, 1, 1] as const;

/**
 * The four points, north first, as SVG path data. `hole` is the radius of the
 * open centre (0 closes it, for the smallest sizes).
 */
export function markPoints(hole: number = MARK.hole): MarkPoint[] {
  const { tip, half: w, shoulder: s } = MARK;
  const d = hole / Math.SQRT2;
  const half = (side: 1 | -1) => {
    const pts: Pt[] = [[C, C - tip], [C + side * w, C - s], [C + side * w, C - w]];
    return { pts, diag: [C + side * d, C - d] as Pt, top: [C, C - hole] as Pt, sweep: side < 0 ? 1 : 0 };
  };
  const out: MarkPoint[] = [];
  for (let k = 0; k < 4; k++) {
    const litSide = LIT_SIDE[k];
    const [full, lit] = ([-litSide, litSide] as (1 | -1)[]).map((side) => {
      const h = half(side);
      const head = h.pts.map((pt) => turn(pt, k));
      if (hole <= 0) return `M${head.map(p).join("L")}L${C} ${C}Z`;
      return `M${head.map(p).join("L")}L${p(turn(h.diag, k))}A${n(hole)} ${n(hole)} 0 0 ${h.sweep} ${p(turn(h.top, k))}Z`;
    });
    out.push({ north: k === 0, full, lit });
  }
  return out;
}

export type MarkColors = { ink: string; north: string; litOpacity?: number; northLitOpacity?: number };

/** The mark as a standalone SVG fragment (for icons and the share image). */
export function markSvg(colors: MarkColors, opts: { small?: boolean } = {}): string {
  const points = markPoints(opts.small ? 4.4 : MARK.hole);
  const lit = colors.litOpacity ?? 0.38;
  const northLit = colors.northLitOpacity ?? 0.55;
  const arms = points
    .map((pt) => {
      const fill = pt.north ? colors.north : colors.ink;
      return `<path d="${pt.full}" fill="${fill}"/><path d="${pt.lit}" fill="${fill}" fill-opacity="${pt.north ? northLit : lit}"/>`;
    })
    .join("");
  const centre = opts.small
    ? `<circle cx="32" cy="32" r="2.3" fill="${colors.north}"/>`
    : `<circle cx="32" cy="32" r="${MARK.ring}" fill="none" stroke="${colors.north}" stroke-width="${MARK.ringWidth}"/><circle cx="32" cy="32" r="${MARK.dot}" fill="${colors.north}"/>`;
  return arms + centre;
}
