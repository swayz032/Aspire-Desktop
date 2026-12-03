/**
 * Scene Rise — the card-rise technique from the founder-supplied "Cinematic Hero" (third-party, supplied 2026-12-01;
 * reference only), rebuilt on motion/react (the source used gsap + ScrollTrigger pinning):
 *   - a deep graphite card rises from below the stage to the centre at 85% size, then expands to fill the stage
 *     (radius 0) in ≈0.9 s with the Design Constitution easing (no bounce); the scene fades in on the settled card
 *   - plays once on mount, never tied to scroll; `onSettled` fires once
 *   - a soft pointer sheen follows the pointer via CSS variables, from a pointermove on THIS element only (rAF-throttled)
 *   - reduced motion → the scene at once, no rise, static sheen
 * Removed from the source: scroll pinning/scrub, phone mockup, store buttons, grain and grid overlays, window listeners,
 * the blue card colour.
 * Styles are not under `.scn`: this component WRAPS the stage, so its classes (`srs-`) sit outside it.
 */
import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

const EASE = [0.23, 1, 0.32, 1] as const;
export const SCENE_RISE_S = 0.9;

export const sceneRiseStyles = `
.srs { position: absolute; inset: 0; overflow: hidden; }
.srs-card { position: absolute; inset: 0; overflow: hidden; background: linear-gradient(145deg, #232326, #161618);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.14), 0 40px 120px rgba(0,0,0,.6); will-change: transform; }
.srs-sheen { position: absolute; inset: 0; pointer-events: none; z-index: 1;
  background: radial-gradient(640px circle at var(--srs-x, 50%) var(--srs-y, 0%), rgba(255,255,255,.05), transparent 45%); }
.srs-content { position: absolute; inset: 0; }
`;

export function SceneRise({ children, reduce, onSettled }: { children: React.ReactNode; reduce: boolean; onSettled?: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [settled, setSettled] = useState(reduce);
  const told = useRef(false);
  const pending = useRef<{ x: number; y: number } | null>(null);
  const raf = useRef(0);

  useEffect(() => { if (reduce) setSettled(true); }, [reduce]);
  useEffect(() => {
    if (!settled || told.current) return;
    told.current = true;
    onSettled?.();
  }, [settled, onSettled]);
  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const root = rootRef.current;
    if (reduce || !root) return;
    const rect = root.getBoundingClientRect();
    pending.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      const p = pending.current;
      if (!p) return;
      root.style.setProperty('--srs-x', `${p.x}px`);
      root.style.setProperty('--srs-y', `${p.y}px`);
    });
  };

  return (
    <div ref={rootRef} className="srs" data-settled={settled} onPointerMove={reduce ? undefined : onPointerMove}>
      <motion.div
        className="srs-card"
        initial={reduce ? false : { y: '115%', scale: 0.85, clipPath: 'inset(0px round 28px)' }}
        animate={{ y: ['115%', '0%', '0%'], scale: [0.85, 0.85, 1], clipPath: ['inset(0px round 28px)', 'inset(0px round 28px)', 'inset(0px round 0px)'] }}
        transition={reduce ? { duration: 0 } : { duration: SCENE_RISE_S, times: [0, 0.55, 1], ease: EASE }}
        onAnimationComplete={() => setSettled(true)}
      >
        <div className="srs-sheen" aria-hidden="true" />
        <motion.div
          className="srs-content"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: settled ? 1 : 0 }}
          transition={reduce ? { duration: 0 } : { duration: 0.28, ease: EASE }}
        >
          {children}
        </motion.div>
      </motion.div>
    </div>
  );
}
