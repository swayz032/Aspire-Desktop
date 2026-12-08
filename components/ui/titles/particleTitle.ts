/**
 * Particle Title by @yingwuyi6l6 (21st.dev #38000), adapted for Aspire (Magic Canvas V1.2 Wave 1b, disposition "variant"):
 *   - ONE gather, then stop: dust drawn from a soft field around the heading gathers into the real heading. The source's
 *     hold → dissolve → field → gather loop (constant particles) is removed.
 *   - the gather style (smoke / vortex / sand / burst / sweep / absorb) is picked by the scene seed, not Date.now(),
 *     so a replay looks the same
 *   - the glyphs come from the real heading (headingRaster), any number of lines, left-aligned as laid out
 *   - field colours are the stage's greys with a touch of Tim's burnt orange; no glow blobs are painted
 *   - travel shortened from 4.2 s to 1.5 s (spec: no long intros)
 * https://21st.dev/@yingwuyi6l6/components/particle-title
 */
import { clamp01, createRng, drawFinal, easeInOut, mix, prepareOverlay, smooth, type HeadingRaster, type Rgb, type TitleEffectRun } from './headingRaster';

type Mode = 'smoke' | 'vortex' | 'sand' | 'burst' | 'sweep' | 'absorb';
const MODES: readonly Mode[] = ['smoke', 'vortex', 'sand', 'burst', 'sweep', 'absorb'];
const TRAVEL_MS = 1500;
const INTRO_LEAD = 0.08;
const MAX_CELLS = 2400;

/** Where the dust starts: the stage background tinted by three soft fields (grey, warm grey, burnt orange). */
const PAGE: Rgb = [27, 27, 29];
const FIELDS: { rgb: Rgb; a: number; fx: number; fy: number; fw: number; fh: number }[] = [
  { rgb: [142, 142, 147], a: 0.5, fx: 0.04, fy: 0.08, fw: 0.62, fh: 0.78 },
  { rgb: [209, 209, 214], a: 0.32, fx: 0.44, fy: 0.22, fw: 0.54, fh: 0.7 },
  { rgb: [204, 85, 0], a: 0.38, fx: 0.3, fy: 0.44, fw: 0.44, fh: 0.56 },
];

type Cell = {
  rx: number; ry: number; rw: number; rh: number; hx: number; hy: number; nx: number; ny: number;
  r1: number; r2: number; r3: number; size: number; fx: number; fy: number; fc: Rgb;
};

export const particleModeFor = (seed: number): Mode => MODES[seed % MODES.length];

function fieldColour(W: number, H: number, x: number, y: number): { c: Rgb; s: number } {
  let [r, g, b] = PAGE;
  let vis = 0;
  const rim = Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2));
  const m = rim < 0.55 ? 1 : rim >= 1 ? 0 : 1 - (rim - 0.55) / 0.45;
  for (const f of FIELDS) {
    const bw = f.fw * W, bh = f.fh * H;
    const cx = f.fx * W + bw / 2, cy = f.fy * H + bh / 2;
    const s = Math.max(0, 1 - Math.hypot((x - cx) / (bw / 2), (y - cy) / (bh / 2))) * f.a * m;
    r = mix(r, f.rgb[0], s); g = mix(g, f.rgb[1], s); b = mix(b, f.rgb[2], s);
    vis = Math.max(vis, s);
  }
  return { c: [r, g, b], s: vis };
}

function plan(mode: Mode, p: Cell, W: number, H: number) {
  switch (mode) {
    case 'smoke': return { delay: (1 - clamp01(p.ny)) * 0.35 + p.r3 * 0.25, bend: (p.r1 - 0.5) * 150 };
    case 'vortex': return { delay: (Math.hypot(p.hx - W / 2, p.hy - H / 2) / Math.max(1, W)) * 0.9 + p.r3 * 0.15, bend: (p.r2 > 0.5 ? 1 : -1) * (90 + p.r1 * 140) };
    case 'sand': return { delay: p.nx * 0.6 + p.r3 * 0.18, bend: (p.r1 - 0.5) * 60 };
    case 'burst': return { delay: p.r3 * 0.1, bend: (p.r2 - 0.5) * 26 };
    case 'sweep': return { delay: (1 - p.nx) * 0.6 + p.r3 * 0.18, bend: -(60 + p.r1 * 90) };
    default: return { delay: p.r1 * 0.55, bend: (p.r2 - 0.5) * 100 };
  }
}

const rgbStr = (a: Rgb, b: Rgb, t: number) => {
  const c = (i: number) => Math.max(0, Math.min(255, Math.round(mix(a[i], b[i], t))));
  return `rgb(${c(0)},${c(1)},${c(2)})`;
};

function buildCells(raster: HeadingRaster, rand: () => number): Cell[] {
  const { glyphs, dpr, width: W, height: H } = raster;
  const d = glyphs.getContext('2d')?.getImageData(0, 0, glyphs.width, glyphs.height).data;
  if (!d) return [];
  const X0 = Math.floor(raster.text.x * dpr), X1 = Math.ceil((raster.text.x + raster.text.w) * dpr);
  const Y0 = Math.floor(raster.text.y * dpr), Y1 = Math.ceil((raster.text.y + raster.text.h) * dpr);
  let cs = Math.max(2, Math.round(3 * dpr));
  let pts: number[][] = [];
  for (;;) {
    pts = [];
    for (let y = Y0; y < Y1; y += cs) for (let x = X0; x < X1; x += cs) {
      const w = Math.min(cs, glyphs.width - x), h = Math.min(cs, glyphs.height - y);
      let hit = false;
      for (let yy = y; yy < y + h && !hit; yy += 1) for (let xx = x; xx < x + w; xx += 1) if (d[(yy * glyphs.width + xx) * 4 + 3] > 0) { hit = true; break; }
      if (hit) pts.push([x, y, w, h]);
    }
    if (pts.length <= MAX_CELLS) break;
    cs += 1;
  }
  const field = { cx: W / 2, cy: H / 2, rx: Math.min(560, W * 0.46), ry: Math.min(220, H * 0.46) };
  return pts.map((p) => {
    const hx = (p[0] + p[2] / 2) / dpr, hy = (p[1] + p[3] / 2) / dpr;
    const u = rand();
    const size = u < 0.62 ? 0.9 + rand() * 0.8 : u < 0.9 ? 1.8 + rand() * 1.4 : 3.4 + rand() * 3.2;
    // Field start: best of four samples (the dust prefers the visible parts of the field).
    let best = { x: field.cx, y: field.cy, c: PAGE, s: -1 };
    for (let k = 0; k < 4; k += 1) {
      const a = rand() * 6.2832, q = Math.pow(rand(), 0.6);
      const x = field.cx + Math.cos(a) * field.rx * q, y = field.cy + Math.sin(a) * field.ry * q;
      const g = fieldColour(W, H, x, y);
      if (g.s > best.s) best = { x, y, c: g.c, s: g.s };
    }
    return {
      rx: p[0], ry: p[1], rw: p[2], rh: p[3], hx, hy,
      nx: (hx - raster.text.x) / Math.max(1, raster.text.w), ny: (hy - raster.text.y) / Math.max(1, raster.text.h),
      r1: rand(), r2: rand(), r3: rand(), size, fx: best.x, fy: best.y, fc: best.c,
    };
  });
}

export const runParticleTitle: TitleEffectRun = (canvas, raster, { seed, done }) => {
  const ctx = prepareOverlay(canvas, raster);
  if (!ctx) { done(); return () => undefined; }
  const rand = createRng(seed);
  const mode = particleModeFor(seed);
  const cells = buildCells(raster, rand);
  const { dpr, width: W, height: H } = raster;
  const lts = new Float32Array(cells.length);
  const bends = new Float32Array(cells.length);
  const pas = new Float32Array(cells.length);
  let raf = 0;
  let finished = false;
  const start = performance.now();

  const finish = () => {
    if (finished) return;
    finished = true;
    drawFinal(ctx, raster);
    done();
  };

  const frame = (now: number) => {
    raf = 0;
    const prog = clamp01((now - start) / TRAVEL_MS + INTRO_LEAD);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Crisp glyph cells appear as each grain lands.
    cells.forEach((p, i) => {
      const pl = plan(mode, p, W, H);
      const lt = clamp01((prog - pl.delay * 0.55) / 0.45);
      lts[i] = lt; bends[i] = pl.bend;
      pas[i] = smooth((lt - 0.82) / 0.18);
      if (pas[i] <= 0.002) return;
      ctx.globalAlpha = pas[i];
      ctx.drawImage(raster.glyphs, p.rx, p.ry, p.rw, p.rh, p.rx, p.ry, p.rw, p.rh);
    });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cells.forEach((p, i) => {
      const lt = lts[i];
      if (lt <= 0 || lt >= 1) return;
      // Bowed path from the field to the grain's home (source: bowAt).
      const e = easeInOut(lt);
      const dx = p.hx - p.fx, dy = p.hy - p.fy, L = Math.hypot(dx, dy) || 1;
      const bow = Math.sin(e * Math.PI) * -bends[i];
      const x = mix(p.fx, p.hx, e) + (-dy / L) * bow;
      const y = mix(p.fy, p.hy, e) + (dx / L) * bow;
      const toward = 1 - e;
      let alpha = 0.1 + 0.9 * (1 - smooth((toward - 0.45) / 0.55));
      alpha *= smooth(lt / 0.15) * (1 - pas[i]);
      if (alpha <= 0.004) return;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.fillStyle = rgbStr(raster.ink, p.fc, smooth(toward / 0.6));
      ctx.beginPath();
      ctx.arc(x, y, (p.size * mix(1, 1.7, smooth(toward))) / 2, 0, 6.2832);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (prog < 1) raf = requestAnimationFrame(frame);
    else finish();
  };

  if (cells.length === 0) finish();
  else raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); finished = true; };
};
