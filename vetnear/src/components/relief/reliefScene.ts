// WebGL2 scene for the Kyiv relief, drawn as an engraving: hatching whose
// weight follows the hillshade (light from the north-west, as on printed
// maps), contour lines, a river with ripple strokes, and a printed plate with
// visible edges. No dependency. The component runs a frame loop only while the
// plate is on screen: the river's strokes drift downstream, cloud shadows cross
// the hills, and the district under the pointer rises a little off the plate.

import { RELIEF_DISTRICTS, type KyivRelief, sampleRelief, districtAt } from "@/lib/geo/kyivRelief";
import { DISTRICT_SHAPES, KYIV_MAP_VIEWBOX } from "@/lib/geo/kyivDistrictShapes";
import { invert, lookAt, multiply, perspective, project, type Mat4, type Vec3 } from "@/lib/geo/mat4";
import type { KyivDistrict } from "@/lib/types";

export const HEIGHT_SCALE = 0.21;
/** How far a district rises off the plate while it is in focus (world units). */
export const HOVER_RISE = 0.078;
const DEPTH = (KYIV_MAP_VIEWBOX.height / KYIV_MAP_VIEWBOX.width);


export interface Palette { paper: string; ink: string; ochre: string; dark: boolean }
export interface View {
  yaw: number; pitch: number; lift: number; width: number; height: number;
  /** Camera focus offset on the plate (world x, z) and zoom factor (1 = whole city). */
  fx?: number; fz?: number; zoom?: number;
}

const VERT = `#version 300 es
in vec3 aPos; in vec2 aUv; in vec2 aGrad; in float aWater; in float aSide; in float aHoverA; in float aHoverB;
uniform mat4 uMvp; uniform float uLift; uniform float uScale; uniform float uLiftA; uniform float uLiftB; uniform float uRise;
out vec2 vUv; out vec2 vGrad; out float vWater; out float vH; out float vSide; out float vRaised;
void main() {
  vec3 p = aPos;
  float raised = (aHoverA * uLiftA + aHoverB * uLiftB) * uLift;
  p.y = aPos.y < -0.5 ? -0.075 : aPos.y * uScale * uLift + raised * uRise;
  vUv = aUv; vGrad = aGrad * uScale * uLift; vWater = aWater; vH = aPos.y; vSide = aSide; vRaised = raised;
  gl_Position = uMvp * vec4(p, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv; in vec2 vGrad; in float vWater; in float vH; in float vSide; in float vRaised;
uniform sampler2D uMap; uniform vec3 uPaper; uniform vec3 uPaperOut; uniform vec3 uInk; uniform vec3 uWater;
uniform vec3 uLight; uniform float uLift; uniform float uTime;
out vec4 outColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
// Anti-aliased line mask: 1 on a line of half-width w (in periods), 0 between lines.
float lines(float c, float w) {
  if (w < 0.004) return 0.0;
  float d = abs(fract(c + 0.5) - 0.5);
  float aa = fwidth(c) * 0.75;
  return 1.0 - smoothstep(w - aa, w + aa, d);
}
void main() {
  vec4 map = texture(uMap, vUv);
  vec3 base = mix(uPaperOut, map.rgb, map.a);
  if (vSide > 0.5) {
    float edge = lines((vUv.x + vUv.y) * 150.0, 0.16);
    outColor = vec4(mix(mix(uPaperOut, uInk, 0.18), uInk, edge * 0.45), 1.0);
    return;
  }
  vec3 n = normalize(vec3(-vGrad.x, 1.0, -vGrad.y));
  float light = clamp(dot(n, normalize(uLight)), 0.0, 1.0);
  // Engraving logic: flat ground stays paper; only slopes turned away from the light are hatched.
  float flatLight = normalize(uLight).y;
  float shade = clamp((flatLight - light) * 3.4, 0.0, 1.0);
  float land = map.a * (1.0 - smoothstep(0.15, 0.6, vWater));
  float density = 250.0;
  float h1 = lines(dot(vUv, vec2(0.8, 0.6)) * density, min(shade, 0.85) * 0.32 * uLift);
  float h2 = lines(dot(vUv, vec2(-0.6, 0.8)) * density, max(shade - 0.6, 0.0) * 0.38 * uLift);
  float ink = (h1 * 0.62 + h2 * 0.45) * (0.16 + 0.84 * land);
  // Beyond the city limit: a quiet stipple, the margin of the printed sheet.
  float outside = (1.0 - map.a) * (1.0 - smoothstep(0.15, 0.6, vWater));
  vec2 cell = floor(vUv * 420.0);
  float dot1 = step(0.94, fract(sin(dot(cell, vec2(41.3, 289.1))) * 43758.5453));
  ink = max(ink, dot1 * outside * 0.26);
  float contour = lines(vH * 15.0, 0.055) * land * 0.42 * smoothstep(0.2, 0.9, uLift);
  ink = max(ink, contour);
  // Cloud shadows: soft patches of extra hatching that drift slowly over the city.
  float cloud = smoothstep(0.56, 0.86, noise(vUv * 2.6 + vec2(uTime * 0.011, uTime * 0.005)) * 0.7 + noise(vUv * 6.0 - vec2(uTime * 0.017, 0.0)) * 0.3);
  ink = max(ink, lines(dot(vUv, vec2(0.8, 0.6)) * density, cloud * 0.2 * uLift) * 0.5 * land);
  base *= 1.0 - cloud * 0.045 * land;
  // A district in focus stands on its own block of fresh paper.
  base = mix(base, uPaper, clamp(vRaised, 0.0, 1.0) * 0.35);
  float w = smoothstep(0.15, 0.6, vWater);
  if (w > 0.0) {
    base = mix(base, uWater, w * 0.92);
    // The Dnipro's strokes drift downstream (north to south), with a slow meander.
    float ripple = lines(vUv.y * 230.0 - uTime * 0.32 + sin(vUv.x * 40.0 + uTime * 0.35) * 0.35, 0.09);
    ink = mix(ink, ripple * 0.42, w);
  }
  float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
  base *= 0.984 + grain * 0.03;
  outColor = vec4(mix(base, uInk, clamp(ink, 0.0, 1.0)), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
  return shader;
}

function rgb(color: string): [number, number, number] {
  const c = color.trim();
  if (c.startsWith("#")) {
    const hex = c.length === 4 ? c.slice(1).split("").map((x) => x + x).join("") : c.slice(1, 7);
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  }
  const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0];
  return [m[0] / 255, m[1] / 255, m[2] / 255];
}
/** Smoothstep: the block lifts gently off the plate and lands gently back. */
const ease3 = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t) as [number, number, number];
const css = (c: number[], alpha = 1) => `rgba(${c.map((v) => Math.round(v * 255)).join(",")},${alpha})`;

/** World position of a map point (u, v in 0..1) at relative height h. */
export function worldOf(u: number, v: number, h: number, lift: number): Vec3 {
  return [(u - 0.5) * 2, h * HEIGHT_SCALE * lift, (v - 0.5) * 2 * DEPTH];
}

export function cameraMatrix(view: View): Mat4 {
  const aspect = view.width / Math.max(view.height, 1);
  const distance = (5.04 + Math.abs(Math.sin(view.yaw * 2)) * .94) / Math.min(aspect, 1) / (view.zoom ?? 1);
  const fx = view.fx ?? 0, fz = view.fz ?? 0;
  const eye: Vec3 = [
    fx + distance * Math.cos(view.pitch) * Math.sin(view.yaw),
    distance * Math.sin(view.pitch),
    fz + distance * Math.cos(view.pitch) * Math.cos(view.yaw),
  ];
  return multiply(perspective((27 * Math.PI) / 180, aspect, 0.1, 20), lookAt(eye, [fx, 0.025, 0.06 + fz], [0, 1, 0]));
}

export class ReliefScene {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private count = 0;
  private skirtCount = 0;
  private skirtOffset = 0;
  private texture: WebGLTexture;
  private canvas2d: HTMLCanvasElement;
  private textureSize: number;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private palette: Palette | null = null;
  private colors = { paper: [1, 1, 1], paperOut: [1, 1, 1], ink: [0, 0, 0], water: [0, 0, 1] } as Record<string, number[]>;
  private vertexCount = 0;
  private hoverBuffers: [WebGLBuffer, WebGLBuffer] | null = null;
  private hoverMasks: [Float32Array, Float32Array] = [new Float32Array(0), new Float32Array(0)];
  private hoverOf: [KyivDistrict | null, KyivDistrict | null] = [null, null];
  /** Rise of each slot, 0..1: slot 0 is the district coming up, slot 1 the one going down. */
  private rise: [number, number] = [0, 0];
  private time = 0;

  constructor(private canvas: HTMLCanvasElement, private relief: KyivRelief) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
    if (!gl) throw new Error("webgl2 unavailable");
    this.gl = gl;
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
    this.program = program;
    for (const name of ["uMvp", "uLift", "uScale", "uMap", "uPaper", "uPaperOut", "uInk", "uWater", "uLight", "uTime", "uLiftA", "uLiftB", "uRise"]) {
      this.uniforms[name] = gl.getUniformLocation(program, name);
    }
    this.buildMesh();
    this.texture = gl.createTexture()!;
    this.canvas2d = document.createElement("canvas");
    this.textureSize = relief.size > 140 ? 1024 : 768;
    this.canvas2d.width = this.canvas2d.height = this.textureSize;
  }

  private buildMesh() {
    const { gl, relief } = this;
    const { size, heights, water } = relief;
    const s = size - 1;
    const step = 2 / s;
    // Smooth the water mask a little so banks read as drawn lines, not pixels.
    const wet = new Float32Array(size * size);
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      let sum = 0, n = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if (rr < 0 || cc < 0 || rr > s || cc > s) continue;
        sum += water[rr * size + cc]; n++;
      }
      wet[r * size + c] = sum / n;
    }
    const at = (r: number, c: number) => heights[Math.min(Math.max(r, 0), s) * size + Math.min(Math.max(c, 0), s)];
    const data: number[] = [];
    const push = (x: number, y: number, z: number, u: number, v: number, gx: number, gz: number, w: number, side: number) =>
      data.push(x, y, z, u, v, gx, gz, w, side);
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      const u = c / s, v = r / s;
      const gx = (at(r, c + 1) - at(r, c - 1)) / (2 * step);
      const gz = (at(r + 1, c) - at(r - 1, c)) / (2 * step * DEPTH);
      push((u - 0.5) * 2, at(r, c), (v - 0.5) * 2 * DEPTH, u, v, gx, gz, wet[r * size + c], 0);
    }
    const indices: number[] = [];
    for (let r = 0; r < s; r++) for (let c = 0; c < s; c++) {
      const a = r * size + c, b = a + 1, d = a + size, e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
    this.count = indices.length;
    // Plate edges: four strips from the surface down to the board's underside.
    const base = data.length / 9;
    const edge: [number, number][] = [];
    for (let c = 0; c <= s; c++) edge.push([0, c]);
    for (let r = 1; r <= s; r++) edge.push([r, s]);
    for (let c = s - 1; c >= 0; c--) edge.push([s, c]);
    for (let r = s - 1; r >= 0; r--) edge.push([r, 0]);
    edge.forEach(([r, c], i) => {
      const u = c / s, v = r / s, x = (u - 0.5) * 2, z = (v - 0.5) * 2 * DEPTH;
      const t = i / edge.length;
      push(x, at(r, c), z, t, t, 0, 0, 0, 1);
      push(x, -1, z, t, t + 0.02, 0, 0, 0, 1);
    });
    this.skirtOffset = indices.length;
    for (let i = 0; i < edge.length - 1; i++) {
      const top = base + i * 2, bottom = top + 1, nextTop = top + 2, nextBottom = top + 3;
      indices.push(top, bottom, nextTop, nextTop, bottom, nextBottom);
    }
    this.skirtCount = indices.length - this.skirtOffset;

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    const stride = 9 * 4;
    const attr = (name: string, size: number, offset: number) => {
      const loc = gl.getAttribLocation(this.program, name);
      if (loc < 0) return;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset * 4);
    };
    attr("aPos", 3, 0); attr("aUv", 2, 3); attr("aGrad", 2, 5); attr("aWater", 1, 7); attr("aSide", 1, 8);
    this.vertexCount = data.length / 9;
    this.hoverMasks = [new Float32Array(this.vertexCount), new Float32Array(this.vertexCount)];
    const hoverBuffers = [gl.createBuffer()!, gl.createBuffer()!] as [WebGLBuffer, WebGLBuffer];
    ["aHoverA", "aHoverB"].forEach((name, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, hoverBuffers[i]);
      gl.bufferData(gl.ARRAY_BUFFER, this.hoverMasks[i], gl.DYNAMIC_DRAW);
      const loc = gl.getAttribLocation(this.program, name);
      if (loc < 0) return;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 1, gl.FLOAT, false, 0, 0);
    });
    this.hoverBuffers = hoverBuffers;
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indices), gl.STATIC_DRAW);
  }

  /** Paint the printed layer: paper, district washes, borders, the plate frame. */
  paint(palette: Palette, hovered: KyivDistrict | null, selected: KyivDistrict | null) {
    this.palette = palette;
    const paper = rgb(palette.paper), ink = rgb(palette.ink), ochre = rgb(palette.ochre);
    const paperOut = mix(paper, ink, palette.dark ? 0.06 : 0.045);
    const water = palette.dark ? mix(paper, [0.37, 0.69, 0.73], 0.54) : mix(paper, [0.21, 0.47, 0.53], 0.52);
    this.colors = { paper, paperOut, ink, water };
    const ctx = this.canvas2d.getContext("2d")!;
    const TEXTURE_SIZE = this.textureSize;
    const k = TEXTURE_SIZE / KYIV_MAP_VIEWBOX.width;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
    // Plate frame: a double rule, as on an engraved sheet.
    ctx.strokeStyle = css(ink, 0.9);
    ctx.lineWidth = 3; ctx.strokeRect(10, 10, TEXTURE_SIZE - 20, TEXTURE_SIZE - 20);
    ctx.lineWidth = 1.2; ctx.strokeRect(20, 20, TEXTURE_SIZE - 40, TEXTURE_SIZE - 40);
    ctx.setTransform(k, 0, 0, TEXTURE_SIZE / KYIV_MAP_VIEWBOX.height, 0, 0);
    const paths = RELIEF_DISTRICTS.map((d) => [d, new Path2D(DISTRICT_SHAPES[d].path)] as const);
    // City outline: a heavy stroke under the fills leaves only its outer half.
    ctx.strokeStyle = css(ink, 0.95); ctx.lineWidth = 3.2 / k; ctx.lineJoin = "round";
    for (const [, p] of paths) ctx.stroke(p);
    for (const [d, p] of paths) {
      const wash = d === selected ? 0.55 : d === hovered ? 0.38 : 0;
      const tint = rgb(DISTRICT_SHAPES[d].color);
      ctx.fillStyle = css(wash ? mix(paper, ochre, .82) : mix(paper, tint, palette.dark ? .2 : .4));
      ctx.fill(p, "evenodd");
    }
    ctx.strokeStyle = css(ink, 0.72); ctx.lineWidth = 1.4 / k;
    for (const [, p] of paths) ctx.stroke(p);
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

  /** The district in focus: it rises while the previous one settles back. */
  setFocus(district: KyivDistrict | null) {
    if (district === this.hoverOf[0]) return;
    const gl = this.gl;
    // Slot 0 (rising) becomes slot 1 (settling) and keeps its current height.
    this.hoverMasks.reverse(); this.hoverOf.reverse(); this.rise.reverse();
    if (this.hoverBuffers) this.hoverBuffers.reverse();
    this.bindHoverAttributes();
    if (district === this.hoverOf[0]) return; // back to the one that was settling
    this.hoverOf[0] = district;
    this.rise[0] = 0;
    const mask = this.hoverMasks[0];
    mask.fill(0);
    if (district) {
      const { size, district: cells, water } = this.relief;
      const index = RELIEF_DISTRICTS.indexOf(district) + 1;
      const s = size - 1;
      // Soft edge: the block's walls lean over one grid cell instead of tearing the mesh.
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
        let sum = 0, n = 0;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          const rr = r + dr, cc = c + dc;
          if (rr < 0 || cc < 0 || rr > s || cc > s) continue;
          const i = rr * size + cc;
          sum += cells[i] === index && !water[i] ? 1 : 0; n++;
        }
        mask[r * size + c] = sum / n;
      }
    }
    if (this.hoverBuffers) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.hoverBuffers[0]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, mask);
    }
  }

  private bindHoverAttributes() {
    const gl = this.gl;
    if (!this.hoverBuffers) return;
    ["aHoverA", "aHoverB"].forEach((name, i) => {
      const loc = gl.getAttribLocation(this.program, name);
      if (loc < 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.hoverBuffers![i]);
      gl.vertexAttribPointer(loc, 1, gl.FLOAT, false, 0, 0);
    });
  }

  /** Advance the scene's own motion. Returns true while a district is still rising or settling. */
  tick(dt: number, time: number): boolean {
    this.time = time;
    const k = 1 - Math.exp(-dt / 0.2);
    const target0 = this.hoverOf[0] ? 1 : 0;
    this.rise[0] += (target0 - this.rise[0]) * k;
    this.rise[1] += (0 - this.rise[1]) * k;
    return Math.abs(target0 - this.rise[0]) > 0.002 || this.rise[1] > 0.002;
  }

  /** Current extra height (world units) of a plate point, for picking and labels. */
  raisedAt(u: number, v: number, lift: number): number {
    const s = this.relief.size - 1;
    const i = Math.round(Math.min(Math.max(v, 0), 1) * s) * this.relief.size + Math.round(Math.min(Math.max(u, 0), 1) * s);
    return (this.hoverMasks[0][i] * ease3(this.rise[0]) + this.hoverMasks[1][i] * ease3(this.rise[1])) * HOVER_RISE * lift;
  }

  render(view: View): Mat4 {
    const { gl, canvas } = this;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const w = Math.round(view.width * dpr), h = Math.round(view.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(this.program);
    const mvp = cameraMatrix(view);
    const u = this.uniforms;
    gl.uniformMatrix4fv(u.uMvp, false, mvp);
    gl.uniform1f(u.uLift, view.lift);
    gl.uniform1f(u.uScale, HEIGHT_SCALE);
    gl.uniform3fv(u.uPaper, this.colors.paper);
    gl.uniform3fv(u.uPaperOut, this.colors.paperOut);
    gl.uniform3fv(u.uInk, this.colors.ink);
    gl.uniform3fv(u.uWater, this.colors.water);
    gl.uniform3fv(u.uLight, [-0.55, 0.75, -0.45]);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uLiftA, ease3(this.rise[0]));
    gl.uniform1f(u.uLiftB, ease3(this.rise[1]));
    gl.uniform1f(u.uRise, HOVER_RISE);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.uniform1i(u.uMap, 0);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);
    gl.drawElements(gl.TRIANGLES, this.skirtCount, gl.UNSIGNED_INT, this.skirtOffset * 4);
    return mvp;
  }

  /** District under a canvas point (CSS pixels), by marching the view ray over the heightfield. */
  pick(view: View, x: number, y: number): KyivDistrict | null {
    const inv = invert(cameraMatrix(view));
    if (!inv) return null;
    const nx = (x / view.width) * 2 - 1, ny = 1 - (y / view.height) * 2;
    const near = project(inv, [nx, ny, -1]), far = project(inv, [nx, ny, 1]);
    for (let i = 0; i <= 400; i++) {
      const t = i / 400;
      const px = near.x + (far.x - near.x) * t, py = near.y + (far.y - near.y) * t, pz = near.z + (far.z - near.z) * t;
      const u = px / 2 + 0.5, v = pz / (2 * DEPTH) + 0.5;
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      if (py <= sampleRelief(this.relief, u, v) * HEIGHT_SCALE * view.lift + this.raisedAt(u, v, view.lift) + 0.002) return districtAt(this.relief, u, v);
    }
    return null;
  }

  /** Screen position (CSS px) of each district's label anchor. */
  anchors(mvp: Mat4, view: View): Record<KyivDistrict, { x: number; y: number }> {
    const out = {} as Record<KyivDistrict, { x: number; y: number }>;
    for (const d of RELIEF_DISTRICTS) {
      const { cx, cy } = DISTRICT_SHAPES[d];
      const u = cx / KYIV_MAP_VIEWBOX.width, v = cy / KYIV_MAP_VIEWBOX.height;
      const w = worldOf(u, v, sampleRelief(this.relief, u, v) + 0.02, view.lift);
      w[1] += this.raisedAt(u, v, view.lift);
      const p = project(mvp, w);
      out[d] = { x: (p.x * 0.5 + 0.5) * view.width, y: (0.5 - p.y * 0.5) * view.height };
    }
    return out;
  }

  get currentPalette() { return this.palette; }

  dispose() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
