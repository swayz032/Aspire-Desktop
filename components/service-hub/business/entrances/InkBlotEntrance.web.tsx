/**
 * Ink Blot Reveal Image Carousel by @kedhareswer (21st.dev #36224), adapted for Aspire as a LAB-tier "Enter project".
 * Kept (technique only): circles under an feTurbulence → feDisplacementMap filter form an organic SVG mask that blooms
 * until the picture fills the frame; `reach` and the seeded-drop idea.
 * Changed to Aspire taste: one reveal, no carousel — no slides, autoplay timer, painted landscapes, captions, nav,
 * IntersectionObserver or swipe handling; no thrown ink splatter — three close lobes and a soft, low-bleed edge merge
 * into one calm organic shape inside the job view's own hairline card at `target` (radius 22), blooming from the point
 * nearest the bubble (or the card's centre); motion/react with the Design Constitution easing; sizes scale with the card.
 * https://21st.dev/@kedhareswer/components/ink-blot-carousel
 */
import React, { useEffect, useId, useMemo, useRef } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import type { Rect } from '../heroLayout';
import type { EntranceProps } from './entranceRegistry';
import { CARD_RADIUS, EASE, reach, rectCenter, useEntranceDone, useEntranceSkip } from './entranceRuntime';

export const INK_MS = 900;

/** Satellite drops around the blot as [dx, dy, scale], seeded so the same point always inks the same way. */
export function inkDrops(seed: number, count: number, size: number): [number, number, number][] {
  let s = (seed >>> 0) || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const unit = size / 600;
  const out: [number, number, number][] = [];
  for (let i = 0; i < count; i += 1) {
    const a = rnd() * Math.PI * 2;
    // Close, broad lobes that merge into one organic edge — no thrown splatter (Aspire restraint).
    const d = (24 + rnd() * 56) * unit;
    out.push([Math.cos(a) * d, Math.sin(a) * d, 0.35 + rnd() * 0.25]);
  }
  return out;
}

/** Card-local blot centre, edge bleed and the radius that inks past every corner (bleed included). */
export function inkGeometry(origin: Rect | null, target: Rect) {
  const w = target.width;
  const h = target.height;
  const o = origin ? rectCenter(origin) : null;
  const x = o ? Math.min(w, Math.max(0, o.x - target.left)) : w / 2;
  const y = o ? Math.min(h, Math.max(0, o.y - target.top)) : h / 2;
  const bleed = Math.min(36, Math.max(14, Math.min(w, h) * 0.05));
  return { x, y, bleed, endRadius: reach(x, y, w, h) + bleed + 6 };
}

export function InkBlotEntrance({ photo, origin, target, reduce, onDone }: EntranceProps) {
  const done = useEntranceDone(onDone);
  const skip = useEntranceSkip(reduce, photo, done);
  const id = `mpfink${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { width: w, height: h } = target;
  const geo = inkGeometry(origin, target);
  const parts = useMemo(
    () => [[0, 0, 1] as [number, number, number]].concat(inkDrops(Math.round(geo.x * 7 + geo.y * 13), 3, Math.min(w, h))),
    [geo.x, geo.y, w, h],
  );
  const circles = useRef<(SVGCircleElement | null)[]>([]);
  const progress = useMotionValue(0);
  const frameOpacity = useTransform(progress, [0.6, 1], [0, 1]);

  useEffect(() => {
    if (skip) return;
    const R = geo.endRadius;
    const controls = animate(progress, 1, {
      duration: INK_MS / 1000,
      ease: [...EASE],
      onUpdate: (e) => parts.forEach((p, i) => circles.current[i]?.setAttribute('r', String(R * e * (i ? p[2] * 1.6 : 1)))),
      onComplete: done,
    });
    return () => controls.stop();
    // One shot: geometry is read when the entrance starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skip, progress, done]);

  if (skip || !photo) return null;
  const box = { left: target.left, top: target.top, width: w, height: h, borderRadius: CARD_RADIUS };
  return (
    <div className="mpf-ent-root mpf-ent-ink" aria-hidden="true" data-entrance="ink-blot">
      <motion.div className="mpf-ent-ink-frame mpf-ent-frame" style={{ ...box, opacity: frameOpacity }} />
      <div className="mpf-ent-card" style={box}>
        <svg className="mpf-ent-ink-svg" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
          <defs>
            <filter id={`${id}f`} x="-25%" y="-25%" width="150%" height="150%">
              <feTurbulence type="fractalNoise" baseFrequency="0.008" numOctaves={2} seed={3} />
              <feDisplacementMap in="SourceGraphic" scale={geo.bleed} xChannelSelector="R" yChannelSelector="G" />
              <feGaussianBlur stdDeviation={2.5} />
            </filter>
            <mask id={`${id}m`} maskUnits="userSpaceOnUse" x={0} y={0} width={w} height={h}>
              <rect width={w} height={h} fill="black" />
              <g filter={`url(#${id}f)`}>
                {parts.map((p, i) => (
                  <circle key={i} ref={(el) => { circles.current[i] = el; }} cx={geo.x + p[0]} cy={geo.y + p[1]} r={0} fill="white" />
                ))}
              </g>
            </mask>
          </defs>
          <image href={photo} x={0} y={0} width={w} height={h} preserveAspectRatio="xMidYMid slice" mask={`url(#${id}m)`} />
        </svg>
      </div>
    </div>
  );
}
