/**
 * Product Timeline — adapted from "Timeline" (Product Timeline) by @hyperiux, 21st.dev #26930 (Hyperiux Vault).
 * Show time, primary presentation for the `timeline-track` primitive.
 *
 * Kept from the original (its signature): the journey line drawing left to right; milestones alternating above and
 * below it on tall stems; each stem growing out of the line as the line reaches it, its dot appearing at the stem's
 * end, and the words rising out of a mask; the job photo leading the composition like the original's image card.
 * Adapted:
 *   - gsap + ScrollTrigger + SplitText → motion/react. The pinned, scroll-scrubbed slide becomes Tim's beats: beat 0
 *     draws the line to the first date, each further beat moves it on and lands the next date, then holds (no timers,
 *     no auto-advance, no scroll hijack, no window listeners); per-line SplitText masks become one
 *     mask per text block (date, label, sub).
 *   - Demo copy and image → only the plan's points (date, label, sub) and the job photo the plan references
 *     (object-fit cover, radius 16, never stretched; missing photo → the track alone).
 *   - Orange on every element → orange only on the accent point (stem + dot fill #cc5500, sub text #e87836).
 *   - Tailwind vw sizes → `.scn-ptl-` CSS on the type roles, stepping down with the stage height.
 *   - Reduced motion → the final state at once, same layout.
 */
import React from 'react';
import { motion } from 'motion/react';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';
import { EASE, STAGE, type BeatCount, type PresentationProps, type VisualOf } from './contract';
import { clampBeat, shownAt, timelineBeats, useBeatOrigin } from './timelineBeats';

/** Seconds the journey line takes to cross the track; every milestone is timed to the moment the line reaches it. */
const LINE_S = 1.05;
const STEM_S = 0.3;
/** A later beat: the line moves on to the next date (shared-layout move, <= 450 ms). */
const MOVE_S = 0.45;

export const productTimelineStyles = scopeToStage(`
.scn-ptl { width: 100%; min-width: 0; }
.scn-ptl-photo { display: block; width: 100%; height: min(30cqh, 270px); object-fit: cover; object-position: center; border-radius: 16px;
  box-shadow: 0 0 0 1px rgba(255,255,255,.08); margin: 0 0 24px; }
.scn-ptl-track { position: relative; margin-left: 8px; }
.scn-ptl-axis { position: absolute; left: 0; right: 0; top: 50%; height: 1px; margin-top: -0.5px; pointer-events: none; }
.scn-ptl-axis::before { content: ""; position: absolute; left: -3.5px; top: -3px; width: 7px; height: 7px; border-radius: 50%; background: ${STAGE.muted}; }
.scn-ptl-line { position: absolute; inset: 0; display: block; background: ${STAGE.hairStrong}; transform-origin: 0 50%; }
.scn-ptl-end { position: absolute; right: -3.5px; top: -3px; display: block; width: 7px; height: 7px; border-radius: 50%; background: ${STAGE.muted}; }
.scn-ptl-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); grid-template-rows: 1fr 1fr; }
.scn-ptl-pt { position: relative; min-width: 0; min-height: 128px; display: flex; flex-direction: column; gap: 8px; padding: 0 16px;
  font-size: ${typeVar('itemTitle')}; }
.scn-ptl-pt[data-side="top"] { grid-row: 1; justify-content: flex-start; padding-bottom: 24px; }
.scn-ptl-pt[data-side="bottom"] { grid-row: 2; justify-content: flex-end; padding-top: 24px; }
.scn-ptl-stem { position: absolute; left: 0; width: 1px; display: block; background: ${STAGE.hairStrong}; }
.scn-ptl-pt[data-side="top"] .scn-ptl-stem { top: .55em; bottom: 0; transform-origin: 50% 100%; }
.scn-ptl-pt[data-side="bottom"] .scn-ptl-stem { top: 0; bottom: 10px; transform-origin: 50% 0; }
.scn-ptl-dot { position: absolute; left: -5px; width: 11px; height: 11px; display: block; border-radius: 50%; background: ${STAGE.muted}; }
.scn-ptl-pt[data-side="top"] .scn-ptl-dot { top: calc(.55em - 5.5px); }
.scn-ptl-pt[data-side="bottom"] .scn-ptl-dot { bottom: 4.5px; }
.scn-ptl-pt[data-accent="true"] .scn-ptl-stem,
.scn-ptl-pt[data-accent="true"] .scn-ptl-dot { background: ${STAGE.accent}; }
.scn-ptl-mask { display: block; overflow: hidden; padding-bottom: .1em; margin-bottom: -.1em; }
.scn-ptl-d { display: block; font-size: ${typeVar('itemTitle')}; font-weight: 500; letter-spacing: -0.02em; line-height: 1.1; color: ${STAGE.text}; font-variant-numeric: tabular-nums; }
.scn-ptl-l { display: block; font-size: ${typeVar('body')}; font-weight: 500; line-height: 1.35; color: ${STAGE.text}; overflow-wrap: break-word; }
.scn-ptl-s { display: block; font-size: ${typeVar('label')}; line-height: 1.4; color: ${STAGE.text3}; overflow-wrap: break-word; }
.scn-ptl-pt[data-accent="true"] .scn-ptl-s { color: ${STAGE.accentText}; }
@container scn (max-height: 880px) {
  .scn-ptl-photo { margin-bottom: 20px; }
  .scn-ptl-pt { min-height: 112px; }
}
@container scn (max-height: 720px) {
  .scn-ptl-photo { height: min(26cqh, 220px); margin-bottom: 16px; }
  .scn-ptl-pt { min-height: 96px; gap: 4px; }
  .scn-ptl-pt[data-side="top"] { padding-bottom: 20px; }
  .scn-ptl-pt[data-side="bottom"] { padding-top: 20px; }
}
@container scn (max-height: 620px) {
  .scn-ptl-photo { height: 24cqh; margin-bottom: 12px; }
  .scn-ptl-pt { min-height: 88px; }
}
@container scn (max-height: 560px) {
  .scn-ptl-photo { height: 21cqh; }
  .scn-ptl-pt { min-height: 80px; }
}
`);

/** Reduced motion: `initial={false}` renders the animate target at once (the pose, same layout). */
const from = <T extends object>(reduce: boolean, initial: T): T | false => (reduce ? false : initial);

/** Tim's beats for this visual: one per point (beat 0 = entrance, the line reaches the first date). */
export const productTimelineBeats: BeatCount<'timeline-track'> = timelineBeats;

export type ProductTimelinePose = { beat: number; shown: boolean[]; lineTo: number; ended: boolean };

/**
 * The pose for a beat (pure). Stems sit at the start of their column (point i at i/n). The line leads half a column past
 * the newest date — it visibly continues toward the next one — and runs to its end dot on the last beat.
 */
export function productTimelinePose(v: VisualOf<'timeline-track'>, beat?: number): ProductTimelinePose {
  const n = v.points.length;
  const b = clampBeat(v, beat);
  const ended = b === n - 1;
  return { beat: b, shown: shownAt(v, b), lineTo: ended ? 1 : (b + 0.5) / n, ended };
}

export function ProductTimeline({ v, reduce, photos, beat, onSelect }: PresentationProps<'timeline-track'> & {
  onSelect?: (key: string) => void;
}) {
  const n = v.points.length;
  const pose = productTimelinePose(v, beat);
  const origin = useBeatOrigin(pose.beat);
  const photo = v.photoAssetId ? photos[v.photoAssetId] : undefined;
  // Entrance: the line travels at a constant pace and each point lands when the line reaches it. A later beat (Tim's
  // gesture): the line moves on (shared-layout move) and only the newly named date lands.
  const lineS = reduce ? 0 : origin.mount ? LINE_S * pose.lineTo : MOVE_S;
  const landAt = (i: number) => (origin.mount ? LINE_S * (i / n) : i > origin.from ? 0.12 : 0);
  const ease = (delay: number, duration: number) => (reduce ? { duration: 0 } : { delay, duration, ease: EASE });
  return (
    <div className="scn-ptl" data-picker={onSelect ? true : undefined} data-qa="visual" data-beat={pose.beat}>
      {photo && <img className="scn-ptl-photo" src={photo} alt="" draggable={false} />}
      <div className="scn-ptl-track" style={{ ['--n' as string]: n }}>
        <div className="scn-ptl-axis" aria-hidden="true">
          <motion.i className="scn-ptl-line" initial={from(reduce, { scaleX: 0 })} animate={{ scaleX: pose.lineTo }}
            transition={reduce ? { duration: 0 } : { duration: lineS, ease: origin.mount ? 'linear' : EASE }} />
          <motion.i className="scn-ptl-end" initial={from(reduce, { scale: 0 })} animate={{ scale: pose.ended ? 1 : 0 }}
            transition={ease(pose.ended ? lineS - 0.05 : 0, 0.2)} />
        </div>
        <ol className="scn-ptl-list">
          {onSelect ? v.points.map(p => <li className="scn-ptl-pick" key={p.key}>
            <button type="button" aria-label={p.date} aria-pressed={p.accent} aria-description={p.sub || undefined} title={p.sub || undefined}
              onClick={() => onSelect(p.key)}>{p.label}{p.sub && <small>{p.sub}</small>}</button>
          </li>) : v.points.map((p, i) => {
            const shown = pose.shown[i];
            const at = landAt(i);
            const blocks: readonly (readonly ['d' | 'l' | 's', string])[] = [['d', p.date], ['l', p.label], ['s', p.sub]];
            return (
              <li key={p.key} className="scn-ptl-pt" data-side={i % 2 === 0 ? 'top' : 'bottom'} data-accent={p.accent} data-shown={shown}
                aria-hidden={shown ? undefined : true} style={{ gridColumn: `${i + 1} / span ${Math.min(2, n - i)}` }}>
                <motion.i className="scn-ptl-stem" aria-hidden="true" initial={from(reduce, { scaleY: 0 })} animate={{ scaleY: shown ? 1 : 0 }} transition={ease(shown ? at : 0, STEM_S)} />
                <motion.i className="scn-ptl-dot" aria-hidden="true" initial={from(reduce, { scale: 0 })} animate={{ scale: shown ? 1 : 0 }} transition={ease(shown ? at + STEM_S * 0.7 : 0, 0.2)} />
                {blocks.map(([k, text], j) => (
                  <span key={k} className="scn-ptl-mask">
                    <motion.span className={`scn-ptl-${k}`} initial={from(reduce, { y: '110%' })} animate={{ y: shown ? 0 : '110%' }}
                      transition={ease(shown ? at + 0.16 + j * 0.04 : 0, shown ? 0.4 : 0.2)}>{text}</motion.span>
                  </span>
                ))}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
