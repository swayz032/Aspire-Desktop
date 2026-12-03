/**
 * Zoom Slider by @hyperiux (21st.dev #26047), adapted for Aspire as the PRIMARY "Enter project" entrance.
 * Kept from the original: the bottom-anchored strip and its quadratic `mapVtoX` zoom curve (cards grow in width AND
 * height toward the front; height = hMin + scale × (hMax − hMin)).
 * Changed: one-shot entrance instead of a scroll/drag carousel — no gsap, SplitText, autoplay, wheel/drag hijack or
 * window listeners; motion/react drives a single progress value. The curve is rebuilt around the job view: its baseline
 * is the hero card's bottom edge and its front slot shares the hero's bottom-left corner, so the opening card glides to
 * the front and keeps growing (every edge moves one way only) until it lands exactly on `target` with radius 22.
 * Strip cards scale uniformly and crop with clip-path (object-fit: cover semantics, never stretched).
 * https://21st.dev/@hyperiux/components/zoom-slider
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react';
import { HERO_PAD, type Rect } from '../heroLayout';
import type { EntranceProps } from './entranceRegistry';
import { CARD_RADIUS, clamp01, ease, lerp, lerpRect, smoothstep, useEntranceDone, useEntranceSkip } from './entranceRuntime';

export const ZOOM_MS = 920;
/** Front slot size relative to the hero card (the card keeps growing past it into the hero). */
export const ZOOM_FRONT = 0.55;
/** Most strip photos drawn; deeper ones would sit past the curve's vanishing point anyway. */
export const ZOOM_MAX_STRIP = 5;
/** Slots the strip glides (the opening card starts this far behind the front). */
const GLIDE_SLOTS = 2;
/** Fade-in share of the run: 0.16 × 920ms ≈ 147ms (Aspire micro range 120–220ms). */
const FADE_IN = 0.16;

export type ZoomCurve = {
  /** x where the curve starts (vanishing point; may be off-stage on narrow stages). */
  left0: number;
  /** Right edge of the front slot. */
  right: number;
  /** Shared bottom edge of every card (the hero card's bottom). */
  baseline: number;
  /** Quadratic coefficient: x(v) = left0 + k·v² for v ≥ 0. */
  k: number;
  /** Curve length in slots (front slot spans v ∈ [E − 1, E]). */
  slots: number;
  frontW: number;
  frontH: number;
  minH: number;
};

/** The original's mapVtoX geometry, solved so the front slot is exactly `ZOOM_FRONT` × the hero, at its bottom-left. */
export function zoomCurve(target: Rect): ZoomCurve {
  const frontW = target.width * ZOOM_FRONT;
  const frontH = target.height * ZOOM_FRONT;
  const right = target.left + frontW;
  const trail = Math.max(target.left - HERO_PAD, 0.9 * frontW);
  const left0 = target.left - trail;
  const rho = Math.max(1, (right - left0) / Math.max(frontW, 1e-6));
  const slots = rho + Math.sqrt(rho * rho - rho);
  const k = (right - left0) / (slots * slots);
  return { left0, right, baseline: target.top + target.height, k, slots, frontW, frontH, minH: frontH * 0.08 };
}

/** Card rect `depth` slots behind the front (0 = front slot). Bottom-anchored on the baseline. */
export function curveRect(c: ZoomCurve, depth: number): Rect {
  const v1 = c.slots - Math.max(0, depth);
  const v0 = v1 - 1;
  const x = (v: number) => c.left0 + c.k * Math.max(0, v) ** 2;
  const width = x(v1) - x(v0);
  const scale = c.frontW > 0 ? width / c.frontW : 0;
  const height = c.minH + scale * (c.frontH - c.minH);
  return { left: x(v0), top: c.baseline - height, width, height };
}

export type ZoomCardFrame = { rect: Rect; radius: number; opacity: number };
export type ZoomFrame = { hero: ZoomCardFrame; strip: ZoomCardFrame[]; curve: ZoomCurve };
export type ZoomLayoutInput = { target: Rect; origin: Rect | null; count: number };

const radiusFor = (h: number, target: Rect, min: number) => Math.min(CARD_RADIUS, Math.max(min, (CARD_RADIUS * h) / Math.max(target.height, 1)));

/**
 * Every card at linear time `t` ∈ [0, 1]. The strip glides (eased) so the opening card reaches the front slot while it
 * blends into `target`; at t = 1 the hero rect IS `target` (radius 22). With an origin the card starts on the bubble.
 */
export function zoomStripLayout(input: ZoomLayoutInput, t: number): ZoomFrame {
  const { target, origin } = input;
  const tt = clamp01(t);
  const curve = zoomCurve(target);
  const sigma = ease(tt);
  const glide = ease(clamp01(tt / 0.82));
  const startDepth = Math.max(0, Math.min(GLIDE_SLOTS, curve.slots - 0.35));
  const heroDepth = startDepth * (1 - glide);
  const onCurve = lerpRect(curveRect(curve, heroDepth), target, smoothstep(0.4, 1, sigma));
  const release = origin ? ease(clamp01(tt / 0.5)) : 1;
  const rect = origin ? lerpRect(origin, onCurve, release) : onCurve;
  const ownRadius = radiusFor(rect.height, target, 6);
  const hero: ZoomCardFrame = {
    rect,
    radius: tt >= 1 ? CARD_RADIUS : origin ? lerp(13, ownRadius, release) : ownRadius,
    opacity: origin ? 1 : ease(clamp01(tt / FADE_IN)),
  };

  const fadeIn = ease(clamp01(tt / FADE_IN));
  const recede = ease(clamp01((tt - 0.3) / 0.5));
  const shrink = 1 - 0.06 * recede;
  const strip: ZoomCardFrame[] = [];
  for (let i = 1; i <= input.count; i += 1) {
    const r = curveRect(curve, heroDepth + i);
    const w = r.width * shrink;
    const h = r.height * shrink;
    strip.push({
      rect: { left: r.left + (r.width - w) / 2, top: curve.baseline - h, width: w, height: h },
      radius: radiusFor(h, target, 4),
      opacity: fadeIn * (1 - recede),
    });
  }
  return { hero, strip, curve };
}

export type CoverClip = { x: number; y: number; scale: number; insetX: number; insetY: number; radius: number };

/**
 * Draw `rect` from a base box (`baseW`×`baseH`, image object-fit: cover) with a uniform scale plus a centred clip —
 * a GPU-friendly object-fit: cover crop (transform-origin 0 0; clip insets are in the unscaled box).
 */
export function coverClip(rect: Rect, baseW: number, baseH: number, radius: number): CoverClip {
  const scale = Math.max(rect.width / baseW, rect.height / baseH, 1e-4);
  const insetX = (baseW - rect.width / scale) / 2;
  const insetY = (baseH - rect.height / scale) / 2;
  return { x: rect.left - scale * insetX, y: rect.top - scale * insetY, scale, insetX, insetY, radius: radius / scale };
}

function StripCard({ frame, index, photo, baseW, baseH, depthZ }: { frame: MotionValue<ZoomFrame>; index: number; photo: string; baseW: number; baseH: number; depthZ: number }) {
  const clip = useTransform(frame, (f) => {
    const c = f.strip[index];
    return c ? coverClip(c.rect, baseW, baseH, c.radius) : coverClip({ left: 0, top: 0, width: 0, height: 0 }, baseW, baseH, 0);
  });
  const x = useTransform(clip, (c) => c.x);
  const y = useTransform(clip, (c) => c.y);
  const scale = useTransform(clip, (c) => c.scale);
  const clipPath = useTransform(clip, (c) => `inset(${c.insetY}px ${c.insetX}px round ${c.radius}px)`);
  const opacity = useTransform(frame, (f) => f.strip[index]?.opacity ?? 0);
  return (
    <motion.div className="mpf-ent-zoom-card" style={{ width: baseW, height: baseH, x, y, scale, clipPath, WebkitClipPath: clipPath, opacity, zIndex: depthZ }}>
      <img src={photo} alt="" draggable={false} decoding="async" />
    </motion.div>
  );
}

function HeroCard({ frame, photo }: { frame: MotionValue<ZoomFrame>; photo: string }) {
  const left = useTransform(frame, (f) => f.hero.rect.left);
  const top = useTransform(frame, (f) => f.hero.rect.top);
  const width = useTransform(frame, (f) => f.hero.rect.width);
  const height = useTransform(frame, (f) => f.hero.rect.height);
  const borderRadius = useTransform(frame, (f) => f.hero.radius);
  const opacity = useTransform(frame, (f) => f.hero.opacity);
  return (
    <motion.div className="mpf-ent-zoom-hero mpf-ent-frame" style={{ left, top, width, height, borderRadius, opacity, zIndex: ZOOM_MAX_STRIP + 1 }}>
      <img src={photo} alt="" draggable={false} decoding="async" />
    </motion.div>
  );
}

export function ZoomEntrance({ photo, origin, target, strip, reduce, onDone }: EntranceProps) {
  const done = useEntranceDone(onDone);
  const skip = useEntranceSkip(reduce, photo, done);
  const photos = useMemo(() => strip.filter((p) => p && p !== photo).slice(0, ZOOM_MAX_STRIP), [strip, photo]);
  const input: ZoomLayoutInput = { target, origin, count: photos.length };
  const inputRef = useRef(input);
  useLayoutEffect(() => { inputRef.current = input; });
  const t = useMotionValue(0);
  const frame = useTransform(t, (v) => zoomStripLayout(inputRef.current, v));

  useEffect(() => {
    if (skip) return;
    t.set(0);
    const controls = animate(t, 1, { duration: ZOOM_MS / 1000, ease: 'linear', onComplete: done });
    return () => controls.stop();
  }, [skip, t, done]);

  if (skip || !photo) return null;
  const { frontW, frontH } = zoomCurve(target);
  return (
    <div className="mpf-ent-root mpf-ent-zoom" aria-hidden="true" data-entrance="zoom">
      {photos.map((src, i) => (
        <StripCard key={`${i}:${src}`} frame={frame} index={i} photo={src} baseW={Math.max(1, frontW)} baseH={Math.max(1, frontH)} depthZ={ZOOM_MAX_STRIP - i} />
      ))}
      <HeroCard frame={frame} photo={photo} />
    </div>
  );
}
