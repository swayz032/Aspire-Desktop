/**
 * Journal — adapted from "3D Journal Page Carousel" (Journal Spread Carousel) by @kedhareswer, 21st.dev #44662.
 * Open evidence (Living Documents), alternative presentation — recorded evidence only.
 *
 * Kept from the original (its signature): pages of a journal held in 3D — the open page flat in the middle, the pages
 * before and after it stacked edge-on to either side and stepping back into depth — and a turn that carries the whole
 * set along that arc.
 * Adapted:
 *   - Two-page photo/scrapbook spreads with prints, handwritten notes and an embedded handwriting font → one recorded
 *     record per page, as text (tag, title, detail). Nothing that is not in the plan.
 *   - Autoplay interval, wheel listener and drag-to-flick → page turns only by the Previous / Next buttons and the arrow
 *     keys (Home / End jump to the first / last page). No timers, no wheel or scroll handling, no window listeners.
 *   - Toolbar chips, title/meta header and the action bar (share, delete, add) → removed; page dots stay as a quiet,
 *     non-interactive position marker (the opened record's dot carries the orange).
 *   - RAF tween + style writes → motion/react, one 420ms turn per page (EASE, no overshoot); a new press retargets the
 *     turn at once.
 *   - Paper colour, gutter shading, scrapbook prints and the indigo backdrop → Aspire re-skin: flat Service Hub grey
 *     pages with a fine hairline and a slightly firmer hairline on the bound edge, type roles on a 4/8px rhythm.
 *   - Opens on the record Tim opened (or the first page); that page alone carries the orange border.
 *   - Reduced motion → turns are instant, same layout.
 */
import React, { useId } from 'react';
import { motion } from 'motion/react';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';
import { keepTogether } from '../copy';
import { EASE, STAGE, type PresentationProps } from './contract';

const TURN_S = 0.42;

/** Where page `p` steps from the open page sits (0 = open, flat; ±1 = nearest page of each side stack). */
export function journalPose(p: number): { x: string; z: number; rotateY: number; opacity: number } {
  if (p === 0) return { x: '0%', z: 0, rotateY: 0, opacity: 1 };
  const s = p < 0 ? -1 : 1;
  const d = Math.abs(p);
  return { x: `${s * (54 + (d - 1) * 5)}%`, z: -(240 + (d - 1) * 40), rotateY: -s * 75, opacity: Math.max(0.35, 0.72 - (d - 1) * 0.2) };
}

export const journalCarouselStyles = scopeToStage(`
.scn-jr { position: relative; box-sizing: border-box; width: 100%; min-width: 0; min-height: 0; max-height: 100%;
  display: flex; flex-direction: column; justify-content: center; }
.scn-jr-view { overflow: hidden; padding-block: 12px; }
.scn-jr-stage { perspective: 1600px; perspective-origin: 50% 50%; }
.scn-jr-pages { list-style: none; margin: 0 auto; padding: 0; width: 64%; display: grid; grid-template-columns: minmax(0, 1fr);
  transform-style: preserve-3d; }
.scn-jr-page { grid-area: 1 / 1; position: relative; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center;
  padding: 24px 24px 24px 32px; border: 1px solid ${STAGE.hair}; border-left-color: ${STAGE.hairStrong}; border-radius: 4px 12px 12px 4px;
  background: #242426; box-shadow: 0 16px 32px -20px rgba(0,0,0,.8);
  max-height: max(220px, calc(100cqh - 290px)); overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.22) transparent; }
.scn-jr-page[data-highlighted="true"] { border-color: ${STAGE.accent}; }
.scn-jr-tag { display: block; color: ${STAGE.accentText}; font-size: ${typeVar('label')}; font-weight: 600; letter-spacing: .08em;
  text-transform: uppercase; line-height: 1.3; }
.scn-jr-t { display: block; margin-top: 8px; color: ${STAGE.text}; font-size: ${typeVar('itemTitle')}; font-weight: 500; letter-spacing: -0.015em;
  line-height: 1.25; overflow-wrap: break-word; }
.scn-jr-d { display: block; margin-top: 16px; padding-top: 16px; border-top: 1px solid rgba(255,255,255,.1); color: ${STAGE.text2};
  font-size: ${typeVar('support')}; line-height: 1.5; overflow-wrap: break-word; }
.scn-jr-bar { display: flex; align-items: center; justify-content: center; gap: 16px; margin-top: 16px; }
.scn-jr-btn { appearance: none; box-sizing: border-box; width: 40px; height: 40px; margin: 0; padding: 0; border-radius: 999px;
  border: 1px solid rgba(255,255,255,.18); background: rgba(255,255,255,.04); color: ${STAGE.text}; display: inline-grid; place-items: center;
  cursor: pointer; transition: background 160ms ease, opacity 160ms ease; }
.scn-jr-btn:hover { background: rgba(255,255,255,.1); }
.scn-jr-btn[aria-disabled="true"] { opacity: .35; cursor: default; background: rgba(255,255,255,.04); }
.scn-jr-btn:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 2px; }
.scn-jr-dots { display: flex; align-items: center; gap: 8px; }
.scn-jr-dots i { display: block; width: 6px; height: 6px; border-radius: 50%; background: rgba(255,255,255,.28); transition: transform 200ms ease, background 200ms ease; }
.scn-jr-dots i[data-highlighted="true"] { background: ${STAGE.accent}; }
.scn-jr-dots i[data-on="true"] { transform: scale(1.45); }
.scn-jr-dots i[data-on="true"][data-highlighted="false"] { background: ${STAGE.text}; }
.scn-jr-live { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@container scn (max-height: 720px) {
  .scn-jr-page { padding: 16px 20px 16px 24px; }
  .scn-jr-d { margin-top: 12px; padding-top: 12px; line-height: 1.45; }
  .scn-jr-bar { margin-top: 8px; }
}
@container scn (max-height: 620px) {
  .scn-jr-view { padding-block: 8px; }
  .scn-jr-btn { width: 36px; height: 36px; }
}
`);

const Chevron = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
);

/** Beats: one per page — Tim turns the journal page by page (plan order); settled = the highlighted record's page. */
export const journalCarouselBeats = (v: { items: readonly unknown[] }) => Math.max(1, v.items.length);

export function JournalCarousel({ v, reduce, beat }: PresentationProps<'evidence-list'>) {
  const n = v.items.length;
  const pagesId = useId();
  // Hands-free: Tim's beat turns the pages; there are no page buttons for the owner.
  const at = beat === undefined ? Math.max(0, v.items.findIndex((i) => i.highlighted)) : Math.min(n - 1, Math.max(0, Math.floor(beat)));
  const current = v.items[at];

  const turn = reduce ? { duration: 0 } : { duration: TURN_S, ease: EASE };
  return (
    <div className="scn-jr" data-qa="visual">
      <div className="scn-jr-view">
        <div className="scn-jr-stage">
          <ol className="scn-jr-pages" id={pagesId}>
            {v.items.map((item, i) => {
              const p = i - at;
              const hidden = p !== 0;
              return (
                <motion.li key={item.key} className="scn-jr-page" data-key={item.key} data-highlighted={item.highlighted}
                  aria-current={item.highlighted ? 'true' : undefined} aria-hidden={hidden || undefined} inert={hidden || undefined}
                  initial={reduce ? false : { x: '0%', z: -120, rotateY: 0, opacity: 0 }}
                  animate={journalPose(p)}
                  transition={reduce ? turn : { ...turn, delay: p === 0 ? 0.04 : 0.12 }}>
                  <span className="scn-jr-tag">{item.tag}</span>
                  <span className="scn-jr-t">{item.title}</span>
                  {item.detail && <span className="scn-jr-d">{keepTogether(item.detail)}</span>}
                </motion.li>
              );
            })}
          </ol>
        </div>
      </div>
      {n > 1 && (
        <div className="scn-jr-bar" aria-hidden="true">
          <span className="scn-jr-dots">
            {v.items.map((item, i) => <i key={item.key} data-on={i === at} data-highlighted={item.highlighted} />)}
          </span>
        </div>
      )}
      <p className="scn-jr-live" aria-live="polite" aria-atomic="true">{current?.title}</p>
    </div>
  );
}
