/**
 * Liquid Text by @isaiahbjork (21st.dev #43190), adapted for Aspire (Magic Canvas V1.2 Wave 1b, disposition "lab" —
 * "WebGL expressive intro only; static title fallback, no autoplay"):
 *   - an INTRO, not a toy: the letters swell into shape like poured ink while one bead runs along the top of the first
 *     line, pulling droplets off the strokes; the bead sinks back and the regular heading takes over (~1.5 s)
 *   - no autoplay drift and no pointer play (the source's idle loop and drag interaction are removed)
 *   - the distance field is built from the REAL heading (headingRaster: every line, left-aligned as laid out) instead of
 *     one centred word; ink = the heading colour, pulled ink tinted with Tim's burnt orange
 *   - no WebGL2, a lost context or a failed shader → the regular heading immediately (static fallback)
 *   - the four helper modules the source imported (canvas sizing, visible loop, tone, palette) are not needed here
 * Kept from the source: the TinySDF-style distance transform, the smooth-min metaball union, the bead/tether spring
 * simulation and the bevelled shading.
 * https://21st.dev/@isaiahbjork/components/liquid-text
 */
import { clamp01, easeInOut, easeOut, type HeadingRaster, type TitleEffectRun } from './headingRaster';

const MAX_TRAIL = 10;
const TRAIL = 8;
const VISCOSITY = 0.55;
const POUR_MS = 950;
const RUN_MS = 1000;
const TOTAL_MS = 1500;
const INF = 1e20;

let webgl2: boolean | null = null;
/** WebGL2 available? Cached; probing releases its context straight away. */
export function hasWebGL2(): boolean {
  if (webgl2 === null) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      webgl2 = !!gl;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch { webgl2 = false; }
  }
  return webgl2;
}

// ─── Signed distance field (from the source) ─────────────────────────────────

function edt1d(grid: Float64Array, offset: number, stride: number, length: number, f: Float64Array, v: Uint32Array, z: Float64Array) {
  v[0] = 0; z[0] = -INF; z[1] = INF; f[0] = grid[offset];
  for (let q = 1, k = 0, s = 0; q < length; q += 1) {
    f[q] = grid[offset + q * stride];
    const q2 = q * q;
    do { const r = v[k]; s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
    k += 1; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  for (let q = 0, k = 0; q < length; q += 1) {
    while (z[k + 1] < q) k += 1;
    const r = v[k], qr = q - r;
    grid[offset + q * stride] = f[r] + qr * qr;
  }
}

function edt(grid: Float64Array, w: number, h: number, f: Float64Array, v: Uint32Array, z: Float64Array) {
  for (let x = 0; x < w; x += 1) edt1d(grid, x, w, h, f, v, z);
  for (let y = 0; y < h; y += 1) edt1d(grid, y * w, 1, w, f, v, z);
}

function boxBlur(src: Float32Array, dst: Float32Array, len: number, lines: number, r: number, step: number, stride: number) {
  const span = 2 * r + 1;
  for (let line = 0; line < lines; line += 1) {
    const base = line * stride;
    let acc = 0;
    for (let k = -r; k <= r; k += 1) acc += src[base + Math.min(len - 1, Math.max(0, k)) * step];
    for (let i = 0; i < len; i += 1) {
      dst[base + i * step] = acc / span;
      acc += src[base + Math.min(len - 1, i + r + 1) * step] - src[base + Math.max(0, i - r) * step];
    }
  }
}

type Field = { data: Float32Array; packed: Float32Array; w: number; h: number; scale: number; inkTop: number; inkLeft: number; inkRight: number };

function buildField(raster: HeadingRaster): Field | null {
  const scale = Math.min(1.25, 1800 / raster.width);
  const w = Math.max(2, Math.round(raster.width * scale));
  const h = Math.max(2, Math.round(raster.height * scale));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(raster.glyphs, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h).data;
  const n = w * h;
  const outer = new Float64Array(n), inner = new Float64Array(n);
  let top = h, left = w, right = 0;
  for (let i = 0; i < n; i += 1) {
    const a = img[i * 4 + 3] / 255;
    if (a > 0.5) { const y = Math.floor(i / w), x = i % w; if (y < top) top = y; if (x < left) left = x; if (x > right) right = x; }
    if (a >= 1) { outer[i] = 0; inner[i] = INF; } else if (a <= 0) { outer[i] = INF; inner[i] = 0; } else {
      const d = 0.5 - a; outer[i] = d > 0 ? d * d : 0; inner[i] = d < 0 ? d * d : 0;
    }
  }
  if (right <= left) return null;
  const len = Math.max(w, h);
  const f = new Float64Array(len), v = new Uint32Array(len), z = new Float64Array(len + 1);
  edt(outer, w, h, f, v, z);
  edt(inner, w, h, f, v, z);
  const data = new Float32Array(n);
  for (let i = 0; i < n; i += 1) data[i] = (Math.sqrt(outer[i]) - Math.sqrt(inner[i])) / scale;
  // A softened copy rounds off the medial-axis ridges so the surface shades like a bead, not a bevel.
  const soft = Float32Array.from(data), tmp = new Float32Array(n);
  const radius = Math.max(1, Math.round(raster.fontSize * 0.035 * scale));
  for (let pass = 0; pass < 3; pass += 1) { boxBlur(soft, tmp, w, h, radius, 1, w); boxBlur(tmp, soft, h, w, radius, w, 1); }
  const packed = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 1) { packed[i * 2] = data[i]; packed[i * 2 + 1] = soft[i]; }
  return { data, packed, w, h, scale, inkTop: top / scale, inkLeft: left / scale, inkRight: right / scale };
}

function sampleField(field: Field, x: number, y: number): number {
  const fx = Math.min(field.w - 1, Math.max(0, Math.round(x * field.scale)));
  const fy = Math.min(field.h - 1, Math.max(0, Math.round(y * field.scale)));
  return field.data[fy * field.w + fx];
}

/** Walks a point onto the letter surface (slightly inside) along the field gradient. */
function nearestInside(field: Field, x: number, y: number, inset: number): [number, number] {
  let px = x, py = y;
  for (let i = 0; i < 10; i += 1) {
    const d = sampleField(field, px, py) + inset;
    if (Math.abs(d) < 0.5) break;
    const e = 1.5;
    const gx = (sampleField(field, px + e, py) - sampleField(field, px - e, py)) / (2 * e);
    const gy = (sampleField(field, px, py + e) - sampleField(field, px, py - e)) / (2 * e);
    const gl = Math.hypot(gx, gy) || 1;
    px -= (gx / gl) * d; py -= (gy / gl) * d;
  }
  return [px, py];
}

// ─── Shaders (from the source; `uGrow` added: positive values thin the strokes, 0 = the real letter) ─────────────

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSdf;
uniform vec2 uSize;
uniform float uDpr;
uniform float uCanvasH;
uniform vec4 uBlob[${MAX_TRAIL}];
uniform vec2 uWarp[${MAX_TRAIL}];
uniform int uCount;
uniform float uSigma;
uniform float uBevel;
uniform float uGrow;
uniform vec3 uInk;
uniform vec3 uHi;
uniform vec4 uAccent;
uniform float uSpec;
uniform float uShade;
out vec4 outColor;

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float glyph(vec2 p, float soft) {
  vec2 t = texture(uSdf, p / uSize).rg;
  return mix(t.r, t.g, soft) + uGrow;
}
float field(vec2 p, float soft, out float g0) {
  vec2 warp = vec2(0.0);
  float wsum = 0.0;
  for (int i = 0; i < ${MAX_TRAIL}; i++) {
    if (i >= uCount) break;
    vec2 d = p - uBlob[i].xy;
    float g = exp(-dot(d, d) / (uSigma * uSigma));
    warp += uWarp[i] * g;
    wsum += g;
  }
  warp /= max(1.0, wsum);
  float f = glyph(p - warp, soft);
  g0 = f;
  for (int i = 0; i < ${MAX_TRAIL}; i++) {
    if (i >= uCount) break;
    float r = uBlob[i].z;
    if (r < 0.05) continue;
    float b = length(p - uBlob[i].xy) - r;
    f = smin(f, b, r * 1.45);
  }
  return f;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uCanvasH - gl_FragCoord.y) / uDpr;
  float g0;
  float f = field(p, 0.0, g0);
  float fw = max(fwidth(f), 1e-4);
  float alpha = clamp(0.5 - f / fw, 0.0, 1.0);
  if (alpha <= 0.0) { outColor = vec4(0.0); return; }
  float e = 1.0;
  float tmp;
  vec2 grad = vec2(
    field(p + vec2(e, 0.0), 1.0, tmp) - field(p - vec2(e, 0.0), 1.0, tmp),
    field(p + vec2(0.0, e), 1.0, tmp) - field(p - vec2(0.0, e), 1.0, tmp)
  ) / (2.0 * e);
  float fs = field(p, 1.0, tmp);
  float gl = length(grad);
  vec2 n2 = gl > 1e-4 ? grad / gl : vec2(0.0);
  float s = 1.0 - clamp(-min(fs, f + 0.5) / uBevel, 0.0, 1.0);
  s = pow(s, 1.6);
  vec3 N = normalize(vec3(n2 * s, sqrt(max(0.0, 1.0 - s * s))));
  vec3 L = normalize(vec3(-0.45, -0.7, 0.62));
  float diff = clamp(dot(N, L), 0.0, 1.0);
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(N, H), 0.0), 48.0);
  vec3 col = uInk * mix(1.0 - uShade, 1.0, diff);
  float pulled = clamp((g0 - f) / (uBevel * 1.4), 0.0, 1.0);
  col = mix(col, uAccent.rgb, pulled * uAccent.a);
  col += uHi * spec * uSpec;
  outColor = vec4(col * alpha, alpha);
}`;

const UNIFORMS = ['uSdf', 'uSize', 'uDpr', 'uCanvasH', 'uBlob', 'uWarp', 'uCount', 'uSigma', 'uBevel', 'uGrow', 'uInk', 'uHi', 'uAccent', 'uSpec', 'uShade'] as const;

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { gl.deleteShader(sh); return null; }
  return sh;
}

// ─── Bead simulation (from the source; pointer mode driven by a scripted path, release sinks it back) ─────────────

type Sim = {
  x: Float32Array; y: Float32Array; vx: Float32Array; vy: Float32Array;
  mass: number; massV: number; load: number; pulling: boolean; tx: number; ty: number; homeX: number; homeY: number;
  anchorX: number; anchorY: number; tether: number;
};

function stepSim(sim: Sim, dt: number, field: Field, fontSize: number) {
  const n = TRAIL;
  const k = 330 - 270 * VISCOSITY, c = 2 * 0.62 * Math.sqrt(k);
  const kf = k * 1.25, cf = 2 * 0.48 * Math.sqrt(kf);
  const km = 70, cm = 2 * 0.3 * Math.sqrt(km);
  const massTarget = sim.pulling ? 1 : 0;
  const gx = sim.pulling ? sim.tx : sim.homeX, gy = sim.pulling ? sim.ty : sim.homeY;
  // Surface tension: a head that leaves a stroke stays tethered to it until the neck stretches past breaking.
  const headD = sampleField(field, sim.x[0], sim.y[0]);
  if (sim.pulling) {
    if (headD < 0) {
      sim.tether = Math.min(1, sim.tether + dt * 8);
      [sim.anchorX, sim.anchorY] = nearestInside(field, sim.x[0], sim.y[0], fontSize * 0.04);
    } else if (sim.tether > 0 && Math.hypot(sim.x[0] - sim.anchorX, sim.y[0] - sim.anchorY) > fontSize * (0.42 + 0.4 * VISCOSITY)) sim.tether = 0;
  } else sim.tether = Math.max(0, sim.tether - dt * 3);
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / steps;
  for (let s = 0; s < steps; s += 1) {
    for (let i = 0; i < n; i += 1) {
      const tx = i === 0 ? gx : sim.x[i - 1], ty = i === 0 ? gy : sim.y[i - 1];
      const kk = i === 0 ? k : kf, cc = i === 0 ? c : cf;
      let fx = (tx - sim.x[i]) * kk, fy = (ty - sim.y[i]) * kk;
      if (i > 0 && sim.tether > 0) {
        const w = sim.tether * Math.pow(i / (n - 1), 1.3) * 1.6;
        fx += (sim.anchorX - sim.x[i]) * kk * w; fy += (sim.anchorY - sim.y[i]) * kk * w;
      }
      sim.vx[i] += (fx - sim.vx[i] * cc) * h; sim.vy[i] += (fy - sim.vy[i] * cc) * h;
      sim.x[i] += sim.vx[i] * h; sim.y[i] += sim.vy[i] * h;
    }
    sim.massV += ((massTarget - sim.mass) * km - sim.massV * cm) * h;
    sim.mass += sim.massV * h;
  }
  const inside = sampleField(field, sim.x[0], sim.y[0]) < fontSize * 0.02;
  sim.load = inside ? Math.min(1, sim.load + dt * 5) : Math.max(0.4, sim.load - dt * 0.35);
}

export const runLiquidTitle: TitleEffectRun = (canvas, raster, { done }) => {
  let finished = false;
  const finish = () => { if (!finished) { finished = true; done(); } };
  if (!hasWebGL2()) { finish(); return () => undefined; }
  const field = buildField(raster);
  canvas.width = raster.glyphs.width;
  canvas.height = raster.glyphs.height;
  canvas.style.width = `${raster.width}px`;
  canvas.style.height = `${raster.height}px`;
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, alpha: true });
  if (!field || !gl) { finish(); return () => undefined; }
  const vs = compile(gl, gl.VERTEX_SHADER, VERT), fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram(), buf = gl.createBuffer(), tex = gl.createTexture();
  if (!vs || !fs || !prog || !buf || !tex) { finish(); return () => undefined; }
  gl.attachShader(prog, vs); gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, 'aPos');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { finish(); return () => undefined; }
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, p, v);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, field.w, field.h, 0, gl.RG, gl.FLOAT, field.packed);
  const u = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(prog, name)])) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

  const fontSize = raster.fontSize;
  const R = fontSize * 0.13;
  const bevel = Math.max(2, fontSize * 0.085);
  const ink = raster.ink.map((c) => c / 255);
  const capH = fontSize * 0.72;
  const span = Math.max(1, field.inkRight - field.inkLeft);
  // The bead rides the top line of the FIRST line of the heading, dipping into the letters.
  const path = (t: number): [number, number] => [
    field.inkLeft + span * (0.04 + 0.9 * easeInOut(t)),
    field.inkTop + capH * (0.06 + 0.22 * Math.sin(t * 9.4 + 1.1) + 0.08 * Math.sin(t * 21)),
  ];
  const sim: Sim = {
    x: new Float32Array(MAX_TRAIL), y: new Float32Array(MAX_TRAIL), vx: new Float32Array(MAX_TRAIL), vy: new Float32Array(MAX_TRAIL),
    mass: 0, massV: 0, load: 0.6, pulling: true, tx: 0, ty: 0, homeX: 0, homeY: 0, anchorX: 0, anchorY: 0, tether: 0,
  };
  const [sx, sy] = path(0);
  sim.x.fill(sx); sim.y.fill(sy); sim.tx = sx; sim.ty = sy;
  const blob = new Float32Array(MAX_TRAIL * 4), warp = new Float32Array(MAX_TRAIL * 2);

  const draw = (grow: number) => {
    const visc = VISCOSITY, maxWarp = fontSize * 0.05, warpTime = 0.028 - visc * 0.01, mass = Math.max(0, sim.mass);
    for (let i = 0; i < MAX_TRAIL; i += 1) {
      const taper = i === 0 ? 1 : 0.62 - 0.34 * (1 - 0.6 * sim.tether) * ((i - 1) / Math.max(1, TRAIL - 2));
      blob[i * 4] = sim.x[i]; blob[i * 4 + 1] = sim.y[i];
      blob[i * 4 + 2] = i < TRAIL ? R * mass * (0.45 + 0.55 * sim.load) * taper : 0; blob[i * 4 + 3] = 0;
      let wx = sim.vx[i] * warpTime * Math.min(1, mass * 1.4), wy = sim.vy[i] * warpTime * Math.min(1, mass * 1.4);
      const wl = Math.hypot(wx, wy);
      if (wl > maxWarp) { wx *= maxWarp / wl; wy *= maxWarp / wl; }
      warp[i * 2] = wx; warp[i * 2 + 1] = wy;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(u.uSdf, 0);
    gl.uniform2f(u.uSize, raster.width, raster.height);
    gl.uniform1f(u.uDpr, raster.dpr);
    gl.uniform1f(u.uCanvasH, canvas.height);
    gl.uniform4fv(u.uBlob, blob);
    gl.uniform2fv(u.uWarp, warp);
    gl.uniform1i(u.uCount, TRAIL);
    gl.uniform1f(u.uSigma, R * 1.8);
    gl.uniform1f(u.uBevel, bevel);
    gl.uniform1f(u.uGrow, grow);
    gl.uniform3f(u.uInk, ink[0], ink[1], ink[2]);
    gl.uniform3f(u.uHi, 1, 1, 1);
    gl.uniform4f(u.uAccent, 204 / 255, 85 / 255, 0, 0.3 * 0.35);
    gl.uniform1f(u.uSpec, 0.55);
    gl.uniform1f(u.uShade, 0.32);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let raf = 0;
  const stop = () => {
    cancelAnimationFrame(raf);
    canvas.removeEventListener('webglcontextlost', onLost);
    if (gl.isContextLost()) return;
    gl.deleteTexture(tex); gl.deleteBuffer(buf); gl.deleteProgram(prog); gl.deleteShader(vs); gl.deleteShader(fs);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
  const onLost = (e: Event) => { e.preventDefault(); stop(); finish(); };
  canvas.addEventListener('webglcontextlost', onLost);
  const start = performance.now();
  let last = start;
  const frame = (now: number) => {
    raf = 0;
    const t = now - start;
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    if (sim.pulling && t < RUN_MS) [sim.tx, sim.ty] = path(t / RUN_MS);
    else if (sim.pulling) {
      sim.pulling = false;
      [sim.homeX, sim.homeY] = nearestInside(field, sim.x[0], sim.y[0], fontSize * 0.03);
    }
    stepSim(sim, dt, field, fontSize);
    // Strokes start a little thinner than nothing (invisible) and pour out to the real letter.
    draw(fontSize * 0.1 * (1 - easeOut(clamp01(t / POUR_MS))));
    if (t < TOTAL_MS) raf = requestAnimationFrame(frame);
    else finish();
  };
  raf = requestAnimationFrame(frame);
  return () => { stop(); finished = true; };
};
