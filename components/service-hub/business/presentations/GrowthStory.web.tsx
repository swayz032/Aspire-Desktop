/**
 * Growth Story — adapted from "Growth Story Timeline" (Timeline 01) by @shadcnspace, 21st.dev #28273.
 * Show time, alternative presentation for the `timeline-track` primitive (milestone history).
 *
 * Kept from the original (its signature): the editorial milestone history — a date column, a rail with a line that
 * fills through the milestones, each milestone's title and supporting line, separated by hairline rules.
 * Adapted:
 *   - The scroll-linked progress line → one draw down the rail on mount, each milestone arriving as the line reaches
 *     it (no scroll listener, no scroll hijack, no forced storytelling: everything is readable once it lands).
 *   - class-variance-authority + Badge + per-item demo images and copy → plain props; only the plan's points
 *     (date, label, sub). No job photo here: one subject, the dates.
 *   - Theme tokens → stage palette; orange only on the accent point (dot + a flat row tint fill #cc5500, sub text #e87836).
 *     Tailwind → `.scn-gs-` CSS on the type roles, stepping down with the stage height.
 *   - Reduced motion → the final state at once, same layout.
 */
import React from 'react';
import { motion } from 'motion/react';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';
import { EASE, STAGE, type PresentationProps } from './contract';

/** Seconds the rail takes to travel one full milestone row (first and last rows draw half a row). */
const ROW_S = 0.3;

/** When the drawn line passes through row `i` (start, duration): first and last rows only draw to/from their dot. */
export function railSegment(i: number, n: number): { delay: number; duration: number } {
  if (i === 0) return { delay: 0, duration: ROW_S / 2 };
  const delay = ROW_S / 2 + (i - 1) * ROW_S;
  return { delay, duration: i === n - 1 ? ROW_S / 2 : ROW_S };
}

/** Dot centre, measured from the top of the rail cell (which includes the row padding). Date line-height is 1. */
const DOT_Y = 'calc(var(--gs-pad) + .5em)';

export const growthStoryStyles = scopeToStage(`
.scn-gs { width: 100%; min-width: 0; --gs-pad: 16px; }
.scn-gs-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: max-content 32px minmax(0, 1fr); column-gap: 12px;
  box-shadow: inset 0 -1px 0 rgba(255,255,255,.1); }
.scn-gs-row { grid-column: 1 / -1; display: grid; grid-template-columns: max-content 32px minmax(0, 1fr); grid-template-columns: subgrid;
  align-items: start; padding: var(--gs-pad) 16px; box-shadow: inset 0 1px 0 rgba(255,255,255,.1); }
.scn-gs-row[data-accent="true"] { background: rgba(204,85,0,.08); }
.scn-gs-d { display: block; font-size: ${typeVar('figureDays')}; font-weight: 400; line-height: 1; letter-spacing: -0.03em; color: ${STAGE.text2};
  white-space: nowrap; text-align: right; font-variant-numeric: tabular-nums; }
.scn-gs-row[data-accent="true"] .scn-gs-d { color: ${STAGE.text}; font-weight: 500; }
.scn-gs-rail { position: relative; align-self: stretch; margin: calc(-1 * var(--gs-pad)) 0; font-size: ${typeVar('figureDays')}; }
.scn-gs-rail::before,
.scn-gs-line { content: ""; position: absolute; left: 50%; width: 1px; margin-left: -0.5px; top: 0; bottom: 0; display: block; }
.scn-gs-rail::before { background: rgba(255,255,255,.1); }
.scn-gs-line { background: rgba(255,255,255,.5); transform-origin: 50% 0; }
.scn-gs-row[data-pos="first"] .scn-gs-rail::before,
.scn-gs-row[data-pos="first"] .scn-gs-line { top: ${DOT_Y}; }
.scn-gs-row[data-pos="last"] .scn-gs-rail::before,
.scn-gs-row[data-pos="last"] .scn-gs-line { bottom: auto; height: ${DOT_Y}; }
.scn-gs-dot { position: absolute; left: 50%; top: ${DOT_Y}; width: 11px; height: 11px; margin: -5.5px 0 0 -5.5px; display: block; border-radius: 50%;
  background: ${STAGE.muted}; }
.scn-gs-row[data-accent="true"] .scn-gs-dot { background: ${STAGE.accent}; }
.scn-gs-body { display: block; min-width: 0; padding-top: max(0px, calc(${typeVar('figureDays')} / 2 - ${typeVar('itemTitle')} * .625)); }
.scn-gs-l { display: block; font-size: ${typeVar('itemTitle')}; font-weight: 500; line-height: 1.25; letter-spacing: -0.01em; color: ${STAGE.text};
  overflow-wrap: break-word; }
.scn-gs-s { display: block; margin-top: 4px; font-size: ${typeVar('support')}; line-height: 1.4; color: ${STAGE.text3}; overflow-wrap: break-word; }
.scn-gs-row[data-accent="true"] .scn-gs-s { color: ${STAGE.accentText}; }
@container scn (max-height: 880px) {
  .scn-gs { --gs-pad: 12px; }
}
@container scn (max-height: 720px) {
  .scn-gs { --gs-pad: 12px; }
  .scn-gs-row { padding-left: 12px; padding-right: 12px; }
}
@container scn (max-height: 620px) {
  .scn-gs { --gs-pad: 8px; }
}
`);

const from = <T extends object>(reduce: boolean, initial: T): T | false => (reduce ? false : initial);

export function GrowthStory({ v, reduce }: PresentationProps<'timeline-track'>) {
  const n = v.points.length;
  return (
    <div className="scn-gs" data-qa="visual">
      <ol className="scn-gs-list">
        {v.points.map((p, i) => {
          const seg = railSegment(i, n);
          // The line reaches this milestone's dot at i rows; the milestone lands with it.
          const arrive = i * ROW_S;
          const land = { delay: Math.max(0, arrive - 0.04), duration: 0.4, ease: EASE };
          return (
            <li key={p.key} className="scn-gs-row" data-accent={p.accent} data-pos={i === 0 ? 'first' : i === n - 1 ? 'last' : 'middle'}>
              <motion.span className="scn-gs-d" initial={from(reduce, { opacity: 0, y: 8 })} animate={{ opacity: 1, y: 0 }} transition={land}>{p.date}</motion.span>
              <span className="scn-gs-rail" aria-hidden="true">
                <motion.i className="scn-gs-line" initial={from(reduce, { scaleY: 0 })} animate={{ scaleY: 1 }} transition={{ ...seg, ease: 'linear' }} />
                <motion.i className="scn-gs-dot" initial={from(reduce, { opacity: 0, scale: 0.4 })} animate={{ opacity: 1, scale: 1 }} transition={{ delay: arrive, duration: 0.2, ease: EASE }} />
              </span>
              <motion.span className="scn-gs-body" initial={from(reduce, { opacity: 0, y: 10 })} animate={{ opacity: 1, y: 0 }} transition={land}>
                <span className="scn-gs-l">{p.label}</span>
                <span className="scn-gs-s">{p.sub}</span>
              </motion.span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
