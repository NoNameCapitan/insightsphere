// City pins over the plate (1.60, shared with the place map in 1.61): each
// frame they follow their city on screen, and their labels are placed so that
// none covers another label, a dot or a control floating over the map.
import { BY_SIZE, CITIES, type City } from "@/lib/cities";
import type { Mat4 } from "@/lib/geo/mat4";
import { screenOf, uaWorld, type UaView, type UkraineScene } from "./ukraineScene";

/** Bigger cities win a label when two would overlap. */
const PRIORITY: Record<City["stage"], number> = { pilot: 3, next: 2, pilot_region: 1 };
const SIZE_RANK = new Map(BY_SIZE.map((id, i) => [id, i]));
/** Half the dot size in the stylesheet, per stage. */
const DOT_RADIUS: Record<City["stage"], number> = { pilot: 8, next: 5, pilot_region: 4 };
export type Box = { x0: number; x1: number; y0: number; y1: number };
/** Where a label may sit around its dot, in the order it is tried: beside it, then a little above or below. */
type Side = "e" | "w" | "ne" | "se" | "nw" | "sw";
const SIDES: Side[] = ["e", "w", "ne", "se", "nw", "sw"];
export const overlaps = (a: Box, b: Box, gap: number) => a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 && b.y0 < a.y1;

/** Boxes of whatever floats over the map ([data-map-overlay]), relative to the stage. */
export function overlayBoxes(stage: HTMLElement, root: ParentNode | null = stage.parentElement): Box[] {
  const sr = stage.getBoundingClientRect();
  const covers: Box[] = [];
  root?.querySelectorAll<HTMLElement>("[data-map-overlay]").forEach((overlay) => {
    const r = overlay.getBoundingClientRect();
    if (r.width && r.height) covers.push({ x0: r.left - sr.left, x1: r.right - sr.left, y0: r.top - sr.top, y1: r.bottom - sr.top });
  });
  return covers;
}

export class CityPinLayout {
  /** Real label widths (they change once the display font arrives); an estimate until then. */
  private labelWidth = new Map<string, number>();
  private spots = new Map<string, { x: number; y: number; inView: boolean; tiny: boolean }>();
  private labels: Box[] = [];
  private dots: (Box & { id: string })[] = [];

  constructor(
    private pins: Record<string, HTMLElement | null>,
    private cityUv: Map<string, { u: number; v: number }>,
  ) {}

  measure() {
    for (const c of CITIES) {
      const width = this.pins[c.id]?.querySelector<HTMLElement>("[data-pin-label]")?.offsetWidth;
      if (width) this.labelWidth.set(c.id, width);
    }
  }

  /**
   * Move the pins and choose their labels. `covers` are the boxes of overlays;
   * `hidden` pins are taken off the map (a city the reader has zoomed into).
   */
  place(mvp: Mat4, view: UaView, scene: UkraineScene, focusId: string | null, covers: Box[], hidden?: (c: City) => boolean) {
    this.arrange(view, focusId, covers, hidden, (u, v) =>
      screenOf(mvp, view, uaWorld(u, v, scene.height(u, v) + 0.03, view.lift)));
  }

  /** The static SVG already positions pins by percentage. Only lay out their labels. */
  watchPrint(sheet: HTMLElement, focusId: string | null) {
    const update = () => {
      if (!sheet.isConnected || !sheet.clientWidth || !sheet.clientHeight) return;
      this.measure();
      this.arrange({ width: sheet.clientWidth, height: sheet.clientHeight, zoom: 1 }, focusId, [], undefined);
    };
    const observer = new ResizeObserver(update);
    observer.observe(sheet);
    document.fonts?.addEventListener("loadingdone", update);
    update();
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener("loadingdone", update);
    };
  }

  private arrange(
    view: Pick<UaView, "width" | "height" | "zoom">, focusId: string | null, covers: Box[],
    hidden: ((c: City) => boolean) | undefined,
    project?: (u: number, v: number) => { x: number; y: number; behind: boolean },
  ) {
    const { spots, labels, dots } = this;
    spots.clear(); labels.length = 0; dots.length = 0;
    const rank = (c: City) => (c.id === focusId ? 1e4 : PRIORITY[c.stage] * 100 - (SIZE_RANK.get(c.id) ?? 99));
    for (const c of CITIES) {
      const el = this.pins[c.id];
      if (!el) continue;
      const { u, v } = this.cityUv.get(c.id)!;
      const p = project ? project(u, v) : { x: u * view.width, y: v * view.height, behind: false };
      const inView = !p.behind && p.x > -20 && p.y > -20 && p.x < view.width + 20 && p.y < view.height + 20 && !hidden?.(c);
      const tiny = c.stage === "pilot_region" && view.zoom < 2.4;
      if (project) el.style.translate = `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`;
      // 1.69: at country scale the towns around Kyiv wait for a closer look (they stay in the city list).
      const waits = tiny && c.id !== focusId;
      el.dataset.hidden = inView && !waits ? "false" : "true";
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
      const el = this.pins[c.id], s = spots.get(c.id);
      if (!el || !s) continue;
      if (!s.inView || s.tiny) { el.dataset.label = "false"; continue; }
      const w = this.labelWidth.get(c.id) ?? c.name.length * (c.stage === "pilot" ? 8.8 : 7.6) + 10;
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
      const must = c.id === focusId || c.stage === "pilot";
      const side = tries.find((t) => free(box(t))) ?? (must ? tries[0] : null);
      el.dataset.label = side ? "true" : "false";
      if (!side) continue;
      el.dataset.side = side;
      labels.push(box(side));
    }
  }
}
