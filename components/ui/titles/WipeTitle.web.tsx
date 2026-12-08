/**
 * Wipe Title — the headline intro from the founder-supplied "Cinematic Hero" (third-party, supplied 2026-12-01;
 * reference only), rebuilt on motion/react (the source used gsap):
 *   - every line but the last rises into place (opacity, y, scale, blur ≤ 10px, rotateX) with an expo-out curve
 *   - the last line reveals by a left-to-right clip-path wipe (power4.inOut curve), starting before the rise ends,
 *     in a matte-silver gradient; the other lines are plain #f5f5f7
 *   - shortened for Aspire: the whole intro takes 1.3 s and plays once per mount
 *   - the full headline is read from one visually-hidden span; the drawn lines are aria-hidden
 *   - reduced motion → plain text
 * Removed from the source: gsap/ScrollTrigger, scroll pinning, film grain, grid overlay, mousemove listeners.
 */
import React from 'react';
import { motion } from 'motion/react';

const EXPO_OUT = [0.16, 1, 0.3, 1] as const;
const POWER4_IN_OUT = [0.76, 0, 0.24, 1] as const;
const RISE_S = 0.85;
const RISE_STAGGER = 0.08;
const WIPE_S = 0.75;
/** Whole intro budget (seconds). */
export const WIPE_TITLE_TOTAL_S = 1.3;

/** When the wipe starts so the intro ends exactly on budget. */
export function wipeTiming(lineCount: number): { riseDelays: number[]; wipeDelay: number; total: number } {
  const rising = Math.max(0, lineCount - 1);
  const riseDelays = Array.from({ length: rising }, (_, i) => i * RISE_STAGGER);
  const wipeDelay = lineCount <= 1 ? 0 : WIPE_TITLE_TOTAL_S - WIPE_S;
  const riseEnd = rising === 0 ? 0 : riseDelays[rising - 1] + RISE_S;
  return { riseDelays, wipeDelay, total: Math.max(riseEnd, lineCount <= 1 ? RISE_S : wipeDelay + WIPE_S) };
}

export const wipeTitleStyles = `
.scn .wpt { perspective: 900px; }
.scn .wpt .wpt-sr { position: absolute; width: 1px; height: 1px; margin: 0; padding: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }
.scn .wpt .wpt-ln { display: block; width: fit-content; max-width: 100%; color: #f5f5f7; transform-origin: 50% 100%; }
.scn .wpt .wpt-ln[data-last="true"] { background: linear-gradient(180deg, #f5f5f7, #a1a1a6); -webkit-background-clip: text; background-clip: text;
  -webkit-text-fill-color: transparent; color: transparent; padding-bottom: .06em; }
.scn .wpt .wpt-vis { display: block; }
.scn .wpt span::before { content: none; }
`;

export function WipeTitle({ lines, reduce, className }: { lines: readonly string[]; reduce: boolean; className?: string }) {
  const cls = ['wpt', className].filter(Boolean).join(' ');
  const lastIndex = lines.length - 1;
  if (reduce) {
    return (
      <h2 className={cls} data-reduce="true">
        {lines.map((l, i) => <span key={i} className="wpt-ln" data-last={lines.length > 1 && i === lastIndex}>{l}</span>)}
      </h2>
    );
  }
  const { riseDelays, wipeDelay } = wipeTiming(lines.length);
  return (
    <h2 className={cls}>
      <span className="wpt-sr">{lines.join(' ')}</span>
      <span className="wpt-vis" aria-hidden="true">
        {lines.map((l, i) => {
          const wipe = lines.length > 1 && i === lastIndex;
          return wipe ? (
            <motion.span key={i} className="wpt-ln" data-last="true"
              initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }}
              transition={{ delay: wipeDelay, duration: WIPE_S, ease: POWER4_IN_OUT }}>{l}</motion.span>
          ) : (
            <motion.span key={i} className="wpt-ln" data-last={lines.length === 1}
              initial={{ opacity: 0, y: 36, scale: 0.9, filter: 'blur(10px)', rotateX: -20 }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', rotateX: 0 }}
              transition={{ delay: riseDelays[i] ?? 0, duration: RISE_S, ease: EXPO_OUT }}>{l}</motion.span>
          );
        })}
      </span>
    </h2>
  );
}
