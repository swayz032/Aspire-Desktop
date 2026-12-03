/**
 * Glyph Portal © 2026 Christian Katzmann. MIT. (21st.dev "glyph-portal"; origin UsefulPortal.astro on https://ktzm.dk.)
 * "A scroll-driven camera through live type. Keep this notice with copies."
 *
 * Adapted for Aspire as a SCENE CUT (Magic Canvas; founder 2026-12-03: "the camera is supposed to fly through the
 * Premier Warehouse title on the screen as a transition"; "on the component preview they use no see-through"):
 *   Kept: `interior` — the largest solid patch of ink in a letter, found in linear time — so the camera flies INTO a
 *   letter's solid body; the exponential zoom with the camera centre blending onto that letter (the original's easing
 *   and blend); solid letters, nothing seen through them (as in the original's preview).
 *   Changed: no scroll and no word of its own — the camera flies through the title ALREADY ON SCREEN (its real font,
 *   size and place, measured from the DOM), carrying the whole shot with it; nothing dims. Only once the letter is
 *   bigger than the screen does its white ease into the stage's ground, so the next scene rises out of the letter with
 *   no white flash. Timed by Tim's beat (guided is hands-free). Reduced motion → the host skips the cut.
 */
import { animate } from 'motion/react';

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = (a: number, b: number, n: number) => { const t = clamp((n - a) / (b - a)); return t * t * (3 - 2 * t); };
export const GLYPH_FONT = '"Segoe UI Black", "Arial Black", Inter, -apple-system, sans-serif';
type Ink = { x: number; y: number; radius: number; index: number };

/** Largest opaque square inside one character, in linear time (Glyph Portal, MIT). Coordinates at a 100px font. */
function interior(context: CanvasRenderingContext2D, char: string, font: string): Omit<Ink, 'index'> | null {
  const canvas = context.canvas;
  context.font = font;
  const m = context.measureText(char);
  const pad = 8;
  const left = Math.ceil(m.actualBoundingBoxLeft);
  const ascent = Math.ceil(m.actualBoundingBoxAscent);
  canvas.width = Math.max(1, Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + pad * 2);
  canvas.height = Math.max(1, Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + pad * 2);
  context.font = font;
  context.fillText(char, pad + left, pad + ascent);
  const { width, height } = canvas;
  const pixels = context.getImageData(0, 0, width, height).data;
  const rows = new Uint16Array(width + 1);
  let size = 0; let bx = 0; let by = 0;
  for (let y = 0; y < height; y += 1) {
    let diagonal = 0;
    for (let x = 0; x < width; x += 1) {
      const above = rows[x + 1];
      rows[x + 1] = pixels[(y * width + x) * 4 + 3] > 245 ? Math.min(above, rows[x], diagonal) + 1 : 0;
      diagonal = above;
      if (rows[x + 1] > size) { size = rows[x + 1]; bx = x; by = y; }
    }
  }
  if (size < 3) return null;
  // Scanned at 3× the 100px size; a disk inscribed in the square, with room for raster disagreement.
  return { x: (bx + 1 - size / 2 - pad - left) / 3, y: (by + 1 - size / 2 - pad - ascent) / 3, radius: (size / 2 - 1) / 3 };
}

export type GlyphGeometry = { bounds: { x: number; y: number; width: number; height: number }; center: { x: number; y: number }; target: Ink | null };

/**
 * Measures `word` at 100px in the given font (and letter spacing, in px at 100px) and picks the letter with the largest
 * solid patch — the way through. Coordinates: text origin at (0, 0) on the baseline.
 */
export function measureGlyph(word: string, weight: string | number = 900, family = GLYPH_FONT, spacing100 = 0): GlyphGeometry | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.font = `${weight} 100px ${family}`;
  (context as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${spacing100}px`;
  const metrics = context.measureText(word);
  const bounds = { x: -metrics.actualBoundingBoxLeft, y: -metrics.actualBoundingBoxAscent,
    width: metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight, height: metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent };
  if (!bounds.width || !bounds.height) return null;
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const advances = Array.from({ length: word.length }, (_, i) => context.measureText(word.slice(0, i)).width);
  const candidates: Ink[] = [];
  let offset = 0;
  for (const char of Array.from(word)) {
    const found = char.trim() ? interior(context, char, `${weight} 300px ${family}`) : null;
    if (found) candidates.push({ ...found, x: found.x + advances[offset], index: offset });
    offset += char.length;
  }
  const target = [...candidates].sort((a, b) => b.radius - a.radius || Math.abs(a.x - center.x) - Math.abs(b.x - center.x))[0] ?? null;
  return { bounds, center, target };
}

const rgb = (c: string): [number, number, number] => {
  const hex = c.trim().match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (hex) return [parseInt(hex[1], 16), parseInt(hex[2], 16), parseInt(hex[3], 16)];
  const m = c.match(/\d+(\.\d+)?/g);
  return m && m.length >= 3 ? [+m[0], +m[1], +m[2]] : [245, 245, 247];
};

/** Where the camera goes: the title's text node, its scene layer and the letter to fly into (scene coordinates). */
export type TitleFlight = { text: HTMLElement; scene: HTMLElement; point: { x: number; y: number }; radius: number; from: [number, number, number] };

/**
 * Finds the title on screen and the solid spot inside its best letter. `titleSelector` holds the title text; `scene` is
 * the layer that moves (the whole shot). Null when there is no title to fly through.
 */
export function aimAtTitle(scene: HTMLElement, titleSelector: string): TitleFlight | null {
  const holder = scene.querySelector(titleSelector);
  if (!holder || typeof document === 'undefined') return null;
  const walker = document.createTreeWalker(holder, NodeFilter.SHOW_TEXT);
  let node: Node | null = walker.nextNode();
  while (node && !node.textContent?.trim()) node = walker.nextNode();
  const text = node?.parentElement;
  if (!node || !text) return null;
  const cs = getComputedStyle(text);
  const size = parseFloat(cs.fontSize);
  const spacing = cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing) || 0;
  const word = node.textContent ?? '';
  const geo = measureGlyph(word, cs.fontWeight, cs.fontFamily, (spacing * 100) / size);
  if (!geo?.target || !size) return null;
  const range = document.createRange();
  range.selectNodeContents(node);
  const r = range.getBoundingClientRect();
  const S = scene.getBoundingClientRect();
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) return null;
  probe.font = `${cs.fontWeight} ${size}px ${cs.fontFamily}`;
  const ascent = probe.measureText(word).fontBoundingBoxAscent;
  const k = size / 100;
  const origin = { x: r.left - S.left, y: r.top - S.top + ascent };
  return { text, scene, point: { x: origin.x + geo.target.x * k, y: origin.y + geo.target.y * k }, radius: geo.target.radius * k, from: rgb(cs.color) };
}

/**
 * The flight: the whole shot pushes into the title's letter (nothing dims, nothing shows through) until the letter's
 * solid body fills the screen; as it outgrows the screen its colour eases into `ground`. Returns a stop that puts the
 * scene back exactly as it was (call it in a layout effect, before the next scene paints).
 */
/** `chrome`: on-screen controls (chapter rail, chips) that step aside during the flight and come back on landing. */
export function flyThroughTitle(f: TitleFlight, ms: number, ground: string, chrome: readonly HTMLElement[] = []): () => void {
  const { scene, text, point: P, radius } = f;
  const W = scene.clientWidth;
  const H = scene.clientHeight;
  const reach = Math.hypot(W, H) / 2;
  const end = Math.max(2, (reach * 1.1) / radius);
  const d = { x: W / 2 - P.x, y: H / 2 - P.y };
  const to = rgb(ground);
  scene.style.transformOrigin = `${P.x}px ${P.y}px`;
  const place = (p: number) => {
    const t = clamp((p - 0.06) / 0.94);
    // Accelerating, like flying in: an easy push while the title is readable, then fast through the letter — the flight
    // ends the moment the letter covers the screen (no crawling inside it).
    const eased = t ** 1.8;
    const s = Math.exp(Math.log(end) * eased);
    const k = (1 - 1 / s) / (1 - 1 / end);
    scene.style.transform = `translate(${(d.x * k).toFixed(2)}px, ${(d.y * k).toFixed(2)}px) scale(${s.toFixed(4)})`;
    // The letter keeps its own white while it can still be read; it takes the stage's ground only as it fills the screen.
    const c = smooth(0.75, 1.1, (radius * s) / reach);
    text.style.color = `rgb(${f.from.map((v, i) => Math.round(v + (to[i] - v) * c)).join(',')})`;
  };
  place(0);
  for (const el of chrome) { el.style.transition = 'opacity 220ms ease'; el.style.opacity = '0'; }
  const run = animate(0, 1, { duration: ms / 1000, ease: 'linear', onUpdate: place });
  return () => {
    run.stop();
    scene.style.transform = '';
    scene.style.transformOrigin = '';
    text.style.color = '';
    for (const el of chrome) { el.style.transition = 'opacity 420ms ease 200ms'; el.style.opacity = ''; }
  };
}
