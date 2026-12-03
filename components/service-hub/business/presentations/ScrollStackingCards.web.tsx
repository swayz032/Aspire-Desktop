/**
 * Scroll Stacking Cards — adapted from "Scroll Stacking Cards" (Project Deck) by Aakash Mehra (@aakashmehra),
 * 21st.dev #44928. Magic Canvas V1.2 W7, Immersive Research (primary).
 *
 * Kept: one spring-smoothed scroll value drives every card; the next card rises from below leaning toward the owner and
 * out of focus, then flattens and sharpens as it lands; the cards beneath lift a touch (their top edge shows), shrink
 * and dim. Adapted: the deck scrolls inside its own fixed-height region (never the window), native scroll snapping so
 * every stop is one whole record, screenshots → the record itself (tag, title, detail) on a dark card, the highlighted
 * record first, the next record's top edge peeks from below so the owner can see there is more, a dot rail to jump to
 * any record, reduced motion = the same deck stepping without travel. Tailwind → scoped CSS; visit button dropped.
 */
import React from 'react';
import { motion, useTransform, type MotionValue } from 'motion/react';
import { keepTogether } from '../copy';
import { typeVar } from '../composition/canvasType';
import { scopeToStage } from '../composition/scopeToStage';
import { STAGE, type PresentationProps } from './contract';
import { clamp01, deckHeightCss, easeOut, highlightedFirst, useBeatDeck, type EvidenceItem } from './researchDeck.web';

const PEEK = 11; // px each card behind lifts, so its top edge shows above the one in front
const SHRINK = 0.045; // scale step per card behind
const ENTER = 0.72; // share of each step the arriving card spends travelling; the rest it rests

export type StackPose = { y: string; rotateX: number; scale: number; blur: number; dim: number; opacity: number };

/** Where card `i` of `count` sits at deck position `p` (0 = first card in front, count − 1 = last). Pure. */
export function stackPose(i: number, p: number, count: number): StackPose {
  const arrived = (j: number) => (j <= 0 ? 1 : easeOut(clamp01((p - (j - 1)) / ENTER)));
  const a = arrived(i);
  let above = 0;
  for (let j = i + 1; j < count; j += 1) above += arrived(j);
  above = Math.min(3, above);
  // cards two or more places away wait out of sight; only the next one peeks
  const wait = clamp01(i - 1 - p);
  const px = (1 - a) * 16 + wait * 48 - above * PEEK;
  return {
    y: `calc(${((1 - a) * 100).toFixed(2)}% + ${px.toFixed(2)}px)`,
    rotateX: -(1 - a) * 20 + above * 3,
    scale: 0.94 + 0.06 * a - above * SHRINK,
    blur: (1 - a) ** 2 * 8,
    dim: Math.min(0.6, above * 0.2),
    opacity: 1 - wait,
  };
}

export const scrollStackingCardsStyles = scopeToStage(`
.scn-sk { position: relative; width: 100%; min-height: 340px; }
${deckHeightCss('.scn-sk')}
.scn-sk-scroll { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain;
  scroll-snap-type: y mandatory; scrollbar-width: none; border-radius: 22px; outline: none; }
.scn-sk-scroll::-webkit-scrollbar { display: none; width: 0; height: 0; }
.scn-sk-scroll:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 3px; }
.scn-sk-track { position: relative; width: 100%; }
.scn-sk-snap { position: absolute; left: 0; width: 1px; height: 1px; scroll-snap-align: start; pointer-events: none; }
.scn-sk-stage { position: sticky; top: 0; width: 100%; overflow: hidden; }
.scn-sk-list { position: absolute; inset: 0; margin: 0; padding: 0; list-style: none; perspective: 1600px; }
.scn-sk-card { position: absolute; top: 36px; bottom: 56px; left: 0; right: 36px; transform-origin: 50% 0;
  will-change: transform, filter, opacity; }
.scn-sk-face { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 18px;
  padding: 24px 26px; border-radius: 22px; border: 1px solid ${STAGE.hair}; overflow: hidden;
  background: linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,0) 42%), #232326;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.07), 0 26px 50px -30px rgba(0,0,0,.75); }
.scn-sk-card[data-highlighted="true"] .scn-sk-face { border-color: ${STAGE.accent}; }
.scn-sk-tag { margin: 0; color: ${STAGE.text3}; font-size: ${typeVar('label')}; font-weight: 500; letter-spacing: .01em; }
.scn-sk-card[data-highlighted="true"] .scn-sk-tag { color: ${STAGE.accentText}; }
.scn-sk-title { margin: 0; color: ${STAGE.text}; font-size: ${typeVar('itemTitle')}; font-weight: 500; letter-spacing: -0.015em; line-height: 1.2; }
.scn-sk-detail { margin: 10px 0 0; color: ${STAGE.text2}; font-size: ${typeVar('support')}; line-height: 1.45; max-width: 46ch; }
.scn-sk-dim { position: absolute; inset: 0; border-radius: 22px; background: ${STAGE.bg}; pointer-events: none; }
.scn-sk-rail { position: absolute; right: 2px; top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; gap: 2px; z-index: 5; }
.scn-sk-dot { appearance: none; border: 0; margin: 0; padding: 0; width: 28px; height: 28px; border-radius: 999px; background: transparent;
  display: grid; place-items: center; cursor: pointer; }
.scn-sk-dot i { display: block; width: 6px; height: 6px; border-radius: 999px; background: rgba(255,255,255,.3);
  transition: height 200ms cubic-bezier(.23,1,.32,1), background 200ms ease; }
.scn-sk-dot[aria-current="true"] i { height: 18px; background: ${STAGE.text}; }
.scn-sk-dot[data-highlighted="true"] i { background: ${STAGE.accent}; }
.scn-sk-dot:hover i { background: ${STAGE.text2}; }
.scn-sk-dot[data-highlighted="true"]:hover i { background: ${STAGE.accent}; }
.scn-sk-dot:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 0; }
.scn-sk[data-reduce="true"] .scn-sk-dot i { transition: none; }
@container scn (max-height: 720px) {
  .scn-sk-face { padding: 20px 22px; }
  .scn-sk-detail { margin-top: 8px; }
}
`);

function Face({ item }: { item: EvidenceItem }) {
  return (
    <div className="scn-sk-face">
      <p className="scn-sk-tag">{item.tag}</p>
      <div>
        <h3 className="scn-sk-title">{item.title}</h3>
        {item.detail && <p className="scn-sk-detail">{keepTogether(item.detail)}</p>}
      </div>
    </div>
  );
}

function MovingCard({ item, i, count, progress, steps, front }: {
  item: EvidenceItem; i: number; count: number; progress: MotionValue<number>; steps: number; front: boolean;
}) {
  const pose = (v: number) => stackPose(i, v * steps, count);
  const y = useTransform(progress, (v) => pose(v).y);
  const rotateX = useTransform(progress, (v) => pose(v).rotateX);
  const scale = useTransform(progress, (v) => pose(v).scale);
  const filter = useTransform(progress, (v) => `blur(${pose(v).blur.toFixed(2)}px)`);
  const opacity = useTransform(progress, (v) => pose(v).opacity);
  const dim = useTransform(progress, (v) => pose(v).dim);
  return (
    <motion.li className="scn-sk-card" data-key={item.key} data-highlighted={item.highlighted} aria-current={front ? 'true' : undefined}
      style={{ zIndex: i + 1, y, rotateX, scale, filter, opacity }}>
      <Face item={item} />
      <motion.div className="scn-sk-dim" aria-hidden="true" style={{ opacity: dim }} />
    </motion.li>
  );
}

/** Reduced motion: the same deck, each record simply steps into place (no travel, tilt, blur or fade). */
function StillCard({ item, i, count, front, active }: { item: EvidenceItem; i: number; count: number; front: boolean; active: number }) {
  const p = stackPose(i, active, count);
  const behind = Math.min(3, Math.max(0, active - i));
  return (
    <li className="scn-sk-card" data-key={item.key} data-highlighted={item.highlighted} aria-current={front ? 'true' : undefined}
      style={{ zIndex: i + 1, transform: `translateY(${p.y}) scale(${(1 - behind * SHRINK).toFixed(3)})`, visibility: p.opacity < 0.5 ? 'hidden' : 'visible' }}>
      <Face item={item} />
      <div className="scn-sk-dim" aria-hidden="true" style={{ opacity: p.dim }} />
    </li>
  );
}

/** Beats: one per record — Tim stacks the next record on top. */
export const scrollStackingCardsBeats = (v: { items: readonly unknown[] }) => Math.max(1, v.items.length);

export function ScrollStackingCards({ v, reduce, beat }: PresentationProps<'evidence-list'>) {
  const items = highlightedFirst(v.items);
  const count = Math.max(1, items.length);
  // Hands-free: Tim's beat decides the record in front; the deck glides there itself (no scroll, no buttons).
  const deck = useBeatDeck(count, beat, reduce);
  return (
    <div className="scn-sk" data-qa="visual" data-reduce={reduce}>
      <div className="scn-sk-scroll" role="region" aria-label={`${items.length} records`} style={{ overflow: 'hidden' }}>
        <div className="scn-sk-track" style={{ height: '100%' }}>
          <div className="scn-sk-stage" style={{ height: '100%' }}>
            <ol className="scn-sk-list">
              {items.map((it, i) => (reduce
                ? <StillCard key={it.key} item={it} i={i} count={count} front={i === deck.active} active={deck.active} />
                : <MovingCard key={it.key} item={it} i={i} count={count} progress={deck.progress} steps={deck.steps} front={i === deck.active} />))}
            </ol>
            {items.length > 1 && (
              <div className="scn-sk-rail" aria-hidden="true">
                {items.map((it, i) => (
                  <span key={it.key} className="scn-sk-dot" data-highlighted={it.highlighted} aria-current={i === deck.active ? 'true' : undefined}><i /></span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
