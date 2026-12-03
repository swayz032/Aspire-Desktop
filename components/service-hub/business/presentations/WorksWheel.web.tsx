/**
 * Works Wheel — adapted from "Works Wheel" by crafterui (@crafterui), 21st.dev #28371. Magic Canvas V1.2 W7,
 * Immersive Research (alternative, 3–4 records).
 *
 * Kept: the records hang on a drum seen side on — the one at the front flat and full size, its neighbours turned away
 * into perspective and bowed back along an arc; one number (`turn`) drives every record. Adapted (frozen for
 * readability): no ring state, no wheel/drag hijack, no settle timer, no per-frame loop — the wheel turns only when the
 * owner picks a record (click a record or a dial notch, or arrow keys on the focused listbox) and starts on the
 * highlighted record; the record at the front is read through a lens card showing its full tag, title and detail; cover
 * images → record titles on the drum; geometry in container units (no measuring); reduced motion = the wheel is set,
 * not turned. Tailwind → scoped CSS.
 */
import React, { useEffect, useId, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react';
import { keepTogether } from '../copy';
import { typeVar } from '../composition/canvasType';
import { scopeToStage } from '../composition/scopeToStage';
import { EASE, STAGE, type PresentationProps } from './contract';
import { deckHeightCss, highlightedIndex, type EvidenceItem } from './researchDeck.web';

const STEP = 38; // degrees between records on the drum
const CULL = 1.6; // records further round than this are edge-on: not drawn
const BOW = 0.9; // how far (in units of --ww-d) the arc carries a record left as it turns away
const rad = (deg: number) => (deg * Math.PI) / 180;

export type WheelPlace = { x: string; y: string; z: string; rotateX: number; opacity: number };

/**
 * A record `d` places from the front (fractional while turning). `--ww-d` is the distance from the centre to the next
 * record; the drum radius follows from it, so the front record sits on the picture plane and its neighbours clear the lens.
 */
export function wheelPlace(d: number): WheelPlace {
  const a = rad(d * STEP);
  const unit = Math.sin(rad(STEP));
  const away = Math.abs(d);
  const base = away > CULL ? 0 : 1 - (Math.min(away, CULL) / CULL) * 0.55;
  return {
    x: `calc(${(-BOW * (1 - Math.cos(a))).toFixed(4)} * var(--ww-d))`,
    y: `calc(-50% + ${(Math.sin(a) / unit).toFixed(4)} * var(--ww-d))`,
    z: `calc(${((Math.cos(a) - 1) / unit).toFixed(4)} * var(--ww-d))`,
    rotateX: -d * STEP,
    // the record turning into the front slides under the lens
    opacity: away < 0.55 ? (away / 0.55) * base : base,
  };
}

export const worksWheelStyles = scopeToStage(`
.scn-ww { position: relative; width: 100%; min-height: 340px; container-type: size;
  --ww-d: clamp(150px, calc(50cqh - 36px), 230px); }
${deckHeightCss('.scn-ww')}
.scn-ww-wheel { position: absolute; inset: 0 44px 0 0; perspective: calc(var(--ww-d) * 3.4); outline: none; border-radius: 22px; }
.scn-ww-wheel:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 3px; }
.scn-ww-drum { position: absolute; top: 50%; left: 0; right: 0; height: 0; transform-style: preserve-3d; }
.scn-ww-slat { position: absolute; top: 0; left: 8%; right: 8%; padding: 12px 18px; border-radius: 14px; cursor: pointer;
  display: flex; align-items: baseline; gap: 10px; backface-visibility: hidden;
  background: rgba(255,255,255,.05); border: 1px solid ${STAGE.hair}; color: ${STAGE.text2}; font-size: ${typeVar('body')}; line-height: 1.35; }
.scn-ww-slat:hover { color: ${STAGE.text}; border-color: rgba(255,255,255,.2); }
.scn-ww-mark { flex: none; width: 7px; height: 7px; border-radius: 999px; background: transparent; transform: translateY(-1px); }
.scn-ww-slat[data-highlighted="true"] .scn-ww-mark { background: ${STAGE.accent}; }
.scn-ww-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.scn-ww-lens { position: absolute; top: 50%; left: 0; right: 44px; transform: translateY(-50%); z-index: 2; pointer-events: none;
  padding: 22px 26px; border-radius: 20px; border: 1px solid rgba(255,255,255,.16);
  background: linear-gradient(180deg, rgba(255,255,255,.055), rgba(255,255,255,0) 45%), #232326;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.08), 0 30px 60px -32px rgba(0,0,0,.85); }
.scn-ww-lens[data-highlighted="true"] { border-color: ${STAGE.accent}; }
.scn-ww-tag { margin: 0; color: ${STAGE.text3}; font-size: ${typeVar('label')}; font-weight: 500; }
.scn-ww-lens[data-highlighted="true"] .scn-ww-tag { color: ${STAGE.accentText}; }
.scn-ww-title { margin: 8px 0 0; color: ${STAGE.text}; font-size: ${typeVar('itemTitle')}; font-weight: 500; letter-spacing: -0.015em; line-height: 1.2; }
.scn-ww-detail { margin: 10px 0 0; color: ${STAGE.text2}; font-size: ${typeVar('support')}; line-height: 1.45; }
.scn-ww-dial { position: absolute; right: 0; top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
.scn-ww-tick { appearance: none; border: 0; margin: 0; padding: 0 4px; width: 32px; height: 26px; background: transparent; cursor: pointer;
  display: flex; align-items: center; justify-content: flex-end; border-radius: 6px; }
.scn-ww-tick i { display: block; height: 2px; width: 10px; border-radius: 999px; background: rgba(255,255,255,.3);
  transition: width 240ms cubic-bezier(.23,1,.32,1), background 200ms ease; }
.scn-ww-tick[aria-current="true"] i { width: 22px; background: ${STAGE.text}; }
.scn-ww-tick[data-highlighted="true"] i { background: ${STAGE.accent}; }
.scn-ww-tick:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 0; }
.scn-ww[data-reduce="true"] .scn-ww-tick i { transition: none; }
@container scn (max-height: 720px) { .scn-ww-lens { padding: 18px 22px; } .scn-ww-detail { margin-top: 8px; } }
`);

function Slat({ item, i, turn, id, selected, onPick }: {
  item: EvidenceItem; i: number; turn: MotionValue<number>; id: string; selected: boolean; onPick: (i: number) => void;
}) {
  const x = useTransform(turn, (t) => wheelPlace(i - t).x);
  const y = useTransform(turn, (t) => wheelPlace(i - t).y);
  const z = useTransform(turn, (t) => wheelPlace(i - t).z);
  const rotateX = useTransform(turn, (t) => wheelPlace(i - t).rotateX);
  const opacity = useTransform(turn, (t) => wheelPlace(i - t).opacity);
  return (
    <motion.div id={id} role="option" aria-selected={selected} className="scn-ww-slat" data-key={item.key} data-highlighted={item.highlighted}
      style={{ x, y, z, rotateX, opacity }}>
      <span className="scn-ww-mark" aria-hidden="true" />
      <span>{item.title}</span>
      <span className="scn-ww-sr">{item.tag}</span>
      {item.detail && <span className="scn-ww-sr">{item.detail}</span>}
    </motion.div>
  );
}

/** Beats: one per record — Tim turns the wheel record by record (plan order); settled = the highlighted record. */
export const worksWheelBeats = (v: { items: readonly unknown[] }) => Math.max(1, v.items.length);

export function WorksWheel({ v, reduce, beat }: PresentationProps<'evidence-list'>) {
  const items = v.items;
  const last = Math.max(0, items.length - 1);
  // Hands-free: Tim's beat turns the wheel; the owner never clicks or scrolls.
  const selected = beat === undefined ? highlightedIndex(items) : Math.min(last, Math.max(0, Math.floor(beat)));
  const prev = useRef(selected);
  const dir = selected === prev.current ? 0 : selected > prev.current ? 1 : -1;
  const turn = useMotionValue(selected);
  const base = useId();
  const optionId = (i: number) => `${base}-ww-${i}`;

  useEffect(() => {
    prev.current = selected;
    if (reduce) { turn.set(selected); return; }
    const controls = animate(turn, selected, { duration: 0.56, ease: EASE });
    return () => controls.stop();
  }, [reduce, selected, turn]);

  const front = items[selected];
  return (
    <div className="scn-ww" data-qa="visual" data-reduce={reduce}>
      <div className="scn-ww-wheel" role="listbox" aria-label={`${items.length} records`}
        aria-activedescendant={front ? optionId(selected) : undefined}>
        <div className="scn-ww-drum">
          {items.map((it, i) => (
            <Slat key={it.key} item={it} i={i} turn={turn} id={optionId(i)} selected={i === selected} onPick={() => undefined} />
          ))}
        </div>
      </div>
      {front && (
        <div className="scn-ww-lens" aria-hidden="true" data-key={front.key} data-highlighted={front.highlighted}>
          <motion.div key={front.key} initial={reduce ? false : { opacity: 0, y: dir * 10 }} animate={{ opacity: 1, y: 0 }}
            transition={reduce ? { duration: 0 } : { duration: 0.32, ease: EASE, delay: 0.12 }}>
            <p className="scn-ww-tag">{front.tag}</p>
            <h3 className="scn-ww-title">{front.title}</h3>
            {front.detail && <p className="scn-ww-detail">{keepTogether(front.detail)}</p>}
          </motion.div>
        </div>
      )}
      {items.length > 1 && (
        <div className="scn-ww-dial" aria-hidden="true">
          {items.map((it, i) => (
            <span key={it.key} className="scn-ww-tick" data-highlighted={it.highlighted} aria-current={i === selected ? 'true' : undefined}>
              <i />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
