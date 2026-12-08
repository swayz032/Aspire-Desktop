/**
 * Parallax Reveal — adapted from "Parallax Scroll Feature Section" by Sumona Biswas (21st.dev
 * @sumonadotwork/parallax-scroll-feature-section; framer-motion).
 * Kept (technique): layers moving at different speeds — the copy slides into place (translate −50 → 0) while the
 * feature wipes open left to right (clip inset 100% → 0) and fades in; the closing "The End" moment as one big line.
 * Changed for Aspire: no scroll (Tim's beat starts it — guided is hands-free), no stock photos or lorem text, no
 * Tailwind/lucide; no layer ever sits behind words (founder: nothing overlapping), so the depth is three layers at
 * three speeds; one burnt-orange rule underlines the moment; reduced motion → final state. motion/react only.
 */
import React from 'react';
import { motion } from 'motion/react';

const EASE = [0.22, 1, 0.36, 1] as const;

export function ParallaxReveal({ title, support, reduce, delay = 0.2, className }: { title: string; support?: string; reduce: boolean; delay?: number; className?: string }) {
  const t = (d: number, dur = 1.1) => (reduce ? { duration: 0 } : { duration: dur, ease: EASE, delay: delay + d });
  return (
    <div className={['plx', className].filter(Boolean).join(' ')}>
      {/* Three layers at three speeds (the parallax): the line travels furthest, the rule draws, the support rises least.
          The clip reaches past the line box so descenders (g, y, j) are never cut. */}
      <motion.h2 className="plx-title" initial={reduce ? false : { y: 50, opacity: 0, clipPath: 'inset(-25% 100% -35% 0)' }} animate={{ y: 0, opacity: 1, clipPath: 'inset(-25% -4% -35% 0)' }} transition={t(0.1, 1.2)}>
        {title}
      </motion.h2>
      <motion.span className="plx-rule" aria-hidden="true" initial={reduce ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={t(0.9, 0.9)} />
      {support && <motion.p className="plx-support" initial={reduce ? false : { y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={t(1.15, 1)}>{support}</motion.p>}
    </div>
  );
}

export const parallaxRevealStyles = `
.scn .plx { position: absolute; z-index: 3; left: 5%; right: 8%; top: 28%; }
.scn .plx-title { position: relative; margin: 0; padding-bottom: 0.06em; font-size: clamp(36px, min(5cqw, 10cqh), 88px); font-weight: 600; letter-spacing: -0.03em; line-height: 1.05; color: #f5f5f7; }
.scn .plx-rule { display: block; width: clamp(80px, 12cqw, 180px); height: 3px; margin-top: clamp(14px, 3cqh, 26px); background: #cc5500; border-radius: 2px; transform-origin: left center; }
.scn .plx-support { position: relative; margin: clamp(14px, 3cqh, 24px) 0 0; max-width: 60%; font-size: clamp(17px, min(1.5cqw, 3.6cqh), 24px); color: #d1d1d6; line-height: 1.4; }
`;
