/**
 * Circular Theme Reveal by @dyeansee (21st.dev #35718), adapted for Aspire as an "Enter project" alternative.
 * Kept from the original: a clip-path circle that grows from a point until it reaches past every corner of the surface.
 * Changed: no View Transitions API, theme state, localStorage, watchdog timer or toggle button — the circle reveals the
 * job view's own final composition (the photo deeply blurred as the stage backdrop, the shade, and the sharp card at
 * `target`, radius 22), grows out of the bubble's footprint (or the card's centre), and uses the Design Constitution
 * easing via motion/react instead of cubic-bezier(0.4,0,0.2,1).
 * https://21st.dev/@dyeansee/components/circular-theme-reveal
 */
import React, { useEffect } from 'react';
import { animate, motion, useMotionTemplate, useMotionValue } from 'motion/react';
import type { Rect } from '../heroLayout';
import type { EntranceProps } from './entranceRegistry';
import { CARD_RADIUS, EASE, reach, rectCenter, useEntranceDone, useEntranceSkip } from './entranceRuntime';

export const CIRCULAR_MS = 720;

/** Where the circle starts, its first radius, and the radius that covers the whole stage. */
export function circularRevealGeometry(origin: Rect | null, target: Rect, stage: { w: number; h: number }) {
  const from = origin ?? target;
  const { x, y } = rectCenter(from);
  return { x, y, startRadius: origin ? Math.min(origin.width, origin.height) / 2 : 0, endRadius: reach(x, y, stage.w, stage.h) + 2 };
}

export function CircularRevealEntrance({ photo, origin, target, stage, reduce, onDone }: EntranceProps) {
  const done = useEntranceDone(onDone);
  const skip = useEntranceSkip(reduce, photo, done);
  const geo = circularRevealGeometry(origin, target, stage);
  const radius = useMotionValue(geo.startRadius);
  const clipPath = useMotionTemplate`circle(${radius}px at ${geo.x}px ${geo.y}px)`;

  useEffect(() => {
    if (skip) return;
    const controls = animate(radius, geo.endRadius, { duration: CIRCULAR_MS / 1000, ease: [...EASE], onComplete: done });
    return () => controls.stop();
    // One shot: the stage size is read when the entrance starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skip, radius, done]);

  if (skip || !photo) return null;
  return (
    <div className="mpf-ent-root mpf-ent-circ" aria-hidden="true" data-entrance="circular-reveal">
      <motion.div className="mpf-ent-circ-layer" style={{ clipPath, WebkitClipPath: clipPath }}>
        <div className="mpf-ent-circ-ambient" style={{ backgroundImage: `url(${photo})` }} />
        <div className="mpf-ent-circ-shade" />
        <div className="mpf-ent-card mpf-ent-frame" style={{ left: target.left, top: target.top, width: target.width, height: target.height, borderRadius: CARD_RADIUS }}>
          <img src={photo} alt="" draggable={false} decoding="async" />
        </div>
      </motion.div>
    </div>
  );
}
