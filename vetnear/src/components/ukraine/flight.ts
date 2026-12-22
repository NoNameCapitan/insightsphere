// The atlas camera's flight between two views (1.66).
//
// One continuous arc instead of a jump or a straight slide: the camera rises
// just high enough to see where it is going, travels, and comes down there.
// This is the optimal path of van Wijk & Nuij, "Smooth and efficient zooming
// and panning" (InfoVis 2003): the same curve d3-zoom flies. The perceived
// speed stays even all the way, so a flight across the country and a hop to the
// next street feel like the same gesture at different scales.

export interface FlightView {
  fx: number;
  fz: number;
  zoom: number;
  yaw: number;
}

export interface Flight {
  readonly from: FlightView;
  /** Where the flight lands. Its yaw may still be turned (north, a twist) while in the air. */
  readonly to: FlightView;
  /** Milliseconds, from the length of the path. */
  readonly duration: number;
  /** The camera at progress p (0..1, already eased). */
  at(p: number): FlightView;
}

/** How far the camera rises on its way: √2 is the paper's and d3's choice. */
const RHO = Math.SQRT2;
const RHO2 = RHO * RHO;
const RHO4 = RHO2 * RHO2;

/** Ease in and out (cubic): the camera leaves gently and lands gently. */
export function easeFlight(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** The same bearing as `to`, the short way round from `from`. */
export function nearestTurn(from: number, to: number): number {
  const full = 2 * Math.PI;
  let d = (to - from) % full;
  if (d > Math.PI) d -= full;
  else if (d < -Math.PI) d += full;
  return from + d;
}

/**
 * Plan a flight. `span` is the width of the ground (world units) the shorter
 * side of the screen shows at zoom 1, so that zoom and distance share one unit.
 * Durations stay between `minMs` and `maxMs`.
 */
export function planFlight(
  from: FlightView,
  to: FlightView,
  span: number,
  { minMs = 420, maxMs = 2200, msPerUnit = 470 }: { minMs?: number; maxMs?: number; msPerUnit?: number } = {},
): Flight {
  const w0 = span / from.zoom;
  const w1 = span / to.zoom;
  const dx = to.fx - from.fx;
  const dz = to.fz - from.fz;
  const d = Math.hypot(dx, dz);
  const landing: FlightView = { ...to, yaw: nearestTurn(from.yaw, to.yaw) };

  let S: number;
  let path: (s: number) => { u: number; w: number };
  if (d < 1e-9 * Math.max(w0, w1, 1e-12) || d < 1e-12) {
    // Straight up or down: zoom alone, at an even pace in log scale.
    S = Math.log(w1 / w0) / RHO;
    path = (s) => ({ u: 0, w: w0 * Math.exp(RHO * s) });
  } else {
    const b0 = (w1 * w1 - w0 * w0 + RHO4 * d * d) / (2 * w0 * RHO2 * d);
    const b1 = (w1 * w1 - w0 * w0 - RHO4 * d * d) / (2 * w1 * RHO2 * d);
    const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0);
    const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
    S = (r1 - r0) / RHO;
    const coshR0 = Math.cosh(r0);
    const sinhR0 = Math.sinh(r0);
    path = (s) => ({
      u: (w0 / (RHO2 * d)) * (coshR0 * Math.tanh(RHO * s + r0) - sinhR0),
      w: (w0 * coshR0) / Math.cosh(RHO * s + r0),
    });
  }
  const length = Math.abs(S);
  const duration = Number.isFinite(length) ? Math.min(maxMs, Math.max(minMs, length * msPerUnit)) : minMs;

  const start = { ...from };
  const flight: Flight = {
    from: start,
    to: landing,
    duration,
    at(p: number): FlightView {
      if (p >= 1 || !Number.isFinite(S)) return { ...flight.to };
      const { u, w } = path(Math.max(p, 0) * S);
      return {
        fx: start.fx + u * dx,
        fz: start.fz + u * dz,
        zoom: span / w,
        yaw: start.yaw + (flight.to.yaw - start.yaw) * p,
      };
    },
  };
  return flight;
}
