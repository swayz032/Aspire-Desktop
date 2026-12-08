/**
 * Feature Carousel — adapted from "Feature Carousel" by 0xUrvish (@0xUrvish), 21st.dev #10466. Magic Canvas V1.2 W7,
 * Immersive Research (alternative, compact choices for 2–4 records).
 *
 * Kept: a column of choices beside one featured card, with the neighbouring cards fanned behind it (turned ±3°,
 * smaller, dimmer) so the deck reads as a set. Adapted: the forced auto-advance and its pause-on-hover are removed —
 * the owner drives it only (click, or arrow keys / Home / End on a vertical tablist with a roving tabindex); it starts
 * on the highlighted record; the looping chip wheel → a still list of record titles (no wrap-around); feature images
 * and "Live Session" chrome → the record itself (tag, title, detail); hugeicons → lucide-react; springs → the house
 * ease (no bounce); reduced motion = the chosen card is simply shown. Tailwind → scoped CSS.
 */
import React, { useId } from 'react';
import { motion } from 'motion/react';
import { ChevronRight } from 'lucide-react';
import { keepTogether } from '../copy';
import { typeVar } from '../composition/canvasType';
import { scopeToStage } from '../composition/scopeToStage';
import { EASE, STAGE, type PresentationProps } from './contract';
import { highlightedIndex } from './researchDeck.web';

type Status = 'active' | 'prev' | 'next' | 'hidden';
const statusOf = (i: number, selected: number): Status =>
  (i === selected ? 'active' : i === selected - 1 ? 'prev' : i === selected + 1 ? 'next' : 'hidden');
const POSE: Record<Status, { x: number; rotate: number; scale: number; opacity: number }> = {
  active: { x: 0, rotate: 0, scale: 1, opacity: 1 },
  prev: { x: -14, rotate: -3, scale: 0.94, opacity: 0.5 },
  next: { x: 14, rotate: 3, scale: 0.94, opacity: 0.5 },
  hidden: { x: 0, rotate: 0, scale: 0.9, opacity: 0 },
};
const Z: Record<Status, number> = { active: 3, prev: 2, next: 2, hidden: 1 };

export const featureCarouselStyles = scopeToStage(`
.scn-fc { width: 100%; display: grid; grid-template-columns: minmax(0, .82fr) minmax(0, 1fr); gap: 22px; align-items: center; }
.scn-fc-tabs { display: flex; flex-direction: column; gap: 6px; }
.scn-fc-tab { appearance: none; margin: 0; width: 100%; text-align: left; font: inherit; cursor: pointer;
  display: grid; grid-template-columns: 8px minmax(0, 1fr) 16px; align-items: center; gap: 10px;
  padding: 12px 12px 12px 14px; border-radius: 14px; border: 1px solid transparent; background: transparent;
  color: ${STAGE.text3}; font-size: ${typeVar('label')}; font-weight: 500; line-height: 1.35;
  transition: background 200ms ease, border-color 200ms ease, color 200ms ease; }
.scn-fc-tab:hover { color: ${STAGE.text}; }
.scn-fc-tab[aria-selected="true"] { color: ${STAGE.text}; background: rgba(255,255,255,.07); border-color: rgba(255,255,255,.14); }
.scn-fc-tab:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 2px; }
.scn-fc-mark { width: 7px; height: 7px; border-radius: 999px; background: transparent; }
.scn-fc-tab[data-highlighted="true"] .scn-fc-mark { background: ${STAGE.accent}; }
.scn-fc-go { color: ${STAGE.text3}; opacity: 0; transition: opacity 200ms ease; }
.scn-fc-tab[aria-selected="true"] .scn-fc-go { opacity: 1; }
.scn-fc-deck { display: grid; min-width: 0; }
.scn-fc-card { grid-area: 1 / 1; display: flex; flex-direction: column; gap: 10px; padding: 24px 26px; border-radius: 22px;
  border: 1px solid ${STAGE.hair}; transform-origin: 50% 60%;
  background: linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,0) 45%), #232326;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.07), 0 28px 56px -32px rgba(0,0,0,.8); }
.scn-fc-card[data-highlighted="true"] { border-color: ${STAGE.accent}; }
.scn-fc-copy { display: flex; flex-direction: column; gap: 10px; }
.scn-fc-tag { margin: 0; color: ${STAGE.text3}; font-size: ${typeVar('label')}; font-weight: 500; }
.scn-fc-card[data-highlighted="true"] .scn-fc-tag { color: ${STAGE.accentText}; }
.scn-fc-title { margin: 0; color: ${STAGE.text}; font-size: ${typeVar('itemTitle')}; font-weight: 500; letter-spacing: -0.015em; line-height: 1.2; }
.scn-fc-detail { margin: 0; color: ${STAGE.text2}; font-size: ${typeVar('support')}; line-height: 1.45; }
.scn-fc[data-reduce="true"] .scn-fc-tab, .scn-fc[data-reduce="true"] .scn-fc-go { transition: none; }
@container scn (max-height: 720px) { .scn-fc-card { padding: 20px 22px; } .scn-fc-tab { padding-block: 10px; } }
`);

/** Beats: one per record — Tim advances the carousel record by record (plan order); settled = the highlighted record. */
export const featureCarouselBeats = (v: { items: readonly unknown[] }) => Math.max(1, v.items.length);

export function FeatureCarousel({ v, reduce, beat }: PresentationProps<'evidence-list'>) {
  const items = v.items;
  const last = Math.max(0, items.length - 1);
  // Hands-free: Tim's beat chooses the featured record; the list is a readable index, not buttons.
  const selected = beat === undefined ? highlightedIndex(items) : Math.min(last, Math.max(0, Math.floor(beat)));
  const base = useId();
  const tabId = (i: number) => `${base}-fc-tab-${i}`;
  const panelId = `${base}-fc-panel`;
  const transition = reduce ? { duration: 0 } : { duration: 0.42, ease: EASE };

  return (
    <div className="scn-fc" data-qa="visual" data-reduce={reduce}>
      <div className="scn-fc-tabs" role="list" aria-label={`${items.length} records`}>
        {items.map((it, i) => (
          <div key={it.key} id={tabId(i)} role="listitem" className="scn-fc-tab"
            data-key={it.key} data-highlighted={it.highlighted} aria-current={i === selected ? 'true' : undefined} aria-selected={i === selected}>
            <span className="scn-fc-mark" aria-hidden="true" />
            <span>{it.title}</span>
            <ChevronRight className="scn-fc-go" size={16} strokeWidth={2} aria-hidden="true" />
          </div>
        ))}
      </div>
      <div className="scn-fc-deck" id={panelId} role="tabpanel" aria-labelledby={items.length ? tabId(selected) : undefined}>
        {items.map((it, i) => {
          const status = statusOf(i, selected);
          const shown = status === 'active';
          return (
            <motion.article key={it.key} className="scn-fc-card" data-key={it.key} data-highlighted={it.highlighted} aria-hidden={shown ? undefined : true}
              initial={false} animate={POSE[status]} transition={transition} style={{ zIndex: Z[status], pointerEvents: shown ? 'auto' : 'none' }}>
              <motion.div initial={false} animate={{ opacity: shown ? 1 : 0 }}
                transition={reduce ? { duration: 0 } : { duration: 0.28, ease: EASE, delay: shown ? 0.12 : 0 }}
                className="scn-fc-copy">
                <p className="scn-fc-tag">{it.tag}</p>
                <h3 className="scn-fc-title">{it.title}</h3>
                {it.detail && <p className="scn-fc-detail">{keepTogether(it.detail)}</p>}
              </motion.div>
            </motion.article>
          );
        })}
      </div>
    </div>
  );
}
