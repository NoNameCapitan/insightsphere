// The home engraving as one living plate (WebGL 1, one quad).
//
// The picture is two clean plates cut from the engraving (the city, the
// animals; scripts/atlas-hero-plates.py), inked for the day or for the night
// (scripts/atlas-prints.py) and composed here in one pass, so nothing can slip
// out of register. A camera tilt moves each plate by its depth: the city far,
// the animals near, the dog's muzzle nearest. Because the city plate is clean
// behind the animals, the depth move never shows a seam. Fur bends across its
// own strands (a strand-axis field from the engraving), most at the tips, with
// a wave running from root to tip; gusts roll in from the west and the reader's
// pointer adds its own breeze. The dog sniffs, the cat blinks, both breathe,
// the Dnipro drifts and the leaves shiver. At uLive = 0 the frame is the
// engraving itself. (Until 1.62 a brass astrolabe hung between the two.)

export interface HeroImages {
  bg: HTMLImageElement;
  animals: HTMLImageElement;
  fur: HTMLImageElement;
  scene: HTMLImageElement;
}

export interface HeroState {
  time: number;
  /** 0 → 1: from the still engraving to the living plate. */
  live: number;
  tilt: [number, number];
  breath: number;
  sniff: number;
  blink: number;
  /** Up to four breezes: [x, y, vx, vy] in plate units, with their strength 0..1. */
  gusts: Float32Array;
  gustLife: Float32Array;
}

export const GUSTS = 4;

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
uniform sampler2D uBg, uAnimals, uFur, uScene;
uniform float uTime, uLive, uBreath, uSniff, uBlink;
uniform vec3 uLid;                      // the cream of the eyelid: full by day, dimmed at night
uniform vec2 uTilt;
uniform vec4 uGust[${GUSTS}];
uniform float uGustLife[${GUSTS}];

const vec2 SIZE = vec2(1100.0, 880.0);
const vec2 DEPTH_PX = vec2(10.0, 7.5);   // plate shift per unit of tilt and depth
const float FUR_PX = 4.2;               // how far a strand tip bends in a full gust

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
vec2 depthShift(float depth) { return uTilt * (depth - 0.6) * DEPTH_PX / SIZE * uLive; }
float inPlate(vec2 uv) { return step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0); }

// The cat's eyelid: cream fur with fine hatching and an inked lash line.
vec4 lid(vec2 uv, vec2 centre, vec2 radius, float angle) {
  if (uBlink < 0.01) return vec4(0.0);
  vec2 q = uv * SIZE - centre;
  float ca = cos(angle), sa = sin(angle);
  vec2 n = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y) / radius;
  float inside = 1.0 - smoothstep(0.9, 1.02, length(n));
  float edge = -1.0 + 2.0 * uBlink;
  float aa = 1.2 / radius.y;
  float cover = 1.0 - smoothstep(edge - aa, edge + aa, n.y);
  float t = clamp((n.y + 1.0) / max(2.0 * uBlink, 0.01), 0.0, 1.0);
  vec3 fur = mix(vec3(0.851, 0.741, 0.498), vec3(0.937, 0.851, 0.639), smoothstep(0.0, 0.55, t));
  fur = mix(fur, vec3(0.961, 0.894, 0.702), smoothstep(0.55, 1.0, t));
  float h = dot(uv * SIZE, vec2(0.469, 0.883)) / 5.0;
  float line = 1.0 - smoothstep(0.12, 0.26, abs(fract(h) - 0.5));
  fur = mix(fur * uLid, vec3(0.235, 0.353, 0.235), line * 0.45 * (1.0 - smoothstep(0.45, 0.8, t)));
  float lash = 1.0 - smoothstep(1.1, 2.3, abs((n.y - edge) * radius.y));
  fur = mix(fur, vec3(0.11, 0.204, 0.153), lash);
  return vec4(fur, inside * max(cover, lash * step(edge - 0.2, n.y)));
}

void main() {
  vec2 uv = vUv;
  float t = uTime;

  // ── The city: far away, a little overscanned so its edges never show.
  float dCity = 0.05 + 0.22 * smoothstep(0.62, 1.0, uv.y);
  vec2 pivot = vec2(0.28, 0.78);
  float zoom = 1.0 + uLive * (0.03 + 0.01 * sin(t * 0.11));
  vec2 ub = pivot + (uv - depthShift(dCity) - pivot) / zoom;
  vec3 sc = texture2D(uScene, ub).rgb;
  vec2 p = ub * vec2(1.25, 1.0);
  vec2 off = vec2(0.0);
  if (sc.r > 0.004) {
    vec2 q = p * vec2(4.0, 15.0) + vec2(t * 0.16, 0.0);
    off += vec2((noise(q) - 0.5) * 1.3, noise(q * 1.8 + vec2(3.1, t * 0.08)) - 0.5) * 2.2 * sc.r;
  }
  if (sc.g > 0.004) {
    float gust = smoothstep(0.3, 0.9, noise(vec2(p.x * 1.2 - t * 0.26, 1.7)));
    vec2 shiver = vec2(noise(p * 32.0 + vec2(t * 0.9, t * 0.4)), noise(p * 32.0 + vec2(5.2 - t * 0.7, 1.3 + t * 0.5))) - 0.5;
    off += (shiver * (0.5 + 0.7 * gust) + vec2(0.45, -0.12) * gust) * 2.3 * sc.g;
  }
  vec3 col = texture2D(uBg, ub - off * uLive / SIZE).rgb;
  col += sc.r * (noise(p * vec2(8.0, 38.0) + vec2(t * 0.26, 0.0)) - 0.5) * 0.035 * uLive;

  // ── The animals: nearest; they breathe from the shoulders.
  float dAnimals = texture2D(uScene, uv).b;
  vec2 ua = uv - depthShift(dAnimals);
  vec2 chest = vec2(0.62, 1.0);
  ua = chest + (ua - chest) / (1.0 + uBreath * uLive * vec2(0.006, 0.013));

  vec4 fur = texture2D(uFur, ua);
  vec2 bend = vec2(0.0);
  if (fur.b > 0.004) {
    vec2 fp = ua * vec2(1.25, 1.0);
    float gust = 0.3 + 0.7 * smoothstep(0.15, 0.85, noise(vec2(fp.x * 1.3 - t * 0.28, fp.y * 0.9 + t * 0.05)));
    float root = fur.a * 2.0 - 1.0;  // stored as 0.5 + 0.5·d so alpha never reaches 0
    float wave = sin(t * 2.4 - (1.0 - root) * 5.5 + noise(fp * 5.0) * 6.2831);
    vec2 wind = normalize(vec2(1.0, -0.32));
    vec2 side = vec2(-wind.y, wind.x);
    float flick = noise(fp * 11.0 + vec2(-t * 1.0, t * 0.3)) - 0.5;
    vec2 w = wind * gust * (0.5 + 0.5 * wave) + side * (flick * 1.1 + 0.25 * wave) * gust;
    for (int i = 0; i < ${GUSTS}; i++) {
      vec2 d = (ua - uGust[i].xy) * SIZE / 150.0;
      w += uGust[i].zw * uGustLife[i] * exp(-dot(d, d));
    }
    // Bend across the strand (n n^T w): a strand swings sideways, it never shrinks.
    float c2 = fur.r * 2.0 - 1.0, s2 = fur.g * 2.0 - 1.0;
    vec2 across = 0.5 * vec2((1.0 + c2) * w.x + s2 * w.y, s2 * w.x + (1.0 - c2) * w.y);
    bend = (across * 0.85 + w * 0.15) * fur.b * FUR_PX * uLive;
  }
  vec2 uf = ua - bend / SIZE;
  // The dog draws the air in: the nose swells a breath.
  vec2 dn = (uf - vec2(192.0, 283.0) / SIZE) * SIZE;
  uf -= dn / SIZE * uSniff * uLive * 0.07 * exp(-dot(dn, dn) / 2700.0);
  vec4 animals = texture2D(uAnimals, uf) * inPlate(uf);

  // The cat's slow blink, drawn on the face itself so it stays in register.
  vec4 l1 = lid(ua, vec2(799.0, 510.0), vec2(31.0, 18.0), 0.0);
  vec4 l2 = lid(ua, vec2(931.0, 482.0), vec2(27.0, 20.0), -0.2094);
  animals.rgb = mix(animals.rgb, l1.rgb * animals.a, l1.a);
  animals.rgb = mix(animals.rgb, l2.rgb * animals.a, l2.a);

  col = animals.rgb + col * (1.0 - animals.a);
  gl_FragColor = vec4(col, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
  return shader;
}

const UNIFORMS = ["uBg", "uAnimals", "uFur", "uScene", "uTime", "uLive", "uBreath", "uSniff", "uBlink", "uLid", "uTilt", "uGust", "uGustLife"] as const;
/** Texture units, in order; the two ink plates are the ones a change of theme replaces. */
const PLATES: [keyof HeroImages, (typeof UNIFORMS)[number], boolean][] = [
  ["bg", "uBg", false], ["animals", "uAnimals", true], ["fur", "uFur", false], ["scene", "uScene", false],
];

export class HeroPlate {
  private gl: WebGLRenderingContext;
  private u = {} as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  private textures: WebGLTexture[] = [];
  private sourceWidth: number;

  constructor(private canvas: HTMLCanvasElement, images: HeroImages, night = false) {
    // The plate is opaque, yet alpha stays on: whatever a compositor leaves out, the still print under it shows.
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "low-power" });
    if (!gl) throw new Error("webgl unavailable");
    this.gl = gl;
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
    gl.useProgram(program);
    for (const name of UNIFORMS) this.u[name] = gl.getUniformLocation(program, name === "uGust" || name === "uGustLife" ? `${name}[0]` : name);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    PLATES.forEach(([key, uniform, premultiply], unit) => {
      this.textures.push(this.upload(images[key], unit, premultiply));
      gl.uniform1i(this.u[uniform], unit);
    });
    this.setLid(night);
    this.sourceWidth = images.bg.naturalWidth;
  }

  /** The same block in the other ink: new plates for the city and the animals, nothing else moves. */
  ink(images: Pick<HeroImages, "bg" | "animals">, night: boolean) {
    PLATES.forEach(([key, , premultiply], unit) => {
      if (key === "bg" || key === "animals") this.upload(images[key], unit, premultiply, this.textures[unit]);
    });
    this.setLid(night);
  }

  private setLid(night: boolean) {
    if (night) this.gl.uniform3f(this.u.uLid, 0.9, 0.93, 0.98);
    else this.gl.uniform3f(this.u.uLid, 1, 1, 1);
  }

  private upload(source: HTMLImageElement, unit: number, premultiply: boolean, texture = this.gl.createTexture()!) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  /**
   * Match the drawing buffer to the displayed size, never beyond the plates' own
   * pixels. `cssHeight` is the part of the plate in sight, from its top: a phone
   * crops the shoulders, and what is cropped is not drawn.
   */
  resize(cssWidth: number, cssHeight = cssWidth * 0.8) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(Math.min(cssWidth * dpr, this.sourceWidth)));
    const full = Math.max(1, Math.round(w * 0.8));
    const shown = Math.min(Math.floor(cssHeight), cssWidth * 0.8);
    const h = Math.max(1, Math.round((full * shown) / (cssWidth * 0.8)));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.canvas.style.height = `${shown}px`;
    this.gl.viewport(0, h - full, w, full);
  }

  render(state: HeroState) {
    const { gl, u } = this;
    gl.uniform1f(u.uTime, state.time);
    gl.uniform1f(u.uLive, state.live);
    gl.uniform2f(u.uTilt, state.tilt[0], state.tilt[1]);
    gl.uniform1f(u.uBreath, state.breath);
    gl.uniform1f(u.uSniff, state.sniff);
    gl.uniform1f(u.uBlink, state.blink);
    gl.uniform4fv(u.uGust, state.gusts);
    gl.uniform1fv(u.uGustLife, state.gustLife);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  dispose() {
    for (const texture of this.textures) this.gl.deleteTexture(texture);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
