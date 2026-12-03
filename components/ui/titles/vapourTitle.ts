/**
 * Vapour Text Effect by @jatin-yadav05 (21st.dev #2189), adapted for Aspire (Magic Canvas V1.2 Wave 1b, disposition
 * "variant" — "brief heading dissolve; never on essential text"):
 *   - the source's endless vaporize → fade-in cycle becomes ONE condense-in: a vapour front sweeps left to right and
 *     each grain of the heading drifts back from its vapour position into the letter, then the regular text takes over
 *   - grains come from the real heading (headingRaster), any number of lines; vapour offsets are seeded (replay-stable)
 *     instead of Math.random()
 *   - pixels are written into one ImageData per frame (the source issued one fillRect per grain)
 *   - ~1.6 s total; no timers, no autoplay, no off-screen work
 * https://21st.dev/@jatin-yadav05/components/vapour-text-effect
 */
import { clamp01, createRng, drawFinal, easeOut, prepareOverlay, smooth, type TitleEffectRun } from './headingRaster';

const SWEEP_MS = 800;
const JITTER_MS = 120;
const LIFE_MS = 650;
const HANDOFF_MS = 220;
const MAX_GRAINS = 16000;

export const runVapourTitle: TitleEffectRun = (canvas, raster, { seed, done }) => {
  const ctx = prepareOverlay(canvas, raster);
  const src = raster.glyphs.getContext('2d')?.getImageData(0, 0, raster.glyphs.width, raster.glyphs.height);
  if (!ctx || !src) { done(); return () => undefined; }
  const W = raster.glyphs.width, H = raster.glyphs.height;
  const rand = createRng(seed ^ 0x2189);

  // Sample the glyphs: grow the step until the grain count fits the budget.
  let step = 1;
  const count = (s: number) => { let n = 0; for (let y = 0; y < H; y += s) for (let x = 0; x < W; x += s) if (src.data[(y * W + x) * 4 + 3] > 0) n += 1; return n; };
  while (count(step) > MAX_GRAINS) step += 1;

  const ox: number[] = [], oy: number[] = [], vx: number[] = [], vy: number[] = [], t0: number[] = [], a0: number[] = [];
  const left = raster.text.x * raster.dpr, span = Math.max(1, raster.text.w * raster.dpr);
  const spread = raster.fontSize * raster.dpr * 0.55;
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
    const alpha = src.data[(y * W + x) * 4 + 3];
    if (alpha === 0) continue;
    const angle = rand() * Math.PI * 2;
    const dist = (0.5 + rand()) * spread;
    ox.push(x); oy.push(y); a0.push(alpha);
    // Vapour drifts wider than it rises (the source moved grains 2× faster horizontally than vertically).
    vx.push(Math.cos(angle) * dist * 1.6 - spread * 0.35);
    vy.push(Math.sin(angle) * dist * 0.8);
    t0.push(((x - left) / span) * SWEEP_MS + rand() * JITTER_MS);
  }

  const out = ctx.createImageData(W, H);
  const [r, g, b] = raster.ink;
  const total = SWEEP_MS + JITTER_MS + LIFE_MS;
  const start = performance.now();
  let raf = 0;
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    drawFinal(ctx, raster);
    done();
  };

  const frame = (now: number) => {
    raf = 0;
    const t = now - start;
    const px = out.data;
    px.fill(0);
    for (let i = 0; i < ox.length; i += 1) {
      const k = clamp01((t - t0[i]) / LIFE_MS);
      if (k <= 0) continue;
      const e = 1 - easeOut(k);
      const x = Math.round(ox[i] + vx[i] * e), y = Math.round(oy[i] + vy[i] * e);
      const a = a0[i] * smooth(k * 1.4);
      for (let dy = 0; dy < step; dy += 1) for (let dx = 0; dx < step; dx += 1) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = (yy * W + xx) * 4;
        if (px[j + 3] >= a) continue;
        px[j] = r; px[j + 1] = g; px[j + 2] = b; px[j + 3] = a;
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.putImageData(out, 0, 0);
    // Last moments: the crisp heading fades in over the settled grains, so the hand-off to real text is invisible.
    const hand = smooth((t - (total - HANDOFF_MS)) / HANDOFF_MS);
    if (hand > 0) { ctx.globalAlpha = hand; ctx.drawImage(raster.glyphs, 0, 0); ctx.globalAlpha = 1; }
    if (t < total) raf = requestAnimationFrame(frame);
    else finish();
  };

  if (ox.length === 0) finish();
  else raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); finished = true; };
};
