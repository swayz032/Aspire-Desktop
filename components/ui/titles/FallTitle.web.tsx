/**
 * Fall Title — Adapted from AnimatedFall (founder-supplied, 2026-12-01).
 *
 * Kept from the original (its signature): a solid block covers each word (110% of its width, 90% of its height,
 * rounded corners), then every block drops away with a tumble (y 1200–1600 px, x ±150 px, rotation ±360°,
 * power2.in ≈ cubic-bezier(0.55, 0, 1, 0.45), stagger 0.02 s) and leaves the words behind.
 * Changed:
 *   - GSAP SplitText + ScrollTrigger timeline → words split here, one motion/react animation per block, played once on
 *     mount. No gsap, no scroll trigger.
 *   - Math.random → a seeded generator keyed on the headline text (createRng/hashSeed), so a replay looks identical.
 *   - Any colour → burnt orange #cc5500 (the one accent fill).
 *   - Total time capped at 1.2 s: 1 s per block, stagger shrunk for long headlines.
 *   - Blocks fade out over the last 30% of their fall and are removed when done, so nothing lingers on the stage; the
 *     title clips sideways (overflow-x: clip) and the stage itself clips the fall.
 *   - The blocks and visual words are aria-hidden; the full headline sits in a visually-hidden span.
 *   - Reduced motion → the plain headline (one span per line, the same markup a regular scene title uses).
 */
import React, { useState } from 'react';
import { motion } from 'motion/react';
import { createRng, hashSeed } from './headingRaster';

const FILL = '#cc5500';
const FALL_S = 1;
const STAGGER_S = 0.02;
/** The whole effect (last block's delay + its fall) never exceeds this. */
export const FALL_TOTAL_MAX_S = 1.2;
const FALL_EASE = [0.55, 0, 1, 0.45] as const;

export const fallTitleStyles = `
.flt { position: relative; overflow-x: clip; }
.flt.flt .flt-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0);
  clip-path: inset(50%); white-space: nowrap; border: 0; }
.flt.flt .flt-vis, .flt.flt .flt-line { display: inline; }
.flt.flt .flt-w { position: relative; display: inline-block; }
.flt.flt .flt-box { position: absolute; top: 0; left: -5%; width: 110%; height: 90%; border-radius: .12em; background: ${FILL};
  pointer-events: none; will-change: transform, opacity; }
.flt.flt .flt-sr::before, .flt.flt .flt-vis::before, .flt.flt .flt-line::before, .flt.flt .flt-w::before, .flt.flt .flt-box::before { content: none; }
`;

export type FallPath = { x: number; y: number; rotate: number; delay: number };

/** Deterministic fall for each word of the headline (same text → same tumble). */
export function fallPaths(lines: readonly string[]): FallPath[] {
  const words = lines.flatMap((l) => l.split(' ').filter((w) => w.length > 0));
  const rng = createRng(hashSeed(lines.join('\n')));
  const r = (lo: number, hi: number) => lo + (hi - lo) * rng();
  const stagger = words.length > 1 ? Math.min(STAGGER_S, (FALL_TOTAL_MAX_S - FALL_S) / (words.length - 1)) : 0;
  return words.map((_, i) => ({ y: r(1200, 1600), x: r(-150, 150), rotate: r(-360, 360), delay: i * stagger }));
}

export function FallTitle({ lines, reduce, className, as = 'span' }: {
  lines: readonly string[];
  reduce: boolean;
  className?: string;
  /** Element to render; the host decides the heading level (default a span placed inside the host heading). */
  as?: 'h1' | 'h2' | 'h3' | 'span';
}) {
  const [done, setDone] = useState(false);
  const Tag = as;
  const cls = ['flt', className].filter(Boolean).join(' ');
  if (reduce) {
    return <Tag className={cls}>{lines.map((l, i) => <span key={`${i}:${l}`}>{l}</span>)}</Tag>;
  }
  const paths = fallPaths(lines);
  let n = 0;
  return (
    <Tag className={cls} data-title-fx="fall">
      <span className="flt-sr">{lines.join(' ')}</span>
      <span className="flt-vis" aria-hidden="true">
        {lines.map((line, li) => (
          <span className="flt-line" key={`${li}:${line}`}>
            {li > 0 ? ' ' : null}
            {line.split(' ').filter((w) => w.length > 0).map((w, wi) => {
              const p = paths[n];
              const last = n === paths.length - 1;
              n += 1;
              return (
                <React.Fragment key={`${li}-${wi}`}>
                  {wi > 0 ? ' ' : null}
                  <span className="flt-w">
                    {w}
                    {!done && (
                      <motion.span className="flt-box" initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                        animate={{ x: p.x, y: p.y, rotate: p.rotate, opacity: [1, 1, 0] }}
                        transition={{
                          duration: FALL_S, ease: FALL_EASE, delay: p.delay,
                          opacity: { duration: FALL_S, delay: p.delay, times: [0, 0.7, 1], ease: 'linear' },
                        }}
                        onAnimationComplete={last ? () => setDone(true) : undefined} />
                    )}
                  </span>
                </React.Fragment>
              );
            })}
          </span>
        ))}
      </span>
    </Tag>
  );
}
