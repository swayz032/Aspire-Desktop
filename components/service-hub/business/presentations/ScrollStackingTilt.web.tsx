/**
 * Scroll Stacking (tilt) — adapted from "Scroll Stacking Cards" (Tilt Stack Scroll) by kedhareswer (@kedhareswer),
 * 21st.dev #44650. Magic Canvas V1.2 W7, Immersive Research (alternative to #44928, never shown together).
 *
 * Kept: the photographic tilt-stack pose — a card slides up tilted and turned, lands flat, then tips back and shrinks
 * under a shade as later cards land on it. Adapted: GSAP + ScrollTrigger → motion/react (`useScroll` on the
 * component's own scroll region, never the window); GSAP snap → native CSS scroll snapping; no intro timeline; no
 * photos — the card is the record (tag as a glass pill, title, detail) on a dark glass surface; the serif counter and
 * heading dropped (no invented text); the next record's tilted corner peeks from below; a segment rail jumps to any
 * record; the highlighted record first; reduced motion = the stack steps with no travel, tilt or shade fades.
 */
import React from 'react';
import { motion, useTransform, type MotionValue } from 'motion/react';
import { keepTogether } from '../copy';
import { typeVar } from '../composition/canvasType';
import { scopeToStage } from '../composition/scopeToStage';
import { STAGE, type PresentationProps } from './contract';
import { clamp01, deckHeightCss, easeOut, highlightedFirst, useBeatDeck, type EvidenceItem } from './researchDeck.web';

export type TiltPose = { y: string; scale: number; rotateX: number; rotateZ: number; shade: number; opacity: number };

/** kedhareswer's pose, re-based so the next card peeks: card `i` at deck position `p`. Pure. */
export function tiltPose(i: number, p: number): TiltPose {
  const enter = i === 0 ? 1 : clamp01(p - (i - 1));
  const depth = Math.min(3, Math.max(0, p - i));
  const wait = clamp01(i - 1 - p);
  const e = easeOut(enter);
  return {
    y: `calc(${((1 - e) * 100 - depth * 3.2).toFixed(2)}% + ${((1 - e) * 22 + wait * 60).toFixed(2)}px)`,
    scale: (1 - depth * 0.07) * (0.92 + 0.08 * e),
    rotateX: (1 - e) * 22 - depth * 9,
    rotateZ: (1 - e) * (i % 2 ? 4 : -4),
    shade: Math.min(depth, 2) * 0.32,
    opacity: (depth > 2.6 ? clamp01((3 - depth) / 0.4) : 1) * (1 - wait),
  };
}

export const scrollStackingTiltStyles = scopeToStage(`
.scn-st { position: relative; width: 100%; min-height: 340px; }
${deckHeightCss('.scn-st')}
.scn-st-scroll { position: absolute; inset: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain;
  scroll-snap-type: y mandatory; scrollbar-width: none; border-radius: 26px; outline: none; }
.scn-st-scroll::-webkit-scrollbar { display: none; width: 0; height: 0; }
.scn-st-scroll:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 3px; }
.scn-st-track { position: relative; width: 100%; }
.scn-st-snap { position: absolute; left: 0; width: 1px; height: 1px; scroll-snap-align: start; pointer-events: none; }
.scn-st-stage { position: sticky; top: 0; width: 100%; overflow: hidden; }
.scn-st-list { position: absolute; inset: 0; margin: 0; padding: 0; list-style: none; }
.scn-st-card { position: absolute; top: 30px; bottom: 66px; left: 6px; right: 6px; transform-origin: 50% 0;
  will-change: transform, opacity; backface-visibility: hidden; border-radius: 26px; overflow: hidden;
  border: 1px solid rgba(255,255,255,.14);
  background: radial-gradient(120% 90% at 100% 0%, rgba(255,255,255,.075), rgba(255,255,255,0) 58%),
    linear-gradient(160deg, #28282c 0%, #202023 55%, #1c1c1f 100%);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.12), 0 40px 70px -40px rgba(0,0,0,.8), 0 16px 32px -20px rgba(0,0,0,.6); }
.scn-st-card[data-highlighted="true"] { border-color: ${STAGE.accent}; }
.scn-st-body { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 18px; padding: 26px 30px; }
.scn-st-kick { align-self: flex-start; margin: 0; padding: 7px 13px; border-radius: 999px; font-size: ${typeVar('label')}; font-weight: 500;
  color: ${STAGE.text2}; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.16); }
.scn-st-card[data-highlighted="true"] .scn-st-kick { color: ${STAGE.accentText}; background: rgba(204,85,0,.14); border-color: rgba(204,85,0,.7); }
.scn-st-title { margin: 0; color: ${STAGE.text}; font-size: ${typeVar('itemTitle')}; font-weight: 500; letter-spacing: -0.02em; line-height: 1.18; }
.scn-st-desc { margin: 10px 0 0; color: ${STAGE.text2}; font-size: ${typeVar('support')}; line-height: 1.5; max-width: 46ch; }
.scn-st-shade { position: absolute; inset: 0; background: #0b0b0d; pointer-events: none; }
.scn-st-rail { position: absolute; left: 50%; bottom: 6px; transform: translateX(-50%); display: flex; gap: 4px; z-index: 5; }
.scn-st-seg { appearance: none; border: 0; margin: 0; padding: 0; width: 40px; height: 28px; border-radius: 8px; background: transparent;
  display: grid; place-items: center; cursor: pointer; }
.scn-st-seg i { display: block; width: 28px; height: 3px; border-radius: 999px; background: rgba(255,255,255,.22); transition: background 200ms ease; }
.scn-st-seg[aria-current="true"] i { background: ${STAGE.text}; }
.scn-st-seg[data-highlighted="true"] i { box-shadow: 0 5px 0 -1px ${STAGE.accent}; }
.scn-st-seg:hover i { background: ${STAGE.text2}; }
.scn-st-seg:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 0; }
.scn-st[data-reduce="true"] .scn-st-seg i { transition: none; }
@container scn (max-height: 720px) {
  .scn-st-body { padding: 22px 24px; }
  .scn-st-desc { margin-top: 8px; }
}
`);

function Body({ item }: { item: EvidenceItem }) {
  return (
    <div className="scn-st-body">
      <p className="scn-st-kick">{item.tag}</p>
      <div>
        <h3 className="scn-st-title">{item.title}</h3>
        {item.detail && <p className="scn-st-desc">{keepTogether(item.detail)}</p>}
      </div>
    </div>
  );
}

function MovingCard({ item, i, progress, steps, front }: { item: EvidenceItem; i: number; progress: MotionValue<number>; steps: number; front: boolean }) {
  const pose = (v: number) => tiltPose(i, v * steps);
  const y = useTransform(progress, (v) => pose(v).y);
  const scale = useTransform(progress, (v) => pose(v).scale);
  const rotateX = useTransform(progress, (v) => pose(v).rotateX);
  const rotateZ = useTransform(progress, (v) => pose(v).rotateZ);
  const opacity = useTransform(progress, (v) => pose(v).opacity);
  const shade = useTransform(progress, (v) => pose(v).shade);
  return (
    <motion.li className="scn-st-card" data-key={item.key} data-highlighted={item.highlighted} aria-current={front ? 'true' : undefined}
      style={{ zIndex: i + 1, transformPerspective: 1400, y, scale, rotateX, rotateZ, opacity }}>
      <Body item={item} />
      <motion.div className="scn-st-shade" aria-hidden="true" style={{ opacity: shade }} />
    </motion.li>
  );
}

/** Reduced motion: each record steps into place; cards behind lift and shade without tilt or travel. */
function StillCard({ item, i, active, front }: { item: EvidenceItem; i: number; active: number; front: boolean }) {
  const p = tiltPose(i, active);
  const depth = Math.min(3, Math.max(0, active - i));
  return (
    <li className="scn-st-card" data-key={item.key} data-highlighted={item.highlighted} aria-current={front ? 'true' : undefined}
      style={{ zIndex: i + 1, transform: `translateY(${p.y}) scale(${(1 - depth * 0.07).toFixed(3)})`, visibility: p.opacity < 0.5 ? 'hidden' : 'visible' }}>
      <Body item={item} />
      <div className="scn-st-shade" aria-hidden="true" style={{ opacity: p.shade }} />
    </li>
  );
}

/** Beats: one per record — Tim tilts the next record up onto the stack. */
export const scrollStackingTiltBeats = (v: { items: readonly unknown[] }) => Math.max(1, v.items.length);

export function ScrollStackingTilt({ v, reduce, beat }: PresentationProps<'evidence-list'>) {
  const items = highlightedFirst(v.items);
  const count = Math.max(1, items.length);
  // Hands-free: Tim's beat decides the record in front (no scroll, no buttons).
  const deck = useBeatDeck(count, beat, reduce);
  return (
    <div className="scn-st" data-qa="visual" data-reduce={reduce}>
      <div className="scn-st-scroll" role="region" aria-label={`${items.length} records`} style={{ overflow: 'hidden' }}>
        <div className="scn-st-track" style={{ height: '100%' }}>
          <div className="scn-st-stage" style={{ height: '100%' }}>
            <ol className="scn-st-list">
              {items.map((it, i) => (reduce
                ? <StillCard key={it.key} item={it} i={i} active={deck.active} front={i === deck.active} />
                : <MovingCard key={it.key} item={it} i={i} progress={deck.progress} steps={deck.steps} front={i === deck.active} />))}
            </ol>
            {items.length > 1 && (
              <div className="scn-st-rail" aria-hidden="true">
                {items.map((it, i) => (
                  <span key={it.key} className="scn-st-seg" data-highlighted={it.highlighted} aria-current={i === deck.active ? 'true' : undefined}><i /></span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
