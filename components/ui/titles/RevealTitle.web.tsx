/**
 * Reveal Title — Adapted from RevealText (founder-supplied, 2026-12-01).
 *
 * Kept from the original (its signature): each word rises a little and sharpens out of a blur, one after another
 * (stagger 0.045 s, 0.8 s per word, ease [0.215, 0.61, 0.355, 1]).
 * Changed:
 *   - useInView scroll trigger → plays once on mount (a scene title is on screen the moment the scene arrives).
 *   - Words are split here from the plan's headline lines; no other text is added.
 *   - The animated words are aria-hidden; the full headline sits in a visually-hidden span so assistive tech reads one
 *     plain sentence, never word fragments.
 *   - Reduced motion → the plain headline (one span per line, the same markup a regular scene title uses).
 *   - Size, weight and colour are inherited from the host heading (`className`), so the effect settles to exactly the
 *     regular text.
 */
import React from 'react';
import { motion, type Variants } from 'motion/react';

/** Seconds between words and per word (from the original). */
const STAGGER_S = 0.045;
const WORD_S = 0.8;
const WORD_EASE = [0.215, 0.61, 0.355, 1] as const;

/**
 * The doubled `.rvt.rvt` selectors outrank host rules such as `.scn .scn-headline span + span::before` (which inserts
 * a space between line spans) and `.scn .scn-headline span { display: inline }` (which would stop words transforming).
 */
export const revealTitleStyles = `
.rvt { position: relative; }
.rvt.rvt .rvt-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0);
  clip-path: inset(50%); white-space: nowrap; border: 0; }
.rvt.rvt .rvt-vis { display: inline; }
.rvt.rvt .rvt-line { display: inline; }
.rvt.rvt .rvt-w { display: inline-block; will-change: transform, filter, opacity; }
.rvt.rvt .rvt-sr::before, .rvt.rvt .rvt-vis::before, .rvt.rvt .rvt-line::before, .rvt.rvt .rvt-w::before { content: none; }
`;

const container: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: STAGGER_S, delayChildren: 0 } },
};
const word: Variants = {
  hidden: { opacity: 0, y: 24, filter: 'blur(10px)' },
  visible: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: WORD_S, ease: WORD_EASE } },
};

/** Splits each line into words (non-breaking spaces from `keepTogether` stay inside their word). */
export const splitWords = (line: string): string[] => line.split(' ').filter((w) => w.length > 0);

type TitleTag = 'h1' | 'h2' | 'h3' | 'span';

export function RevealTitle({ lines, reduce, className, as = 'span' }: {
  lines: readonly string[];
  reduce: boolean;
  className?: string;
  /** Element to render; the host decides the heading level (default a span placed inside the host heading). */
  as?: TitleTag;
}) {
  const Tag = as;
  const cls = ['rvt', className].filter(Boolean).join(' ');
  if (reduce) {
    return <Tag className={cls}>{lines.map((l, i) => <span key={`${i}:${l}`}>{l}</span>)}</Tag>;
  }
  return (
    <Tag className={cls} data-title-fx="reveal">
      <span className="rvt-sr">{lines.join(' ')}</span>
      <motion.span className="rvt-vis" aria-hidden="true" variants={container} initial="hidden" animate="visible">
        {lines.map((line, li) => (
          <span className="rvt-line" key={`${li}:${line}`}>
            {li > 0 ? ' ' : null}
            {splitWords(line).map((w, wi) => (
              <React.Fragment key={`${li}-${wi}`}>
                {wi > 0 ? ' ' : null}
                <motion.span className="rvt-w" variants={word}>{w}</motion.span>
              </React.Fragment>
            ))}
          </span>
        ))}
      </motion.span>
    </Tag>
  );
}
