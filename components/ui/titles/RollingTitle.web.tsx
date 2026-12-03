/**
 * Rolling Title — the RollingLine technique from the founder-supplied "Forge" hero (third-party, supplied 2026-12-01;
 * reference only), adapted for the Magic Canvas headline:
 *   - when a line's TEXT CHANGES its old letters lift out and the new letters rise in; the first mount rises in once
 *   - letter stagger 0.03 s, scaled down so a long line's total stagger never exceeds 0.45 s
 *   - words never break: the line wraps per word; each word is its own mask (clip-path, so the word keeps its text
 *     baseline) with its letters inside
 *   - the full headline is read from one visually-hidden span; the rolling letters are aria-hidden
 *   - reduced motion → plain text swap
 * Removed from the source: the hover "nail" effect (decorative).
 */
import React from 'react';
import { AnimatePresence, motion } from 'motion/react';

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const EASE_IN = [0.55, 0, 1, 0.45] as const;
const STEP = 0.03;
const STAGGER_CAP = 0.45;
const EXIT_STEP = 0.02;
const EXIT_CAP = 0.3;
const LINE_DELAY = 0.08;

/** Per-letter stagger so `count` letters never take longer than `cap` to start. */
export function staggerStep(count: number, step: number = STEP, cap: number = STAGGER_CAP): number {
  return count <= 1 ? 0 : Math.min(step, cap / (count - 1));
}

/** Scoped under the stage; beats the composer's `.scn-headline span` rules (display inline, spaces between spans). */
export const rollingTitleStyles = `
.scn .rtl .rtl-sr { position: absolute; width: 1px; height: 1px; margin: 0; padding: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }
.scn .rtl .rtl-vis, .scn .rtl .rtl-ln, .scn .rtl .rtl-plain { display: inline; }
.scn .rtl .rtl-w { display: inline-block; white-space: nowrap; clip-path: inset(-0.12em -0.08em -0.18em -0.08em); }
.scn .rtl .rtl-ch { display: inline-block; white-space: pre; }
.scn .rtl .rtl-sr::before, .scn .rtl .rtl-vis::before, .scn .rtl .rtl-ln::before, .scn .rtl .rtl-w::before,
.scn .rtl .rtl-ch::before, .scn .rtl .rtl-plain::before { content: none; }
`;

function RollingLine({ text, delay }: { text: string; delay: number }) {
  const words = text.split(' ');
  const count = text.replace(/ /g, '').length;
  const inStep = staggerStep(count, STEP, STAGGER_CAP);
  const outStep = staggerStep(count, EXIT_STEP, EXIT_CAP);
  let index = 0;
  return (
    <AnimatePresence mode="wait">
      <motion.span key={text} className="rtl-ln">
        {words.map((word, wi) => (
          <React.Fragment key={`${wi}-${word}`}>
            {wi > 0 && ' '}
            <span className="rtl-w">
              {Array.from(word).map((ch, ci) => {
                const i = index;
                index += 1;
                return (
                  <motion.span
                    key={`${ci}-${ch}`}
                    className="rtl-ch"
                    initial={{ y: '120%' }}
                    animate={{ y: '0%', transition: { delay: delay + i * inStep, duration: 0.5, ease: EASE_OUT } }}
                    exit={{ y: '-120%', transition: { delay: i * outStep, duration: 0.26, ease: EASE_IN } }}
                  >
                    {ch}
                  </motion.span>
                );
              })}
            </span>
          </React.Fragment>
        ))}
      </motion.span>
    </AnimatePresence>
  );
}

export function RollingTitle({ lines, className, reduce }: { lines: readonly string[]; className?: string; reduce: boolean }) {
  const cls = ['rtl', className].filter(Boolean).join(' ');
  if (reduce) {
    return (
      <h2 className={cls} data-reduce="true">
        {lines.map((l, i) => <React.Fragment key={i}>{i > 0 && ' '}<span className="rtl-plain">{l}</span></React.Fragment>)}
      </h2>
    );
  }
  return (
    <h2 className={cls}>
      <span className="rtl-sr">{lines.join(' ')}</span>
      <span className="rtl-vis" aria-hidden="true">
        {lines.map((l, i) => <React.Fragment key={i}>{i > 0 && ' '}<RollingLine text={l} delay={i * LINE_DELAY} /></React.Fragment>)}
      </span>
    </h2>
  );
}
