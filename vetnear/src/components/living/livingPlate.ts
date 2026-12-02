// A living engraving: the printed picture stays the picture, but its lines
// move where a painted mask allows it. The mask (scripts/atlas-flow-masks.py)
// holds three weights: R fur, G water, B leaves. Each pixel samples the
// engraving a fraction of a pixel away along a slow flow field, so strands
// flutter, the river drifts and leaves shiver without redrawing a single line.
// WebGL 1, one quad, two textures: cheap enough for a phone.

export interface FlowParams {
  /** Reference size of the engraving, in its own pixels; amplitudes use these units. */
  width: number;
  height: number;
  /** Fur: how far the strand tips travel and where the wind blows them. */
  fur?: { amp: number; dir: [number, number] };
  /** Water: drift of the current (negative x flows to the left). */
  water?: { amp: number; flow: number };
  /** Leaves: shiver of the crowns in passing gusts. */
  leaves?: { amp: number };
}

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uImg;
uniform sampler2D uFlow;
uniform float uTime;
uniform vec2 uPx;
uniform vec2 uAspect;
uniform vec2 uFurDir;
uniform float uFurAmp;
uniform float uWaterAmp;
uniform float uWaterFlow;
uniform float uLeafAmp;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  vec3 w = texture2D(uFlow, vUv).rgb;
  vec2 p = vUv * uAspect;
  float t = uTime;
  vec2 off = vec2(0.0);

  if (w.r > 0.004) {
    // Gusts roll in from the windward side; between them the fur settles.
    float gust = 0.3 + 0.7 * smoothstep(0.18, 0.86, noise(vec2(p.x * 1.4 - t * 0.32, p.y * 1.1 + t * 0.05)));
    // A soft wave runs along the strands; neighbouring locks never move in step.
    float wave = sin(dot(p, vec2(24.0, 8.0)) - t * 2.6 + noise(p * 6.0) * 6.2831);
    float flick = noise(p * 13.0 + vec2(-t * 1.1, t * 0.35)) - 0.5;
    vec2 perp = vec2(-uFurDir.y, uFurDir.x);
    off += (uFurDir * gust * (0.55 + 0.3 * wave) + perp * (flick * 0.8 + 0.22 * wave) * gust) * uFurAmp * w.r;
  }

  if (w.g > 0.004) {
    // The current: long, low swells that drift downstream, barely there.
    vec2 q = p * vec2(4.0, 15.0) + vec2(t * uWaterFlow, 0.0);
    float a = noise(q), b = noise(q * 1.8 + vec2(3.1, t * 0.08));
    off += vec2((a - 0.5) * 1.3, (b - 0.5)) * uWaterAmp * w.g;
  }

  if (w.b > 0.004) {
    // Leaves shiver all the time and lean as a gust passes over the hill.
    float gust = smoothstep(0.3, 0.9, noise(vec2(p.x * 1.2 - t * 0.26, 1.7)));
    vec2 shiver = vec2(noise(p * 32.0 + vec2(t * 0.9, t * 0.4)), noise(p * 32.0 + vec2(5.2 - t * 0.7, 1.3 + t * 0.5))) - 0.5;
    off += (shiver * (0.5 + 0.7 * gust) + vec2(0.45, -0.12) * gust) * uLeafAmp * w.b;
  }

  vec4 c = texture2D(uImg, vUv - off * uPx);
  // Light on the water: a shimmer one has to look for.
  c.rgb += w.g * (noise(p * vec2(8.0, 38.0) + vec2(t * uWaterFlow * 1.6, 0.0)) - 0.5) * 0.035 * c.a;
  gl_FragColor = c;
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
  return shader;
}

export class LivingPlate {
  private gl: WebGLRenderingContext;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private textures: WebGLTexture[] = [];

  constructor(private canvas: HTMLCanvasElement, private image: HTMLImageElement, flow: HTMLImageElement, private params: FlowParams) {
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false, powerPreference: "low-power" });
    if (!gl) throw new Error("webgl unavailable");
    this.gl = gl;
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
    gl.useProgram(program);
    for (const name of ["uImg", "uFlow", "uTime", "uPx", "uAspect", "uFurDir", "uFurAmp", "uWaterAmp", "uWaterFlow", "uLeafAmp"]) {
      this.u[name] = gl.getUniformLocation(program, name);
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.textures = [this.upload(image, 0, true), this.upload(flow, 1, false)];
    gl.uniform1i(this.u.uImg, 0);
    gl.uniform1i(this.u.uFlow, 1);
    const { width, height, fur, water, leaves } = params;
    gl.uniform2f(this.u.uPx, 1 / width, 1 / height);
    gl.uniform2f(this.u.uAspect, width / height, 1);
    const dir = fur?.dir ?? [1, 0];
    const len = Math.hypot(dir[0], dir[1]) || 1;
    gl.uniform2f(this.u.uFurDir, dir[0] / len, dir[1] / len);
    gl.uniform1f(this.u.uFurAmp, fur?.amp ?? 0);
    gl.uniform1f(this.u.uWaterAmp, water?.amp ?? 0);
    gl.uniform1f(this.u.uWaterFlow, water?.flow ?? 0);
    gl.uniform1f(this.u.uLeafAmp, leaves?.amp ?? 0);
  }

  private upload(source: HTMLImageElement, unit: number, premultiply: boolean) {
    const gl = this.gl;
    const texture = gl.createTexture()!;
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

  /** Match the drawing buffer to the displayed size, never beyond the engraving's own pixels. */
  resize(cssWidth: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(Math.min(cssWidth * dpr, this.image.naturalWidth)));
    const h = Math.max(1, Math.round(w * this.params.height / this.params.width));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.gl.viewport(0, 0, w, h);
  }

  render(seconds: number) {
    const gl = this.gl;
    gl.uniform1f(this.u.uTime, seconds);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  dispose() {
    for (const texture of this.textures) this.gl.deleteTexture(texture);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
