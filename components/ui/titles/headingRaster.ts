/**
 * Shared core of the cinematic title effects (Magic Canvas V1.2 Wave 1b). Every effect animates a picture of the REAL
 * heading — each word drawn at the exact position the browser laid it out, in the heading's own font, size, weight,
 * colour and letter-spacing — so when the effect hands back to the regular text nothing moves.
 */

export type Rgb = [number, number, number];

export type HeadingRaster = {
  /** Overlay size in CSS px (the heading box plus `margin` on every side). */
  width: number;
  height: number;
  margin: number;
  dpr: number;
  /** Device-pixel canvas holding the heading's glyphs at their on-screen positions (offset by `margin`). */
  glyphs: HTMLCanvasElement;
  ink: Rgb;
  fontSize: number;
  /** The heading's box inside the overlay, CSS px. */
  text: { x: number; y: number; w: number; h: number };
};

/** mulberry32 — the same small seeded generator the Particle Title source uses (replays look identical). */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a 32-bit, for turning a scene key into a seed. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { const c = clamp01(t); return c * c * (3 - 2 * c); };
export const easeInOut = (t: number) => { const c = clamp01(t); return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2; };
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

export function parseRgb(css: string): Rgb {
  const m = css.match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [245, 245, 247];
}

/**
 * Draw the heading's words onto a canvas at their laid-out positions. Returns null when there is nothing to draw
 * or no 2D context (the caller then simply shows the regular heading).
 */
export function rasterizeHeading(el: HTMLElement, margin: number): HeadingRaster | null {
  const box = el.getBoundingClientRect();
  if (box.width < 2 || box.height < 2) return null;
  const width = Math.ceil(box.width + margin * 2);
  const height = Math.ceil(box.height + margin * 2);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const glyphs = document.createElement('canvas');
  glyphs.width = Math.max(1, Math.round(width * dpr));
  glyphs.height = Math.max(1, Math.round(height * dpr));
  const ctx = glyphs.getContext('2d');
  if (!ctx) return null;
  const cs = getComputedStyle(el);
  const fontSize = parseFloat(cs.fontSize) || 40;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  ctx.fillStyle = cs.color;
  ctx.textBaseline = 'alphabetic';
  const spaced = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ('letterSpacing' in spaced && cs.letterSpacing && cs.letterSpacing !== 'normal') spaced.letterSpacing = cs.letterSpacing;

  const range = document.createRange();
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let drew = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? '';
    for (const word of text.matchAll(/\S+/g)) {
      range.setStart(node, word.index ?? 0);
      range.setEnd(node, (word.index ?? 0) + word[0].length);
      const r = range.getBoundingClientRect();
      if (r.width === 0) continue;
      const m = ctx.measureText(word[0]);
      const ascent = m.fontBoundingBoxAscent ?? fontSize * 0.8;
      const descent = m.fontBoundingBoxDescent ?? fontSize * 0.2;
      // A text range's box is the font's content area: the baseline sits `ascent` below its top (centred if taller).
      const baseline = r.top - box.top + margin + (r.height - (ascent + descent)) / 2 + ascent;
      ctx.fillText(word[0], r.left - box.left + margin, baseline);
      drew = true;
    }
  }
  if (!drew) return null;
  return { width, height, margin, dpr, glyphs, ink: parseRgb(cs.color), fontSize, text: { x: margin, y: margin, w: box.width, h: box.height } };
}

/** Size an overlay canvas to the raster (device pixels) and return its 2D context. */
export function prepareOverlay(canvas: HTMLCanvasElement, raster: HeadingRaster): CanvasRenderingContext2D | null {
  canvas.width = raster.glyphs.width;
  canvas.height = raster.glyphs.height;
  canvas.style.width = `${raster.width}px`;
  canvas.style.height = `${raster.height}px`;
  return canvas.getContext('2d');
}

/** The finished frame: the heading exactly as the regular text will show it. */
export function drawFinal(ctx: CanvasRenderingContext2D, raster: HeadingRaster) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, raster.glyphs.width, raster.glyphs.height);
  ctx.drawImage(raster.glyphs, 0, 0);
}

/** A title effect: starts on call, calls `done` once when finished, returns a cancel function. */
export type TitleEffectRun = (canvas: HTMLCanvasElement, raster: HeadingRaster, opts: { seed: number; done: () => void }) => () => void;
