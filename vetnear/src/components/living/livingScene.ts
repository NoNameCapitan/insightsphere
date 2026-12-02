// A living scene (1.51): one engraving, gently alive and in depth (WebGL 1).
//
// The picture is never cut: depth is a smooth map, so a tilt warps the plate
// continuously (things far away slide one way, things near the other) and no
// seam can open. On top of that, from the scene's own maps
// (scripts/atlas-living-scenes.py): fur and feathers bend across their own
// strands, water drifts, leaves shiver, clouds sail, starlight twinkles. A
// few "actors" give each scene its gestures: a breath, a sniff, a twitching
// nose, a compass needle that trembles. At uLive = 0 the frame is the
// engraving itself.

export interface SceneImages { picture: HTMLImageElement; flow: HTMLImageElement; map: HTMLImageElement }

export interface SceneTuning {
  /** Plate shift per unit of tilt and depth, in engraving pixels. */
  depthPx: number;
  /** How far a strand tip bends in a full gust, in engraving pixels. */
  furPx: number;
  /** Where the wind comes from (the fur leans this way). */
  wind: [number, number];
}

export const ACTORS = 4;

export interface SceneState {
  time: number;
  live: number;
  tilt: [number, number];
  /** Per actor, in engraving pixels: centre and radii of its region. */
  actorGeom: Float32Array;
  /** Per actor: scale x, scale y, rotation (rad), swell (sniff). */
  actorMove: Float32Array;
  /** Per actor: shift x, y (px). */
  actorShift: Float32Array;
  /** Pointer breeze: x, y (plate units), vx, vy; and its strength. */
  breeze: Float32Array;
  breezeLife: number;
}

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uPicture, uFlow, uMap;
uniform float uTime, uLive, uDepthPx, uFurPx, uBreezeLife;
uniform vec2 uTilt, uWind;
uniform vec4 uActorGeom[${ACTORS}];
uniform vec4 uActorMove[${ACTORS}];
uniform vec4 uActorShift[${ACTORS}];
uniform vec4 uBreeze;

const vec2 SIZE = vec2(1100.0, 883.0);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  float t = uTime;
  // A slight overscan so the depth move never shows an edge.
  vec2 uv = 0.5 + (vUv - 0.5) / (1.0 + 0.022 * uLive);

  // ── Depth: a smooth warp, far things one way, near things the other.
  float depth = texture2D(uMap, uv).b;
  uv -= uTilt * (depth - 0.5) * uDepthPx / SIZE * uLive;

  // ── Actors: each moves the plate inside its own soft region.
  vec2 px = uv * SIZE;
  for (int i = 0; i < ${ACTORS}; i++) {
    vec4 g = uActorGeom[i];
    if (g.z < 1.0) continue;
    vec2 n = (px - g.xy) / g.zw;
    float w = (1.0 - smoothstep(0.55, 1.0, length(n))) * uLive;
    if (w <= 0.0) continue;
    vec4 m = uActorMove[i];
    float a = -m.z * w;
    n = vec2(cos(a) * n.x - sin(a) * n.y, sin(a) * n.x + cos(a) * n.y);           // rotate in the region's own ellipse
    n /= mix(vec2(1.0), m.xy, w);                                                // breathe, fluff
    n *= 1.0 - m.w * w * max(0.0, 1.0 - dot(n, n));                               // swell (a sniff)
    px = g.xy + n * g.zw - uActorShift[i].xy * w;
  }
  uv = px / SIZE;

  vec4 sc = texture2D(uMap, uv);
  float clouds = sc.a * 2.0 - 1.0;
  vec2 p = uv * vec2(1.25, 1.0);
  vec2 off = vec2(0.0);
  if (clouds > 0.004) {
    vec2 q = p * vec2(2.2, 4.0) + vec2(t * 0.035, 0.0);
    off += (vec2(noise(q), noise(q + 7.3) * 0.5) - vec2(0.5, 0.25)) * 5.0 * clouds + vec2(sin(t * 0.05) * 2.0, 0.0) * clouds;
  }
  if (sc.r > 0.004) {
    vec2 q = p * vec2(4.0, 15.0) + vec2(t * 0.16, 0.0);
    off += vec2((noise(q) - 0.5) * 1.3, noise(q * 1.8 + vec2(3.1, t * 0.08)) - 0.5) * 2.2 * sc.r;
  }
  if (sc.g > 0.004) {
    float gust = smoothstep(0.3, 0.9, noise(vec2(p.x * 1.2 - t * 0.26, 1.7)));
    vec2 shiver = vec2(noise(p * 32.0 + vec2(t * 0.9, t * 0.4)), noise(p * 32.0 + vec2(5.2 - t * 0.7, 1.3 + t * 0.5))) - 0.5;
    off += (shiver * (0.5 + 0.7 * gust) + vec2(0.45, -0.12) * gust) * 2.3 * sc.g;
  }
  // ── Fur and feathers bend across their own strands.
  vec4 fl = texture2D(uFlow, uv);
  if (fl.b > 0.004) {
    float gust = 0.35 + 0.65 * smoothstep(0.15, 0.85, noise(vec2(p.x * 1.3 - t * 0.25, p.y * 0.9 + t * 0.05)));
    float wave = sin(t * 2.2 + noise(p * 6.0) * 6.2831);
    vec2 wind = normalize(uWind);
    vec2 side = vec2(-wind.y, wind.x);
    float flick = noise(p * 11.0 + vec2(-t * 0.9, t * 0.3)) - 0.5;
    vec2 w = wind * gust * (0.5 + 0.5 * wave) + side * (flick * 1.1 + 0.25 * wave) * gust;
    vec2 d = (uv - uBreeze.xy) * SIZE / 140.0;
    w += uBreeze.zw * uBreezeLife * exp(-dot(d, d));
    float c2 = fl.r * 2.0 - 1.0, s2 = fl.g * 2.0 - 1.0;
    vec2 across = 0.5 * vec2((1.0 + c2) * w.x + s2 * w.y, s2 * w.x + (1.0 - c2) * w.y);
    off += (across * 0.85 + w * 0.15) * fl.b * uFurPx;
  }
  vec3 col = texture2D(uPicture, uv - off * uLive / SIZE).rgb;
  // ── Starlight: a slow breathing glow, each light out of step with the next.
  float light = fl.a * 2.0 - 1.0;
  if (light > 0.004) col *= 1.0 + light * uLive * (0.1 + 0.12 * sin(t * 1.9 + noise(uv * 9.0) * 6.2831));
  gl_FragColor = vec4(col, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
  return shader;
}

const UNIFORMS = ["uPicture", "uFlow", "uMap", "uTime", "uLive", "uDepthPx", "uFurPx", "uBreezeLife", "uTilt", "uWind", "uActorGeom", "uActorMove", "uActorShift", "uBreeze"] as const;
const ARRAYS = new Set(["uActorGeom", "uActorMove", "uActorShift"]);

export class LivingScene {
  private gl: WebGLRenderingContext;
  private u = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  private textures: WebGLTexture[] = [];
  private sourceWidth: number;

  constructor(private canvas: HTMLCanvasElement, images: SceneImages, tuning: SceneTuning) {
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "low-power" });
    if (!gl) throw new Error("webgl unavailable");
    this.gl = gl;
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
    gl.useProgram(program);
    for (const name of UNIFORMS) this.u[name] = gl.getUniformLocation(program, ARRAYS.has(name) ? `${name}[0]` : name);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ([["picture", "uPicture"], ["flow", "uFlow"], ["map", "uMap"]] as const).forEach(([key, uniform], unit) => {
      this.textures.push(this.upload(images[key], unit));
      gl.uniform1i(this.u[uniform], unit);
    });
    gl.uniform1f(this.u.uDepthPx, tuning.depthPx);
    gl.uniform1f(this.u.uFurPx, tuning.furPx);
    gl.uniform2f(this.u.uWind, tuning.wind[0], tuning.wind[1]);
    this.sourceWidth = images.picture.naturalWidth;
  }

  private upload(source: HTMLImageElement, unit: number) {
    const gl = this.gl;
    const texture = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  resize(cssWidth: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(Math.min(cssWidth * dpr, this.sourceWidth)));
    const h = Math.max(1, Math.round((w * 883) / 1100));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.gl.viewport(0, 0, w, h);
  }

  render(s: SceneState) {
    const { gl, u } = this;
    gl.uniform1f(u.uTime, s.time);
    gl.uniform1f(u.uLive, s.live);
    gl.uniform2f(u.uTilt, s.tilt[0], s.tilt[1]);
    gl.uniform4fv(u.uActorGeom, s.actorGeom);
    gl.uniform4fv(u.uActorMove, s.actorMove);
    gl.uniform4fv(u.uActorShift, s.actorShift);
    gl.uniform4fv(u.uBreeze, s.breeze);
    gl.uniform1f(u.uBreezeLife, s.breezeLife);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  dispose() {
    for (const texture of this.textures) this.gl.deleteTexture(texture);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
