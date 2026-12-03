/**
 * Image Reveal by @jatin-yadav05 (21st.dev #2522), adapted for Aspire as an "Enter project" alternative.
 * Kept (technique only): a dark, blurred veil over the photo with a radial-gradient mask whose soft-edged clear circle
 * shows the sharp picture.
 * Changed to Aspire taste: no hover/touch tracking, rAF lerp loops, window listener or light-rim glow — the circle
 * grows once from the card's centre (motion/react, Design Constitution easing) until the whole card is sharp; the veil
 * is the same photo blurred and darkened (never recoloured); the card is the job view's own hairline frame at `target`.
 * https://21st.dev/@jatin-yadav05/components/image-reveal
 */
import React, { useEffect } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import type { EntranceProps } from './entranceRegistry';
import { CARD_RADIUS, clamp01, ease, useEntranceDone, useEntranceSkip } from './entranceRuntime';

export const IMAGE_REVEAL_MS = 840;

export function imageRevealGeometry(w: number, h: number) {
  const soft = Math.min(120, Math.max(40, Math.min(w, h) * 0.18));
  return { cx: w / 2, cy: h / 2, soft, endRadius: Math.hypot(w / 2, h / 2) + soft + 2 };
}

/** The veil's mask at radius r: clear inside (sharp photo shows), opaque outside (veil shows). */
export function revealMask(r: number, cx: number, cy: number, soft: number): string {
  const at = (d: number) => `${Math.max(0, r - d).toFixed(1)}px`;
  return `radial-gradient(circle ${Math.max(0.5, r).toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px, transparent 0px, transparent ${at(soft)}, rgba(0,0,0,0.18) ${at(soft * 0.7)}, rgba(0,0,0,0.5) ${at(soft * 0.4)}, rgba(0,0,0,0.82) ${at(soft * 0.15)}, #000 ${at(0)})`;
}

export function ImageRevealEntrance({ photo, target, reduce, onDone }: EntranceProps) {
  const done = useEntranceDone(onDone);
  const skip = useEntranceSkip(reduce, photo, done);
  const { cx, cy, soft, endRadius } = imageRevealGeometry(target.width, target.height);
  const t = useMotionValue(0);
  const radius = useTransform(t, (v) => endRadius * ease(v));
  const mask = useTransform(radius, (r) => revealMask(r, cx, cy, soft));
  const opacity = useTransform(t, (v) => ease(clamp01(v / 0.16)));

  useEffect(() => {
    if (skip) return;
    t.set(0);
    const controls = animate(t, 1, { duration: IMAGE_REVEAL_MS / 1000, ease: 'linear', onComplete: done });
    return () => controls.stop();
  }, [skip, t, done]);

  if (skip || !photo) return null;
  return (
    <div className="mpf-ent-root mpf-ent-img" aria-hidden="true" data-entrance="image-reveal">
      <motion.div className="mpf-ent-card mpf-ent-frame" style={{ left: target.left, top: target.top, width: target.width, height: target.height, borderRadius: CARD_RADIUS, opacity }}>
        <img src={photo} alt="" draggable={false} decoding="async" />
        <motion.div className="mpf-ent-img-veil" style={{ maskImage: mask, WebkitMaskImage: mask }}>
          <img src={photo} alt="" draggable={false} decoding="async" />
        </motion.div>
      </motion.div>
    </div>
  );
}
