/**
 * Drag Cards — adapted from "Drag cards" by @minhxthanh, 21st.dev #4311.
 * Open evidence (Living Documents), alternative presentation for 2–4 records.
 *
 * Kept from the original (its signature): a loose pile of cards, each a little askew, that the owner picks up and moves
 * around the table; the card in hand comes to the front.
 * Adapted:
 *   - Window mousemove/touchmove listeners and document.body user-select edits → pointer capture on the card itself
 *     (nothing outside the card is listened to or changed); a moved card stays inside the pile's area.
 *   - Photo cards, demo destinations and the centred headline → only the plan's records as text cards (tag, title,
 *     detail). No photos, no invented captions.
 *   - Fixed scatter coordinates for a full-screen page → a deck fanned down the half stage: every tucked card shows its
 *     whole tag and title above the next one, and the record Tim opened lies on top, fully readable.
 *   - Keyboard alternative: each card is focusable; Enter or Space brings it to the front; arrow keys (and Home/End)
 *     move focus between cards.
 *   - Tailwind white photo cards and drop shadows → Aspire re-skin: flat Service Hub grey cards with a fine hairline,
 *     type roles on a 4/8px rhythm, modest shadows, orange only on the opened record.
 *   - Entry: the cards are dealt onto the deck in 360ms each (EASE, no overshoot), the opened record last; grabbing a
 *     card works at once. Reduced motion → the dealt deck at once.
 */
import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useMotionValue } from 'motion/react';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';
import { keepTogether } from '../copy';
import { EASE, STAGE, type PresentationProps, type VisualOf } from './contract';

type Item = VisualOf<'evidence-list'>['items'][number];

/** Tilt (deg) and left offset (% of the deck) of the tucked cards, back → front; the top card lies straight, centred. */
const ASKEW: readonly number[] = [-1.2, 0.9, -0.6];
const SHIFT: readonly number[] = [1, 6.5, 2.5];
const FRONT_SHIFT = 4;
/** Air (px) under each tucked card's title before the next card starts. */
const PEEK_GAP = 8;

export const dragCardsStyles = scopeToStage(`
.scn-dc { position: relative; box-sizing: border-box; width: 100%; height: 100%; min-width: 0; min-height: 0; max-height: 100%;
  padding: 8px 8px 16px; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.22) transparent; }
.scn-dc-deck { position: relative; list-style: none; margin: 0; padding: 0; min-height: 100%; display: grid;
  grid-template-columns: minmax(0, 1fr); align-content: center; }
.scn-dc-slot { position: relative; grid-area: 1 / 1; align-self: start; width: 92%; margin-left: var(--dx, 4%);
  margin-top: calc(var(--slot, 0) * 4.5rem); }
.scn-dc-card { position: relative; box-sizing: border-box; border: 1px solid ${STAGE.hair}; border-radius: 12px; padding: 16px 20px;
  background: #242426; color: ${STAGE.text}; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; outline: none;
  box-shadow: 0 8px 20px -12px rgba(0,0,0,.8); transition: box-shadow 160ms ease; }
.scn-dc-card[data-highlighted="true"] { border-color: ${STAGE.accent}; }
.scn-dc-card[data-dragging="true"] { cursor: grabbing; box-shadow: 0 16px 32px -16px rgba(0,0,0,.9); }
.scn-dc-card:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 3px; }
.scn-dc-head { display: block; }
.scn-dc-tag { display: block; color: ${STAGE.accentText}; font-size: ${typeVar('label')}; font-weight: 600; letter-spacing: .08em;
  text-transform: uppercase; line-height: 1.3; }
.scn-dc-t { display: block; margin-top: 8px; font-size: ${typeVar('itemTitle')}; font-weight: 500; letter-spacing: -0.015em; line-height: 1.25;
  overflow-wrap: break-word; }
.scn-dc-d { display: block; margin-top: 8px; color: ${STAGE.text2}; font-size: ${typeVar('support')}; line-height: 1.45; overflow-wrap: break-word; }
@container scn (max-height: 720px) {
  .scn-dc-card { padding: 12px 16px; }
  .scn-dc-t { margin-top: 4px; }
  .scn-dc-d { margin-top: 4px; line-height: 1.4; }
}
@container scn (max-height: 620px) {
  .scn-dc { padding: 8px 6px 10px; }
  .scn-dc-card { padding: 8px 16px; }
}
`);

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

type Grab = { id: number; px: number; py: number; x0: number; y0: number; minX: number; maxX: number; minY: number; maxY: number };

type DragCardProps = {
  item: Item;
  askew: number;
  deck: React.RefObject<HTMLUListElement | null>;
  onFront: (key: string) => void;
  onKey: (e: React.KeyboardEvent<HTMLDivElement>, key: string) => void;
  setHead: (key: string, el: HTMLElement | null) => void;
  setCard: (key: string, el: HTMLDivElement | null) => void;
};

/** Tim's drag: the card he pulls rises a little and settles straight, as if lifted off the pile (no owner input). */
function DragCard({ item, askew, lifted, reduce, setHead, setCard }: {
  item: Item; askew: number; lifted: boolean; reduce: boolean;
  setHead: (key: string, el: HTMLElement | null) => void; setCard: (key: string, el: HTMLDivElement | null) => void;
}) {
  const label = [item.tag, item.title, item.detail].filter((s): s is string => !!s).join('. ');
  return (
    <motion.div ref={(el: HTMLDivElement | null) => setCard(item.key, el)} className="scn-dc-card" role="article"
      aria-label={label} aria-current={item.highlighted ? 'true' : undefined}
      data-key={item.key} data-highlighted={item.highlighted} data-dragging={lifted}
      initial={false} animate={{ rotate: lifted ? 0 : askew, y: lifted ? -4 : 0 }}
      transition={reduce ? { duration: 0 } : { duration: 0.42, ease: EASE }}>
      <span className="scn-dc-head" ref={(el: HTMLSpanElement | null) => setHead(item.key, el)}>
        <span className="scn-dc-tag">{item.tag}</span>
        <span className="scn-dc-t">{item.title}</span>
      </span>
      {item.detail && <span className="scn-dc-d">{keepTogether(item.detail)}</span>}
    </motion.div>
  );
}

/** Beats: Tim deals the deck (beat 0), then pulls each record to the top in plan order; settled = the opened record on top. */
export const dragCardsBeats = (v: { items: readonly unknown[] }) => Math.max(1, v.items.length);

export function DragCards({ v, reduce, beat }: PresentationProps<'evidence-list'>) {
  // Deck slots back → front: the other records in the plan's order, the record Tim opened on top.
  const slots = useMemo(() => [...v.items.filter((i) => !i.highlighted), ...v.items.filter((i) => i.highlighted)], [v.items]);
  const keys = slots.map((i) => i.key);
  // Hands-free: the card on top is the one Tim is pulling (his beat); no owner dragging.
  const pulled = beat === undefined ? keys[keys.length - 1] : v.items[Math.min(v.items.length - 1, Math.max(0, Math.floor(beat)))]?.key;
  const z = pulled ? [...keys.filter((k) => k !== pulled), pulled] : keys;

  const deckRef = useRef<HTMLUListElement>(null);
  const heads = useRef(new Map<string, HTMLElement>());
  const cards = useRef(new Map<string, HTMLDivElement>());
  const [tops, setTops] = useState<readonly number[] | null>(null);

  const setHead = useCallback((key: string, el: HTMLElement | null) => { if (el) heads.current.set(key, el); else heads.current.delete(key); }, []);
  const setCard = useCallback((key: string, el: HTMLDivElement | null) => { if (el) cards.current.set(key, el); else cards.current.delete(key); }, []);

  // Fan the deck so every tucked card shows its whole tag and title (re-measured when the width or fonts change).
  useLayoutEffect(() => {
    const deck = deckRef.current;
    if (!deck) return undefined;
    const measure = () => {
      let at = 0;
      const next = slots.map((item) => {
        const top = at;
        const head = heads.current.get(item.key);
        at += (head ? head.offsetTop + head.offsetHeight : 0) + PEEK_GAP;
        return Math.round(top);
      });
      setTops((prev) => (prev && prev.length === next.length && prev.every((t, i) => t === next[i]) ? prev : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(deck);
    heads.current.forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, [slots]);

  const front = slots.length - 1;
  return (
    <div className="scn-dc" data-qa="visual">
      <ul className="scn-dc-deck" ref={deckRef}>
        {slots.map((item, slot) => (
          <li key={item.key} className="scn-dc-slot"
            style={{ ['--slot' as string]: slot, ['--dx' as string]: `${slot === front ? FRONT_SHIFT : SHIFT[slot % SHIFT.length]}%`,
              marginTop: tops ? tops[slot] : undefined, zIndex: z.indexOf(item.key) + 1 }}>
            <motion.div initial={reduce ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
              transition={reduce ? { duration: 0 } : { duration: 0.36, ease: EASE, delay: 0.08 + slot * 0.06 }}>
              <DragCard item={item} askew={slot === front ? 0 : ASKEW[slot % ASKEW.length]} lifted={item.key === pulled}
                reduce={reduce} setHead={setHead} setCard={setCard} />
            </motion.div>
          </li>
        ))}
      </ul>
    </div>
  );
}
