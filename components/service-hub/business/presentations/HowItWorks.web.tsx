/**
 * How It Works — "Explain causal links", alternative presentation for `cause-chain`.
 * Technique from "How It Works" by @chamaac (21st.dev #19861); look is Aspire's own.
 *
 * What was adapted (Magic Canvas V1.2 W5, component_dispositions.csv, ASPIRE_DESIGN_STANDARDS.md):
 *   - Kept only the technique: numbered steps joined by a connector that runs from one step to the next. Everything else
 *     is re-skinned to Aspire — clear hairline cards on the stage greys (no pastel themes, pins, rotation, handwriting
 *     numerals or ruled-paper backdrop), tabular "01, 02, …" numerals in Aspire type roles, 4/8 px rhythm.
 *   - One connector per step i → step i+1 only. The ONE motion: the connectors reveal once, in causal order (each 320 ms,
 *     ~1 s in total). The original's marching dashes looped forever: removed. The cards are there at once (answer first).
 *   - All steps visible; no step carousel. The accent (the consequence) is marked only by its #e87836 numeral and a
 *     brighter hairline — no orange border glow. `reduce` → connectors drawn at once, same layout.
 */
import React from 'react';
import { motion } from 'motion/react';
import { keepTogether } from '../copy';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';
import { EASE, STAGE, type PresentationProps } from './contract';

/** Seconds between one connector and the next during the single entry reveal. */
const STEP_DELAY = 0.2;
/** Numeral column (px) and card left padding (px): the connector runs between numeral centres. */
const NUM_W = 32;
const PAD_X = 16;

export const howItWorksStyles = scopeToStage(`
.scn-hiw { margin: 0; min-width: 0; container: scn-hiw / inline-size; }
.scn-hiw-cap { margin: 0 0 16px; color: ${STAGE.text3}; font-size: ${typeVar('label')}; line-height: 1.4; }
.scn-hiw-list { list-style: none; margin: 0; padding: 0; display: grid; --hiw-pad: 16px; --hiw-gap: 16px; --hiw-shift: clamp(16px, 6cqi, 40px);
  gap: var(--hiw-gap); }
.scn-hiw-step { position: relative; display: grid; grid-template-columns: ${NUM_W}px minmax(0, 1fr); column-gap: 16px; align-items: start;
  padding: var(--hiw-pad) 24px var(--hiw-pad) ${PAD_X}px; border-radius: 16px; background: ${STAGE.glass}; box-shadow: inset 0 0 0 1px ${STAGE.hair}; }
.scn-hiw-step[data-side="start"] { margin-right: var(--hiw-shift); }
.scn-hiw-step[data-side="end"] { margin-left: var(--hiw-shift); }
.scn-hiw-step[data-accent="true"] { box-shadow: inset 0 0 0 1px ${STAGE.hairStrong}; }
.scn-hiw-num { display: block; padding-top: 2px; text-align: center; color: ${STAGE.text3}; font-size: ${typeVar('itemTitle')}; font-weight: 500;
  line-height: 1; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.scn-hiw-step[data-accent="true"] .scn-hiw-num { color: ${STAGE.accentText}; }
.scn-hiw-text { min-width: 0; }
.scn-hiw-t { margin: 0; color: ${STAGE.text}; font-size: ${typeVar('body')}; font-weight: 500; line-height: 1.4; text-wrap: pretty; }
.scn-hiw-d { margin: 4px 0 0; color: ${STAGE.text3}; font-size: ${typeVar('support')}; line-height: 1.45; text-wrap: pretty; }
/* Connector: from under this card's numeral to the top edge of the next card, above its numeral. */
.scn-hiw-link { position: absolute; top: calc(var(--hiw-pad) + 2px + ${typeVar('itemTitle')} + 8px); bottom: calc(-1 * var(--hiw-gap));
  width: var(--hiw-shift); pointer-events: none; }
.scn-hiw-link[data-dir="right"] { left: ${PAD_X + NUM_W / 2}px; }
.scn-hiw-link[data-dir="left"] { left: calc(${PAD_X + NUM_W / 2}px - var(--hiw-shift)); }
.scn-hiw-link svg { display: block; width: 100%; height: 100%; overflow: visible; }
.scn-hiw-link path { fill: none; stroke: ${STAGE.muted}; stroke-width: 1.5; stroke-linecap: round; }
@container scn-hiw (max-width: 420px) {
  .scn-hiw-list { --hiw-shift: 12px; }
}
@container scn (max-height: 720px) {
  .scn-hiw-cap { margin-bottom: 12px; }
  .scn-hiw-list { --hiw-pad: 12px; --hiw-gap: 8px; }
}
@container scn (max-height: 620px) {
  .scn-hiw-list { --hiw-pad: 8px; --hiw-gap: 8px; }
  .scn-hiw-d { line-height: 1.38; }
}
`);

export function HowItWorks({ v, reduce }: PresentationProps<'cause-chain'>) {
  return (
    <figure className="scn-hiw" data-presentation="how-it-works">
      <figcaption className="scn-hiw-cap">{keepTogether(v.caption)}</figcaption>
      <ol className="scn-hiw-list">
        {v.steps.map((s, i) => {
          const side = i % 2 === 0 ? 'start' : 'end';
          const next = v.steps[i + 1];
          return (
            <li key={s.key} className="scn-hiw-step" data-key={s.key} data-accent={s.accent} data-side={side}>
              <span className="scn-hiw-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <div className="scn-hiw-text">
                <p className="scn-hiw-t">{keepTogether(s.title)}</p>
                <p className="scn-hiw-d">{keepTogether(s.detail)}</p>
              </div>
              {next && (
                <motion.span className="scn-hiw-link" data-from={s.key} data-to={next.key} data-dir={side === 'start' ? 'right' : 'left'} aria-hidden="true"
                  initial={reduce ? false : { clipPath: 'inset(0% -20% 100% -20%)' }} animate={{ clipPath: 'inset(0% -20% 0% -20%)' }}
                  transition={{ delay: 0.12 + i * STEP_DELAY, duration: 0.32, ease: EASE }}>
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
                    <path d={side === 'start' ? 'M 0 0 C 0 56, 100 44, 100 100' : 'M 100 0 C 100 56, 0 44, 0 100'} vectorEffect="non-scaling-stroke" />
                  </svg>
                </motion.span>
              )}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
