// WebGL2 scene for the map of Ukraine (1.60): the same engraving as the Kyiv
// relief — hatching that follows the hillshade, contour lines, rivers whose
// strokes drift downstream — on a plate that can be panned and zoomed. City
// pins are HTML over the canvas (crisp, focusable); this file draws the land.
// 1.61: close to a city, OpenStreetMap's street tiles are laid on the plate,
// toned to the same paper and ink (renderTiles).
import { invert, lookAt, multiply, perspective, project, type Mat4, type Vec3 } from "@/lib/geo/mat4";
import { breath, ukraineRelief, UA_ASPECT, UA_RING, UA_RIVERS, sampleUkraine, uvOf, type UkraineRelief } from "@/lib/geo/ukraine";

export const UA_HEIGHT = 0.16;
export const UA_DEPTH = 1 / UA_ASPECT;

export interface UaPalette { paper: string; ink: string; ochre: string; dark: boolean }
export interface UaView { pitch: number; yaw: number; fx: number; fz: number; zoom: number; lift: number; width: number; height: number }

const VERT = `#version 300 es
in vec3 aPos; in vec2 aUv; in vec2 aGrad; in float aLand; in float aSide;
uniform mat4 uMvp; uniform float uLift; uniform float uScale;
out vec2 vUv; out vec2 vGrad; out float vLand; out float vH; out float vSide;
void main() {
  vec3 p = aPos;
  p.y = aPos.y < -0.5 ? -0.06 : aPos.y * uScale * uLift;
  vUv = aUv; vGrad = aGrad * uScale * uLift; vLand = aLand; vH = aPos.y; vSide = aSide;
  gl_Position = uMvp * vec4(p, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv; in vec2 vGrad; in float vLand; in float vH; in float vSide;
uniform sampler2D uMap; uniform sampler2D uWaterMap; uniform vec3 uPaper; uniform vec3 uPaperOut; uniform vec3 uInk; uniform vec3 uWater;
uniform vec3 uLight; uniform float uLift; uniform float uTime; uniform float uZoom;
uniform float uReveal; uniform vec2 uRevealAt; uniform float uRevealMax;
out vec4 outColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
// Strokes of relative width w, one per unit of c. As strokes crowd towards a
// pixel apart they melt into their average tone instead of beating (moire).
float lines(float c, float w) {
  if (w < 0.004) return 0.0;
  float fw = fwidth(c);
  float d = abs(fract(c + 0.5) - 0.5);
  float aa = max(fw * 0.75, 1e-4);
  float l = 1.0 - smoothstep(w - aa, w + aa, d);
  return mix(l, min(2.0 * w, 1.0), smoothstep(0.16, 0.42, fw));
}
// Contour lines a fixed pixel wide, however gentle or steep the slope; where
// they would crowd (cliffs seen edge-on) they fade out.
float contour(float c, float px) {
  float fw = max(fwidth(c), 1e-5);
  float d = abs(fract(c + 0.5) - 0.5) / fw;
  return (1.0 - smoothstep(px - 0.5, px + 0.5, d)) * (1.0 - smoothstep(0.12, 0.3, fw));
}
// Stipple on the margin: round dots that keep their printed size on screen.
float dots(vec2 uv, float density) {
  vec2 g = uv * density;
  vec2 cell = floor(g);
  float on = step(0.95, fract(sin(dot(cell, vec2(41.3, 289.1))) * 43758.5453));
  float r = length(fract(g) - 0.5);
  float aa = max(fwidth(g.x), 1e-4);
  return on * (1.0 - smoothstep(0.2 - aa, 0.2 + aa, r));
}
// Hatching that keeps its printed spacing on screen: as the reader zooms in, a
// finer octave of strokes fades in between the coarse ones (no swimming, no moire).
float hatch(vec2 dir, float w) {
  float lz = log2(max(uZoom, 1.0));
  float o = floor(lz), f = lz - o;
  float d0 = 175.0 * exp2(o);
  float c = dot(vUv, dir);
  return mix(lines(c * d0, w), lines(c * d0 * 2.0, w), smoothstep(0.15, 0.85, f));
}
void main() {
  // At street scale the coarse national engraving is no longer meaningful.
  // Unavailable raster tiles leave only the projected graticule, never fake streets.
  if (uZoom >= 14.0) {
    vec2 ground = (vUv - .5) * vec2(1.0, ${UA_DEPTH.toFixed(4)});
    float octave = exp2(floor(log2(uZoom)));
    vec2 cell = ground * octave * 12.0;
    vec2 delta = abs(fract(cell + .5) - .5) / max(fwidth(cell), vec2(.00001));
    float line = 1.0 - smoothstep(.0, 1.05, min(delta.x, delta.y));
    float dotMark = 1.0 - smoothstep(.65, 2., length(delta));
    outColor = vec4(mix(uPaper, uInk, .035 + line * .095 + dotMark * .2), 1.);
    return;
  }
  // 1.66: when the atlas opens, the sheet is printed from the reader's city
  // outwards. The engraved line work comes first, on bare paper, and the tone
  // follows a little behind it, as a proof is inked and then washed.
  float printed = 1.0, toned = 1.0, burin = 0.0;
  if (uReveal < 1.0) {
    float r = length((vUv - uRevealAt) * vec2(1.0, ${UA_DEPTH.toFixed(4)}));
    float front = uReveal * uRevealMax;
    printed = 1.0 - smoothstep(front - 0.045, front, r);
    toned = 1.0 - smoothstep(front - 0.15, front - 0.05, r);
    float px = max(fwidth(r), 1e-5);
    burin = (1.0 - smoothstep(0.0, px * 1.2, abs(r - front + px))) * (1.0 - smoothstep(0.7, 0.95, uReveal));
  }
  vec4 map = texture(uMap, vUv);
  if (vSide > 0.5) {
    float edge = lines((vUv.x + vUv.y) * 180.0, 0.16) * printed;
    outColor = vec4(mix(mix(uPaperOut, uInk, 0.18 * toned), uInk, edge * 0.45), 1.0);
    return;
  }
  vec3 base = mix(uPaperOut, map.rgb, map.a);
  vec3 n = normalize(vec3(-vGrad.x, 1.0, -vGrad.y));
  float light = clamp(dot(n, normalize(uLight)), 0.0, 1.0);
  float shade = clamp((normalize(uLight).y - light) * 3.0, 0.0, 1.0);
  float land = vLand;
  float h1 = hatch(vec2(0.8, 0.6 * ${UA_DEPTH.toFixed(4)}), min(shade, 0.85) * 0.33 * uLift);
  float h2 = hatch(vec2(-0.6, 0.8 * ${UA_DEPTH.toFixed(4)}), max(shade - 0.55, 0.0) * 0.4 * uLift);
  float ink = (h1 * 0.62 + h2 * 0.45) * (0.12 + 0.88 * land);
  float lz = log2(max(uZoom, 1.0)), oz = floor(lz);
  vec2 sheet = vUv * vec2(1.0, ${UA_DEPTH.toFixed(4)});
  float stipple = mix(dots(sheet, 420.0 * exp2(oz)), dots(sheet, 840.0 * exp2(oz)), smoothstep(0.15, 0.85, lz - oz));
  ink = max(ink, stipple * (1.0 - land) * 0.3);
  ink = max(ink, contour(vH * 9.0, 0.55) * land * 0.42 * smoothstep(0.25, 0.9, uLift) * step(0.14, vH));
  float cloud = smoothstep(0.58, 0.88, noise(vUv * vec2(3.2, 2.2) + vec2(uTime * 0.008, uTime * 0.004)) * 0.7 + noise(vUv * 7.0 - vec2(uTime * 0.012, 0.0)) * 0.3);
  ink = max(ink, hatch(vec2(0.8, 0.6 * ${UA_DEPTH.toFixed(4)}), cloud * 0.1 * uLift) * 0.35 * land);
  base *= 1.0 - cloud * 0.04 * land;
  // Model the terrain with soft side-light under the finer engraved strokes.
  base = mix(base, uInk, land * uLift * (shade * .135 + .03));
  base = mix(base, uWater, (1.0 - land) * .12);
  float w = texture(uWaterMap, vUv).r * land;
  if (w > 0.01) {
    base = mix(base, uWater, w * 0.85);
    float ripple = lines(vUv.y * 900.0 * exp2(oz) - uTime * 0.5 + sin(vUv.x * 160.0 + uTime * 0.4) * 0.4, 0.1);
    ink = mix(ink, ripple * 0.4, w);
  }
  float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
  base = mix(uPaperOut, base, toned);
  ink = max(ink * printed, burin * 0.32);
  base *= 0.984 + grain * 0.03;
  outColor = vec4(mix(base, uInk, clamp(ink, 0.0, 1.0)), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`${type === gl.VERTEX_SHADER ? "vertex" : "fragment"} shader: ${gl.getShaderInfoLog(shader) || "no log"}`);
  return shader;
}

/** The atlas colours of the current theme, read from the page's CSS variables. */
export function readPalette(): UaPalette {
  const style = getComputedStyle(document.documentElement);
  const get = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    paper: get("--atlas-paper", "#f6f2e7"),
    ink: get("--atlas-ink", "#142f28"),
    ochre: get("--atlas-ochre", "#edc469"),
    dark: document.documentElement.dataset.theme === "dark",
  };
}

export function rgb(color: string): [number, number, number] {
  const c = color.trim();
  if (c.startsWith("#")) {
    const hex = c.length === 4 ? c.slice(1).split("").map((x) => x + x).join("") : c.slice(1, 7);
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  }
  const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0];
  return [m[0] / 255, m[1] / 255, m[2] / 255];
}
const mixc = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t) as [number, number, number];
const css = (c: number[], alpha = 1) => `rgba(${c.map((v) => Math.round(v * 255)).join(",")},${alpha})`;

/** World position of a sheet point (u, v in 0..1) at relative height h. */
export function uaWorld(u: number, v: number, h: number, lift: number): Vec3 {
  return [(u - 0.5) * 2, h * UA_HEIGHT * lift, (v - 0.5) * 2 * UA_DEPTH];
}

export const FOV = (26 * Math.PI) / 180;
/** Distance at which the whole sheet fits the viewport, at zoom 1. */
export function fitDistance(aspect: number): number {
  const t = Math.tan(FOV / 2);
  return Math.max(1.13 / (t * aspect), (UA_DEPTH * 1.12) / t);
}

export function uaCamera(view: UaView): Mat4 {
  const aspect = view.width / Math.max(view.height, 1);
  const distance = fitDistance(aspect) / view.zoom;
  const eye: Vec3 = [
    view.fx + distance * Math.cos(view.pitch) * Math.sin(view.yaw),
    distance * Math.sin(view.pitch),
    view.fz + distance * Math.cos(view.pitch) * Math.cos(view.yaw),
  ];
  const southward = 0.06 / view.zoom;
  eye[2] += southward;
  // Near and far follow the camera, so a street a few hundred metres across is not clipped.
  return multiply(perspective(FOV, aspect, distance * 0.04, distance * 60 + 3), lookAt(eye, [view.fx, 0, view.fz + southward], [0, 1, 0]));
}

/** World units per CSS pixel at the focus of the view (across the screen). */
export function worldPerPixel(view: Pick<UaView, "zoom" | "width" | "height">): number {
  const aspect = view.width / Math.max(view.height, 1);
  return (2 * Math.tan(FOV / 2) * fitDistance(aspect)) / view.zoom / Math.max(view.height, 1);
}

/** One tile to draw: its texture, its box on the plate and the part of the texture to show. */
export interface TileDraw {
  texture: WebGLTexture;
  box: { x0: number; z0: number; x1: number; z1: number };
  /** u offset, v offset, scale: the whole texture is [0, 0, 1]. */
  rect: [number, number, number];
  alpha: number;
}

const TILE_VERT = `#version 300 es
in vec2 aCorner;
uniform mat4 uMvp; uniform vec4 uBox;
out vec2 vUv;
void main() {
  vUv = aCorner;
  gl_Position = uMvp * vec4(mix(uBox.x, uBox.z, aCorner.x), 0.0, mix(uBox.y, uBox.w, aCorner.y), 1.0);
}`;

// The street map printed in the atlas's two inks: light ground to paper, dark
// lines and lettering to ink, and a little of the map's own colour kept so
// water and parks still read. In the night theme paper and ink swap, and the
// same formula prints a negative.
const TILE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTile; uniform vec3 uRect; uniform float uAlpha; uniform float uChroma;
uniform vec3 uPaper; uniform vec3 uInk;
out vec4 outColor;
void main() {
  vec3 c = texture(uTile, uRect.xy + vUv * uRect.z).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float t = pow(clamp((l - 0.08) / 0.9, 0.0, 1.0), 1.5);
  vec3 col = mix(uInk, uPaper, t) + (c - vec3(l)) * uChroma;
  float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
  col *= 0.988 + grain * 0.024;
  outColor = vec4(clamp(col, 0.0, 1.0) * uAlpha, uAlpha);
}`;

/** Where a screen point (CSS px) meets the sheet's ground plane (y = 0), in world x/z. */
export function groundAt(view: UaView, x: number, y: number): { x: number; z: number } | null {
  const inv = invert(uaCamera(view));
  if (!inv) return null;
  const nx = (x / view.width) * 2 - 1, ny = 1 - (y / view.height) * 2;
  const near = project(inv, [nx, ny, -1]), far = project(inv, [nx, ny, 1]);
  const dy = far.y - near.y;
  if (Math.abs(dy) < 1e-6) return null;
  const t = -near.y / dy;
  if (t < 0) return null;
  return { x: near.x + (far.x - near.x) * t, z: near.z + (far.z - near.z) * t };
}

export function screenOf(mvp: Mat4, view: UaView, world: Vec3): { x: number; y: number; behind: boolean } {
  const p = project(mvp, world);
  return { x: (p.x * 0.5 + 0.5) * view.width, y: (0.5 - p.y * 0.5) * view.height, behind: p.z > 1 };
}

export type PilotArea = { latitude: number; longitude: number; radiusKm: number };

export class UkraineScene {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private count = 0;
  private skirtOffset = 0;
  private skirtCount = 0;
  private texture: WebGLTexture;
  private waterTexture: WebGLTexture | null = null;
  private canvas2d: HTMLCanvasElement;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private colors = { paper: [1, 1, 1], paperOut: [1, 1, 1], ink: [0, 0, 0], water: [0, 0, 1] } as Record<string, number[]>;
  private time = 0;
  private landVao: WebGLVertexArrayObject | null = null;
  private tileProgram: WebGLProgram | null = null;
  private tileVao: WebGLVertexArrayObject | null = null;
  private tileUniforms: Record<string, WebGLUniformLocation | null> = {};
  private dark = false;
  /** How much of the sheet is printed (0..1) and from where (sheet u, v): the opening reveal. */
  reveal = 1;
  revealAt: [number, number] = [0.5, 0.5];

  /** Start the opening print from a point of the sheet (u, v). */
  printFrom(u: number, v: number) {
    this.revealAt = [u, v];
    this.reveal = 0;
  }

  /** How far the print has to travel from its origin to the furthest corner, plus the soft edge. */
  get revealMax(): number {
    const [u, v] = this.revealAt;
    return Math.max(...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([cu, cv]) => Math.hypot(cu - u, (cv - v) * UA_DEPTH))) + 0.16;
  }

  constructor(private canvas: HTMLCanvasElement, private relief: UkraineRelief) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl) throw new Error("webgl2 unavailable");
    this.gl = gl;
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
    this.program = program;
    for (const name of ["uMvp", "uLift", "uScale", "uMap", "uWaterMap", "uPaper", "uPaperOut", "uInk", "uWater", "uLight", "uTime", "uZoom", "uReveal", "uRevealAt", "uRevealMax"]) {
      this.uniforms[name] = gl.getUniformLocation(program, name);
    }
    this.buildMesh();
    this.texture = gl.createTexture()!;
    this.canvas2d = document.createElement("canvas");
    this.canvas2d.width = 2048;
    this.canvas2d.height = Math.round(2048 * UA_DEPTH);
  }

  /**
   * The scene, ready to draw, without one long stop (1.72): relief, shaders and mesh,
   * print and water each in their own turn. The printed plate stays up meanwhile.
   * Null when the reader has already left. Throws where WebGL2 is unavailable.
   */
  static async prepare(canvas: HTMLCanvasElement, rows: number, pilot: PilotArea, alive: () => boolean): Promise<UkraineScene | null> {
    const relief = await ukraineRelief(rows);
    await breath();
    if (!alive()) return null;
    const scene = new UkraineScene(canvas, relief);
    for (const step of [() => scene.paint(readPalette(), pilot), () => { scene.waterTexture = scene.paintWater(); }]) {
      await breath();
      if (!alive()) { scene.dispose(); return null; }
      step();
    }
    await breath();
    if (!alive()) { scene.dispose(); return null; }
    return scene;
  }

  /**
   * Where the water is, one channel at the printed texture's resolution: the
   * rivers stay crisp when the reader zooms in, which a per-vertex value on the
   * relief grid could not do. Drawn once; it does not depend on the theme.
   */
  private paintWater(): WebGLTexture {
    const gl = this.gl;
    const W = this.canvas2d.width, H = this.canvas2d.height;
    const sheet = document.createElement("canvas");
    sheet.width = W; sheet.height = H;
    const ctx = sheet.getContext("2d")!;
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    const ring = new Path2D();
    UA_RING.forEach(([u, v], i) => (i ? ring.lineTo(u * W, v * H) : ring.moveTo(u * W, v * H)));
    ring.closePath();
    ctx.save(); ctx.clip(ring);
    ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#fff";
    // A soft bank: wide and faint first, then the full-strength channel.
    for (const [scale, alpha] of [[2, 0.22], [1.45, 0.5], [1, 1]]) {
      ctx.globalAlpha = alpha;
      for (const river of UA_RIVERS) {
        ctx.lineWidth = (3 + river.width * 6) * scale;
        ctx.beginPath();
        river.points.forEach(([lat, lng], i) => { const { u, v } = uvOf(lat, lng); return i ? ctx.lineTo(u * W, v * H) : ctx.moveTo(u * W, v * H); });
        ctx.stroke();
      }
    }
    ctx.restore();
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  private buildMesh() {
    const { gl, relief } = this;
    const { cols, rows, heights, land, water } = relief;
    const at = (r: number, c: number) => heights[Math.min(Math.max(r, 0), rows - 1) * cols + Math.min(Math.max(c, 0), cols - 1)];
    const stepX = 2 / (cols - 1), stepZ = (2 * UA_DEPTH) / (rows - 1);
    const data: number[] = [];
    const push = (x: number, y: number, z: number, u: number, v: number, gx: number, gz: number, w: number, l: number, side: number) =>
      data.push(x, y, z, u, v, gx, gz, w, l, side);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const u = c / (cols - 1), v = r / (rows - 1), i = r * cols + c;
      const gx = (at(r, c + 1) - at(r, c - 1)) / (2 * stepX);
      const gz = (at(r + 1, c) - at(r - 1, c)) / (2 * stepZ);
      push((u - 0.5) * 2, heights[i], (v - 0.5) * 2 * UA_DEPTH, u, v, gx, gz, water[i], land[i], 0);
    }
    const indices: number[] = [];
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
    this.count = indices.length;
    const base = data.length / 10;
    const edge: [number, number][] = [];
    for (let c = 0; c < cols; c++) edge.push([0, c]);
    for (let r = 1; r < rows; r++) edge.push([r, cols - 1]);
    for (let c = cols - 2; c >= 0; c--) edge.push([rows - 1, c]);
    for (let r = rows - 2; r >= 0; r--) edge.push([r, 0]);
    edge.forEach(([r, c], i) => {
      const u = c / (cols - 1), v = r / (rows - 1), x = (u - 0.5) * 2, z = (v - 0.5) * 2 * UA_DEPTH, t = i / edge.length;
      push(x, at(r, c), z, t, t, 0, 0, 0, 0, 1);
      push(x, -1, z, t, t + 0.02, 0, 0, 0, 0, 1);
    });
    this.skirtOffset = indices.length;
    for (let i = 0; i < edge.length - 1; i++) {
      const top = base + i * 2;
      indices.push(top, top + 1, top + 2, top + 2, top + 1, top + 3);
    }
    this.skirtCount = indices.length - this.skirtOffset;
    const vao = gl.createVertexArray();
    this.landVao = vao;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    const stride = 10 * 4;
    const attr = (name: string, size: number, offset: number) => {
      const loc = gl.getAttribLocation(this.program, name);
      if (loc < 0) return;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset * 4);
    };
    attr("aPos", 3, 0); attr("aUv", 2, 3); attr("aGrad", 2, 5); attr("aLand", 1, 8); attr("aSide", 1, 9);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indices), gl.STATIC_DRAW);
  }

  /** The printed layer: paper, the pilot region's wash, the border, rivers, seas and the plate frame. */
  paint(palette: UaPalette, pilot: PilotArea) {
    const paper = rgb(palette.paper), ink = rgb(palette.ink), ochre = rgb(palette.ochre);
    this.dark = palette.dark;
    const paperOut = palette.dark ? mixc(paper, ink, 0.07) : mixc(paper, ochre, 0.16); // warm sheet, not grey (1.72)
    const water = palette.dark ? mixc(paper, [0.42, 0.62, 0.66], 0.4) : mixc(paper, [0.27, 0.48, 0.53], 0.34);
    this.colors = { paper, paperOut, ink, water };
    const W = this.canvas2d.width, H = this.canvas2d.height;
    const ctx = this.canvas2d.getContext("2d")!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const ring = new Path2D();
    UA_RING.forEach(([u, v], i) => (i ? ring.lineTo(u * W, v * H) : ring.moveTo(u * W, v * H)));
    ring.closePath();
    ctx.fillStyle = css(paper);
    ctx.fill(ring);
    // The pilot: Kyiv and its oblast, an ochre wash with a soft edge.
    const { u: pu, v: pv } = uvOf(pilot.latitude, pilot.longitude);
    const pr = (pilot.radiusKm / 111) / (40.7 - 21.6) * W * 1.5;
    const glow = ctx.createRadialGradient(pu * W, pv * H, pr * 0.2, pu * W, pv * H, pr);
    glow.addColorStop(0, css(mixc(paper, ochre, 0.6)));
    glow.addColorStop(0.75, css(mixc(paper, ochre, 0.35)));
    glow.addColorStop(1, css(paper, 0));
    ctx.save(); ctx.clip(ring); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(pu * W, pv * H, pr, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.setLineDash([10, 7]); ctx.strokeStyle = css(ink, 0.55); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(pu * W, pv * H, pr * 0.82, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    // Rivers: an inked line under the moving water of the shader.
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const river of UA_RIVERS) {
      ctx.strokeStyle = css(ink, 0.5); ctx.lineWidth = 1 + river.width * 1.5;
      ctx.beginPath();
      river.points.forEach(([lat, lng], i) => { const { u, v } = uvOf(lat, lng); return i ? ctx.lineTo(u * W, v * H) : ctx.moveTo(u * W, v * H); });
      ctx.stroke();
    }
    // Border: a heavy outer rule and a fine inner one, as on an engraved sheet.
    ctx.strokeStyle = css(ink, 0.95); ctx.lineWidth = 5; ctx.stroke(ring);
    ctx.strokeStyle = css(ink, 0.5); ctx.lineWidth = 1.2;
    ctx.save(); ctx.clip(ring); ctx.lineWidth = 14; ctx.strokeStyle = css(mixc(paper, ink, 0.12)); ctx.stroke(ring); ctx.restore();
    // Seas, lettered like an old map.
    ctx.fillStyle = css(ink, 0.6);
    ctx.font = `italic 600 ${Math.round(W * 0.016)}px Georgia, serif`;
    ctx.textAlign = "center";
    const letter = (text: string, lat: number, lng: number, spacing: number) => {
      const { u, v } = uvOf(lat, lng);
      ctx.save(); ctx.translate(u * W, v * H);
      const chars = text.split(""); const step = W * 0.016 * spacing;
      chars.forEach((ch, i) => ctx.fillText(ch, (i - (chars.length - 1) / 2) * step, 0));
      ctx.restore();
    };
    letter("ЧОРНЕ МОРЕ", 44.25, 31.4, 0.95);
    letter("АЗОВСЬКЕ МОРЕ", 46.25, 36.9, 0.7);
    // Plate frame.
    ctx.strokeStyle = css(ink, 0.9); ctx.lineWidth = 6; ctx.strokeRect(10, 10, W - 20, H - 20);
    ctx.lineWidth = 2; ctx.strokeRect(26, 26, W - 52, H - 52);
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.canvas2d);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  height(u: number, v: number): number {
    return sampleUkraine(this.relief, u, v);
  }

  render(view: UaView, time: number): Mat4 {
    this.time = time;
    const { gl, canvas } = this;
    const low = (navigator.hardwareConcurrency || 4) <= 4 || (navigator as Navigator & { deviceMemory?: number }).deviceMemory === 2;
    const dpr = Math.min(window.devicePixelRatio || 1, low ? 1.25 : 1.8, Math.sqrt(2100000 / Math.max(1, view.width * view.height)));
    const w = Math.round(view.width * dpr), h = Math.round(view.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(this.program);
    gl.bindVertexArray(this.landVao);
    gl.disable(gl.BLEND);
    const mvp = uaCamera(view);
    const u = this.uniforms;
    gl.uniformMatrix4fv(u.uMvp, false, mvp);
    gl.uniform1f(u.uLift, view.lift);
    gl.uniform1f(u.uScale, UA_HEIGHT);
    gl.uniform1f(u.uZoom, view.zoom);
    gl.uniform3fv(u.uPaper, this.colors.paper);
    gl.uniform3fv(u.uPaperOut, this.colors.paperOut);
    gl.uniform3fv(u.uInk, this.colors.ink);
    gl.uniform3fv(u.uWater, this.colors.water);
    gl.uniform3fv(u.uLight, [-0.55, 0.75, -0.45]);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uReveal, this.reveal);
    gl.uniform2f(u.uRevealAt, this.revealAt[0], this.revealAt[1]);
    gl.uniform1f(u.uRevealMax, this.revealMax);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.uniform1i(u.uMap, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.waterTexture);
    gl.uniform1i(u.uWaterMap, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);
    gl.drawElements(gl.TRIANGLES, this.skirtCount, gl.UNSIGNED_INT, this.skirtOffset * 4);
    return mvp;
  }

  /** The GL context, for the tile cache to upload into. */
  get context(): WebGL2RenderingContext {
    return this.gl;
  }

  private setUpTiles() {
    const gl = this.gl;
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, TILE_VERT));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, TILE_FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
    this.tileProgram = program;
    for (const name of ["uMvp", "uBox", "uTile", "uRect", "uAlpha", "uChroma", "uPaper", "uInk"]) this.tileUniforms[name] = gl.getUniformLocation(program, name);
    this.tileVao = gl.createVertexArray();
    gl.bindVertexArray(this.tileVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "aCorner");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(this.landVao);
  }

  /** Street tiles over the land, after render() and with its matrix: stand-ins first, then the tiles themselves. */
  renderTiles(mvp: Mat4, draws: TileDraw[]) {
    if (!draws.length) return;
    if (!this.tileProgram) this.setUpTiles();
    const gl = this.gl, u = this.tileUniforms;
    gl.useProgram(this.tileProgram);
    gl.bindVertexArray(this.tileVao);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniformMatrix4fv(u.uMvp, false, mvp);
    gl.uniform3fv(u.uPaper, this.colors.paper);
    gl.uniform3fv(u.uInk, this.colors.ink);
    gl.uniform1f(u.uChroma, this.dark ? 0.3 : 0.5);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(u.uTile, 0);
    for (const d of draws) {
      gl.bindTexture(gl.TEXTURE_2D, d.texture);
      gl.uniform4f(u.uBox, d.box.x0, d.box.z0, d.box.x1, d.box.z1);
      gl.uniform3f(u.uRect, d.rect[0], d.rect[1], d.rect[2]);
      gl.uniform1f(u.uAlpha, d.alpha);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(this.landVao);
  }

  /** Free GPU objects but keep the context: React may mount the same canvas again (strict mode, fast refresh). */
  dispose() {
    this.gl.deleteTexture(this.texture);
    this.gl.deleteTexture(this.waterTexture);
    this.gl.deleteProgram(this.program);
    if (this.tileProgram) this.gl.deleteProgram(this.tileProgram);
  }
}
