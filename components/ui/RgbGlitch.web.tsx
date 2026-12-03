/**
 * RGB Glitch Image Carousel (21st.dev, "rgb-glitch-carousel"), adapted for Aspire as a SCENE CUT on the Magic Canvas.
 * Kept (technique + logic): the cut happens at the midpoint (`showsNext`), its amplitude rises and falls on a sine
 * (`glitchAmp`), the picture tears into horizontal bands that slide sideways, and the red / blue channels pull apart.
 * Changed to Aspire taste: no carousel, autoplay, arrows, swipe, counter, captions, painted landscapes or stock photos;
 * it cuts a whole live stage (not two images), so the channel split is drawn with CSS (two tinted drop-shadows) and the
 * torn bands are a seeded overlay; burnt-orange/red signal instead of RGB rainbow; reduced motion → no glitch at all.
 * Used ONLY where the story breaks (the plan just cracked / a job is losing money) — rare, so it still surprises.
 */
import React, { useEffect, useMemo, useRef } from 'react';

/** Glitch amplitude across the cut: 0 → peak at the midpoint → 0. */
export function glitchAmp(t: number): number {
  return Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
}

/** The old scene shows until halfway, the new one after. */
export function showsNext(t: number): boolean {
  return t >= 0.5;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seeded torn bands: [top %, height %, sideways px at full amplitude]. Same seed → same tear. */
export function glitchBands(seed: number, count = 9): [number, number, number][] {
  const r = mulberry32(seed * 104729 + 7);
  return Array.from({ length: count }, () => [r() * 96, 0.8 + r() * 6, (r() - 0.5) * 160] as [number, number, number]);
}

/**
 * The tear overlay. `amp` (0–1) is driven by the host from `glitchAmp(t)`; bands re-seed a few times across the cut so
 * the signal flickers instead of sliding as one piece.
 */
export function GlitchBands({ amp, seed }: { amp: number; seed: number }) {
  const bands = useMemo(() => glitchBands(seed), [seed]);
  if (amp <= 0.01) return null;
  return (
    <div className="rgl-bands" aria-hidden="true">
      {bands.map(([top, h, dx], i) => (
        <span key={i} className="rgl-band" data-tone={i % 3}
          style={{ top: `${top}%`, height: `${h}%`, transform: `translateX(${(dx * amp).toFixed(1)}px)`, opacity: Math.min(1, amp * 1.2) }} />
      ))}
    </div>
  );
}

/** Drives a 0→1 clock for `ms` and reports it each frame (one shot per `runKey`). */
export function useGlitchClock(runKey: number, ms: number, active: boolean, onFrame: (t: number) => void) {
  const cb = useRef(onFrame);
  cb.current = onFrame;
  useEffect(() => {
    if (!active) return undefined;
    let raf = 0;
    const t0 = performance.now();
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      cb.current(t);
      if (t < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [runKey, ms, active]);
}

/** Channel split for the torn scene at amplitude `amp` (CSS filter). */
export function glitchFilter(amp: number): string {
  if (amp <= 0.01) return 'none';
  const off = (amp * 9).toFixed(1);
  return `drop-shadow(${off}px 0 0 rgba(255,69,58,.75)) drop-shadow(-${off}px 0 0 rgba(90,200,250,.55)) contrast(${(1 + amp * 0.35).toFixed(2)})`;
}

export const rgbGlitchStyles = `
.rgl-bands { position: absolute; inset: 0; pointer-events: none; overflow: hidden; mix-blend-mode: screen; }
.rgl-band { position: absolute; left: -10%; width: 120%; background: linear-gradient(90deg, rgba(255,69,58,0) 0%, rgba(255,69,58,.22) 30%, rgba(90,200,250,.16) 60%, rgba(255,255,255,0) 100%); backdrop-filter: saturate(1.6) contrast(1.3); }
.rgl-band[data-tone="1"] { background: linear-gradient(90deg, rgba(204,85,0,0), rgba(204,85,0,.28), rgba(204,85,0,0)); }
.rgl-band[data-tone="2"] { background: rgba(255,255,255,.06); }
`;
