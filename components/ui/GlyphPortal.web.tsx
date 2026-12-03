/**
 * Glyph Portal © 2026 Christian Katzmann. MIT. (21st.dev "glyph-portal"; origin UsefulPortal.astro on https://ktzm.dk.)
 * "A scroll-driven camera through live type. Keep this notice with copies."
 *
 * Adapted for Aspire as a SCENE CUT (Magic Canvas, founder 2026-12-02: "this a good transition too"):
 *   Kept: the word as a live SVG text shape; `interior` — the largest solid patch of ink in a letter, found in linear
 *   time, so the camera can fly THROUGH a letter (works in O, S, Ø); the exponential zoom with the camera centre
 *   blending from the word to that letter; the small camera bank (roll) on the way in.
 *   Changed: no scroll — Tim's beat drives it (guided is hands-free), so the camera runs on a timer `progress` 0→1;
 *   no letter picker, captions, caption links, fonts fetched or default green field; the word is a HOLE in the stage's
 *   own dark, and the next scene shows through it (an SVG mask, so it works on any HTML scene); reduced motion → none.
 */
import React, { useEffect, useId, useMemo, useRef } from 'react';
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

/** Measures the word at 100px and picks the letter with the largest solid patch (the way through). */
export function measureGlyph(word: string, weight = 900, family = GLYPH_FONT): GlyphGeometry | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.font = `${weight} 100px ${family}`;
  const metrics = context.measureText(word);
  const bounds = { x: -metrics.actualBoundingBoxLeft, y: -metrics.actualBoundingBoxAscent,
    width: metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight, height: metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent };
  if (!bounds.width || !bounds.height) return null;
  const center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const advances = Array.from({ length: word.length }, (_, i) => context.measureText(word.slice(0, i)).width);
  const candidates: Ink[] = [];
  let offset = 0;
  for (const char of Array.from(word)) {
    const found = interior(context, char, `${weight} 300px ${family}`);
    if (found) candidates.push({ ...found, x: found.x + advances[offset], index: offset });
    offset += char.length;
  }
  const target = [...candidates].sort((a, b) => b.radius - a.radius || Math.abs(a.x - center.x) - Math.abs(b.x - center.x))[0] ?? null;
  return { bounds, center, target };
}

/**
 * The portal overlay: the stage's dark with the WORD cut out of it; the camera flies through the chosen letter until
 * the scene behind fills the screen. `ms` is the whole flight; it plays once per `runKey`.
 */
export function GlyphPortal({ word, stage, ms, runKey, fill = '#131315', edgeColor = '#CC5500', weight = 900, onDone }: {
  word: string; stage: { w: number; h: number }; ms: number; runKey: number; fill?: string; edgeColor?: string; weight?: number; onDone?: () => void;
}) {
  const id = `gp${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const text = useRef<SVGTextElement | null>(null);
  const edge = useRef<SVGTextElement | null>(null);
  const geo = useMemo(() => measureGlyph(word, weight), [word, weight]);
  const { w: W, h: H } = stage;
  useEffect(() => {
    if (!geo || !text.current) { onDone?.(); return undefined; }
    const { bounds, center, target } = geo;
    const startScale = Math.min((W * 0.84) / bounds.width, (H * 0.38) / bounds.height);
    const endScale = target ? Math.max(startScale, Math.hypot(W, H) / (target.radius * 1.35)) : startScale * 12;
    const place = (p: number) => {
      // A beat of stillness so the owner reads the word, then the camera dives (the original's easing).
      const t = clamp((p - 0.16) / 0.84);
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      const scale = Math.exp(Math.log(startScale) + Math.log(endScale / startScale) * eased);
      const blend = endScale === startScale ? 0 : (1 / scale - 1 / startScale) / (1 / endScale - 1 / startScale);
      const cx = center.x + ((target?.x ?? center.x) - center.x) * blend;
      const cy = center.y + ((target?.y ?? center.y) - center.y) * blend;
      const roll = -4 * smooth(0.06, 0.5, t) * (1 - smooth(0.62, 0.92, t));
      const tf = `translate(${W / 2} ${H * 0.46 + H * 0.04 * eased}) scale(${scale}) rotate(${roll}) translate(${-cx} ${-cy})`;
      text.current?.setAttribute('transform', tf);
      // The word's edge, so it reads even when the scene behind it is dark; it lets go as the camera goes in.
      if (edge.current) { edge.current.setAttribute('transform', tf); edge.current.style.opacity = String(0.95 * (1 - smooth(0.12, 0.42, t))); }
    };
    place(0);
    const c = animate(0, 1, { duration: ms / 1000, ease: 'linear', onUpdate: place, onComplete: () => onDone?.() });
    return () => c.stop();
    // One flight per run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey, geo, W, H]);
  return (
    <svg className="gpt-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
          <rect width={W} height={H} fill="white" />
          <text ref={text} x={0} y={0} fill="black" style={{ fontFamily: GLYPH_FONT, fontWeight: weight, fontSize: 100, fontKerning: 'none', letterSpacing: 0 }}>{word}</text>
        </mask>
      </defs>
      <rect width={W} height={H} fill={fill} mask={`url(#${id}m)`} />
      <text ref={edge} x={0} y={0} fill="none" stroke={edgeColor} strokeWidth={1.5} vectorEffect="non-scaling-stroke"
        style={{ fontFamily: GLYPH_FONT, fontWeight: weight, fontSize: 100, fontKerning: 'none', letterSpacing: 0 }}>{word}</text>
    </svg>
  );
}

export const glyphPortalStyles = `
.scn .gpt-svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
`;
