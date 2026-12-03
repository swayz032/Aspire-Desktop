/**
 * Workshop Light — the WorkshopLight window-beam pass from the founder-supplied "Forge" hero (third-party, supplied
 * 2026-12-01; reference only), adapted as a Magic Canvas stage atmosphere for non-map guided scenes.
 *
 * Engineering kept: raw WebGL2, one oversized triangle from gl_VertexID (no buffers), DPR ≤ 1.5 × resolution 0.75,
 * pause off-screen (IntersectionObserver) and in a hidden tab (visibilitychange), reduced motion = one still frame,
 * webglcontextlost/restored rebuild, CSS gradient fallback under the canvas, canvas fades in when ready. Shaders verbatim.
 *
 * Aspire adaptation:
 *   - base = the stage #1b1b1d; light tinted toward burnt orange (#cc5500 family), intensity 0.13, grain 0.016
 *   - the shutters open ONCE (1.6 s) and the light then HOLDS STILL: time freezes, the loop stops and one final frame is
 *     drawn (no constant sway, haze drift or dust animation — founder rule: no constant loops). Resizes and context
 *     restores redraw that same final frame.
 *   - pointer glow off (uCursor 0); no pointer listeners at all
 *   - absolute, inset 0, pointer-events none, aria-hidden
 */
import React, { useEffect, useRef, useState } from 'react';

const VERT = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }
`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform vec3 uBase; uniform vec3 uLight;
uniform float uIntensity; uniform float uDust; uniform float uGrain; uniform float uCursor; uniform float uReveal;
out vec4 fragColor;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }
void main() {
  vec2 frag = gl_FragCoord.xy; vec2 uv = frag / uRes; float unit = min(uRes.x, uRes.y);
  vec2 p = frag / unit; vec2 size = uRes / unit; vec2 mouse = uMouse * size; float t = uTime;
  float sway = sin(t * 0.07) * 0.035 + (uMouse.x - 0.5) * 0.08 * uCursor;
  vec2 dir = normalize(vec2(0.62 + sway, -1.0)); vec2 origin = vec2(size.x * 0.08, size.y + 0.32);
  vec2 d = p - origin; float along = dot(d, dir); float across = dot(d, vec2(-dir.y, dir.x));
  float width = 0.2 + along * 0.24; float open = smoothstep(0.0, 1.0, uReveal);
  float reach = width * mix(0.04, 1.0, open);
  float shape = smoothstep(reach, reach * 0.3, abs(across)) * smoothstep(0.0, 0.35, along) * exp(-along * 0.5) * open;
  float a = across / width; shape *= 1.0 - 0.5 * smoothstep(0.07, 0.0, abs(a)); shape *= 1.0 - 0.35 * smoothstep(0.05, 0.0, abs(along - 0.85));
  float beam = 0.0; float dust = 0.0;
  if (shape > 0.001) {
    float haze = fbm(p * vec2(2.2, 3.0) + vec2(t * 0.03, -t * 0.045)); float shafts = noise(vec2(across * 13.0, t * 0.12));
    beam = shape * (0.5 + 0.9 * haze) * (0.72 + 0.5 * shafts);
    for (int l = 0; l < 2; l++) { float fl = float(l); float scale = 22.0 + fl * 16.0; vec2 q = p * scale;
      q.y -= t * (0.35 + fl * 0.2); q.x += sin(t * 0.25 + fl * 2.0 + q.y * 0.08) * 0.6;
      vec2 id = floor(q); vec2 f = fract(q) - 0.5; float h = hash(id + fl * 13.1);
      vec2 offset = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5; float r = length(f - offset * 0.7);
      float twinkle = 0.55 + 0.45 * sin(t * (0.8 + h * 2.0) + h * 30.0);
      dust += step(0.86, h) * smoothstep(mix(0.05, 0.12, h), 0.0, r) * twinkle * (1.0 - fl * 0.35); }
    dust *= smoothstep(0.02, 0.35, shape);
  }
  vec2 m = p - mouse; float glow = exp(-dot(m, m) * 7.0) * uCursor;
  vec3 col = uBase + uLight * (beam * uIntensity + dust * uDust * 0.5 + glow * 0.05);
  col *= mix(0.72, 1.0, smoothstep(1.25, 0.35, length((uv - 0.5) * vec2(1.2, 1.0))));
  col += (hash(frag + fract(t * 7.3) * 91.0) - 0.5) * uGrain;
  fragColor = vec4(col, 1.0);
}
`;

/** Aspire dials (sRGB 0–1). */
export const WORKSHOP_LIGHT = {
  base: [27 / 255, 27 / 255, 29 / 255],
  light: [1.0, 0.55, 0.24],
  intensity: 0.13,
  dust: 0.35,
  grain: 0.016,
  cursor: 0,
  openSeconds: 1.6,
  /** The frozen moment the light holds (start of the opening + its length). */
  startTime: 12,
  dprCap: 1.5,
  resolution: 0.75,
} as const;

export const workshopLightStyles = `
.scn .wsl { position: absolute; inset: 0; overflow: hidden; pointer-events: none; background: #1b1b1d; }
.scn .wsl-fallback { position: absolute; inset: 0;
  background: linear-gradient(148deg, transparent 8%, rgba(232,120,54,.07) 22%, rgba(232,120,54,.035) 40%, transparent 58%); }
.scn .wsl-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; opacity: 0; transition: opacity 600ms ease-out; }
.scn .wsl-canvas[data-ready="true"] { opacity: 1; }
.scn .wsl[data-reduce="true"] .wsl-canvas { transition: none; }
`;

type Gpu = { gl: WebGL2RenderingContext; program: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { gl.deleteShader(sh); return null; }
  return sh;
}

function build(canvas: HTMLCanvasElement): Gpu | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl || gl.isContextLost()) return null;
  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs); gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs); gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return null; }
  gl.useProgram(program);
  const names = ['uRes', 'uTime', 'uMouse', 'uBase', 'uLight', 'uIntensity', 'uDust', 'uGrain', 'uCursor', 'uReveal'];
  const u: Gpu['u'] = {};
  for (const n of names) u[n] = gl.getUniformLocation(program, n);
  const W = WORKSHOP_LIGHT;
  gl.uniform2f(u.uMouse, 0.5, 0.5);
  gl.uniform3f(u.uBase, W.base[0], W.base[1], W.base[2]);
  gl.uniform3f(u.uLight, W.light[0], W.light[1], W.light[2]);
  gl.uniform1f(u.uIntensity, W.intensity);
  gl.uniform1f(u.uDust, W.dust);
  gl.uniform1f(u.uGrain, W.grain);
  gl.uniform1f(u.uCursor, W.cursor);
  return { gl, program, u };
}

/** Opening progress persists across effect re-runs so the shutters never re-open on a re-render. */
export function WorkshopLight({ reduce, className }: { reduce: boolean; className?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const opened = useRef(0); // seconds of opening played (0 … openSeconds)
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return undefined;
    const W = WORKSHOP_LIGHT;
    if (reduce) opened.current = W.openSeconds;
    let gpu = build(canvas);
    let raf = 0;
    let last = 0;
    let onScreen = true;

    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, W.dprCap) * W.resolution;
      const w = Math.max(1, Math.round(wrap.clientWidth * scale));
      const h = Math.max(1, Math.round(wrap.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; return true; }
      return false;
    };
    const draw = () => {
      if (!gpu) return;
      const { gl, u } = gpu;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform1f(u.uTime, W.startTime + opened.current);
      gl.uniform1f(u.uReveal, opened.current / W.openSeconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const done = () => opened.current >= W.openSeconds;
    const tick = (now: number) => {
      raf = 0;
      opened.current = Math.min(W.openSeconds, opened.current + Math.min(0.05, Math.max(0, (now - last) / 1000)));
      last = now;
      draw();
      if (!done()) raf = requestAnimationFrame(tick); // after the opening: frozen, no loop
    };
    const run = () => {
      if (raf || !gpu || done() || !onScreen || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    const pause = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    const start = () => {
      if (!gpu) { setReady(false); return; }
      resize();
      draw();
      setReady(true);
      run();
    };

    const onLost = (e: Event) => { e.preventDefault(); pause(); gpu = null; setReady(false); };
    const onRestored = () => { gpu = build(canvas); start(); };
    const onVisibility = () => { if (document.hidden) pause(); else run(); };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    document.addEventListener('visibilitychange', onVisibility);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => { if (resize()) draw(); });
      ro.observe(wrap);
    }
    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(([entry]) => { onScreen = entry?.isIntersecting ?? true; if (onScreen) run(); else pause(); });
      io.observe(wrap);
    }
    start();

    return () => {
      pause();
      ro?.disconnect();
      io?.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      document.removeEventListener('visibilitychange', onVisibility);
      if (gpu && !gpu.gl.isContextLost()) gpu.gl.deleteProgram(gpu.program);
      gpu = null;
    };
  }, [reduce]);

  return (
    <div ref={wrapRef} className={['wsl', className].filter(Boolean).join(' ')} data-reduce={reduce} aria-hidden="true">
      <div className="wsl-fallback" />
      <canvas ref={canvasRef} className="wsl-canvas" data-ready={ready} />
    </div>
  );
}
