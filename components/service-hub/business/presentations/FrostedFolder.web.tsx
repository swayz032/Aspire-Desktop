/**
 * Frosted Folder — adapted from "Frosted Folder Lookbook" by @kedhareswer, 21st.dev #47123.
 * Open evidence (Living Documents), primary presentation for the `evidence-list` primitive when Tim opens a record.
 *
 * Kept from the original (its technique): a folder whose cover swings open on its hinge and lets the sheets inside
 * settle out; the sheets sit a little askew in the closed folder and straighten as they come out.
 * Adapted:
 *   - Hands-free (Guided Intelligence): Tim performs every move by `beat` — beat 0 the closed folder arrives, beat 1 Tim
 *     opens the cover, beat 2 Tim lifts the record he opened to the front. Nothing runs on its own clock; a new record
 *     named by Tim (props) re-targets the lift with a shared-layout move. No pointer tilt, no click-to-open, no Escape
 *     listener, no internal scroll: the opened record is shown large, the others as compact readable rows.
 *   - Photo prints, cover title/subtitle/wordmark, binder clip and demo looks → only the plan's records, drawn as text
 *     documents (tag, title, detail). No photos, no fake document content, no signatures, no cover text.
 *   - Teal tint, milky frosting, noise texture (data URI), paper gradients and the lookbook styling → Aspire re-skin:
 *     clear reflective glass with a fine hairline (light blur only, no fog, no glow), flat Service Hub greys for the
 *     sheets, type roles on a 4/8px rhythm, orange only on the opened record.
 *   - Hand-rolled RAF springs → motion/react on the Aspire scale (cover 420ms, lift 360ms, EASE, no overshoot).
 *   - Reduced motion → the pose for the current beat at once, same layout.
 */
import React from 'react';
import { motion } from 'motion/react';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';
import { keepTogether } from '../copy';
import { EASE, STAGE, type BeatCount, type PresentationProps, type VisualOf } from './contract';

/** How each sheet sits in the closed folder (rotation deg, x px): a little askew; straightened when Tim opens it. */
const ASKEW: readonly { r: number; x: number }[] = [{ r: -0.8, x: -5 }, { r: 0.6, x: 4 }, { r: -0.4, x: -2 }, { r: 0.7, x: 5 }];
const COVER_S = 0.42;
const LIFT_S = 0.36;

/** Beats: 0 closed folder · 1 cover opened · 2 opened record lifted to the front (only when a record was opened). */
export const frostedFolderBeats: BeatCount<'evidence-list'> = (v) => (v.items.some((i) => i.highlighted) ? 3 : 2);

export type FolderPose = { coverOpen: boolean; order: readonly string[]; lifted: string | null };

/** The folder's pose for a beat (undefined = last beat, settled). Pure. */
export function frostedFolderPose(v: VisualOf<'evidence-list'>, beat?: number): FolderPose {
  const last = frostedFolderBeats(v) - 1;
  const b = beat === undefined ? last : Math.max(0, Math.min(last, Math.floor(beat)));
  const opened = v.items.find((i) => i.highlighted);
  const lifted = b >= 2 && opened ? opened.key : null;
  const order = lifted ? [lifted, ...v.items.filter((i) => i.key !== lifted).map((i) => i.key)] : v.items.map((i) => i.key);
  return { coverOpen: b >= 1, order, lifted };
}

export const frostedFolderStyles = scopeToStage(`
.scn-ff { position: relative; box-sizing: border-box; width: 100%; min-width: 0; min-height: 0; max-height: 100%;
  display: flex; flex-direction: column; padding: 4px 8px 12px; }
.scn-ff-folder { position: relative; display: flex; flex-direction: column; min-height: 0; padding-top: 16px; perspective: 1400px; }
/* Clear glass: a whisper of tint, a fine hairline, one thin top highlight. No frosting, no glow. */
.scn-ff-tab { position: absolute; top: 0; left: 24px; width: min(34%, 168px); height: 17px; box-sizing: border-box; border-radius: 8px 8px 0 0;
  pointer-events: none; background: rgba(255,255,255,.035); border: 1px solid ${STAGE.hair}; border-bottom: 0; }
.scn-ff-back { position: absolute; inset: 16px 0 0; box-sizing: border-box; border-radius: 16px; pointer-events: none; background: rgba(255,255,255,.025);
  border: 1px solid ${STAGE.hair}; box-shadow: inset 0 1px 0 rgba(255,255,255,.08), 0 16px 32px -24px rgba(0,0,0,.7); }
.scn-ff-docs { position: relative; list-style: none; margin: 0; padding: 16px; display: flex; flex-direction: column; gap: 8px; min-height: 0; }
.scn-ff-doc { position: relative; flex: none; margin: 0; border: 1px solid ${STAGE.hair}; border-radius: 12px; padding: 16px 20px;
  background: #242426; box-shadow: 0 4px 12px -8px rgba(0,0,0,.6);
  transition: box-shadow 360ms cubic-bezier(.23,1,.32,1), background-color 200ms ease; }
/* The other records: compact rows, every word still readable. */
.scn-ff-doc[data-size="row"] { padding: 8px 16px; background: #212123; }
.scn-ff-doc[data-highlighted="true"] { z-index: 2; border-color: ${STAGE.accent}; }
.scn-ff-doc[data-lifted="true"] { background: #29292c; box-shadow: 0 16px 32px -16px rgba(0,0,0,.85); }
.scn-ff[data-motion="none"] .scn-ff-doc { transition: none; }
.scn-ff-head { display: block; }
.scn-ff-tag { display: block; color: ${STAGE.accentText}; font-size: ${typeVar('label')}; font-weight: 600; letter-spacing: .08em;
  text-transform: uppercase; line-height: 1.3; }
.scn-ff-t { display: block; margin-top: 8px; color: ${STAGE.text}; font-size: ${typeVar('itemTitle')}; font-weight: 500;
  letter-spacing: -0.015em; line-height: 1.25; overflow-wrap: break-word; }
.scn-ff-d { display: block; margin-top: 4px; color: ${STAGE.text2}; font-size: ${typeVar('support')}; line-height: 1.45; overflow-wrap: break-word; }
.scn-ff-doc[data-size="row"] .scn-ff-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 12px; }
.scn-ff-doc[data-size="row"] .scn-ff-t { margin-top: 0; font-size: ${typeVar('body')}; letter-spacing: 0; line-height: 1.35; }
.scn-ff-doc[data-size="row"] .scn-ff-d { margin-top: 0; line-height: 1.4; }
/* The front cover: clear reflective glass (the sheets stay visible through it), one soft reflection band, a fine
   hairline; Tim lifts it back on its top hinge. */
.scn-ff-cover { position: absolute; z-index: 3; inset: 16px 0 0; display: block; box-sizing: border-box; border-radius: 16px;
  transform-origin: 50% 0; pointer-events: none; background: rgba(255,255,255,.03); border: 1px solid rgba(255,255,255,.2);
  -webkit-backdrop-filter: blur(2px); backdrop-filter: blur(2px); box-shadow: inset 0 1px 0 rgba(255,255,255,.16); }
.scn-ff-cover::before { content: ""; position: absolute; inset: 0; border-radius: inherit;
  background: linear-gradient(115deg, transparent 38%, rgba(255,255,255,.06) 50%, transparent 62%); }
@container scn (max-height: 720px) {
  .scn-ff-docs { padding: 12px; }
  .scn-ff-doc { padding: 12px 16px; }
  .scn-ff-doc[data-size="row"] { padding: 8px 16px; }
  .scn-ff-t { margin-top: 4px; }
  .scn-ff-d { line-height: 1.4; }
}
@container scn (max-height: 620px) {
  .scn-ff { padding-bottom: 8px; }
  .scn-ff-folder { padding-top: 12px; }
  .scn-ff-back, .scn-ff-cover { top: 12px; }
  .scn-ff-tab { height: 13px; }
  .scn-ff-docs { padding: 8px; gap: 8px; }
  .scn-ff-doc { padding: 8px 16px; }
  .scn-ff-doc[data-size="row"] { padding: 4px 12px; }
}
`);

export function FrostedFolder({ v, reduce, beat }: PresentationProps<'evidence-list'>) {
  const pose = frostedFolderPose(v, beat);
  const byKey = new Map(v.items.map((i) => [i.key, i] as const));
  const move = (duration: number) => (reduce ? { duration: 0 } : { duration, ease: EASE });
  return (
    <div className="scn-ff" data-qa="visual" data-open={pose.coverOpen} data-motion={reduce ? 'none' : 'full'}>
      {/* Beat 0 (Tim's show command mounts the scene): the closed folder arrives. */}
      <motion.div className="scn-ff-folder" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={move(0.28)}>
        <span className="scn-ff-back" aria-hidden="true" />
        <span className="scn-ff-tab" aria-hidden="true" />
        <ul className="scn-ff-docs">
          {pose.order.map((key) => {
            const item = byKey.get(key);
            if (!item) return null;
            const askew = ASKEW[v.items.indexOf(item) % ASKEW.length];
            return (
              <motion.li key={key} className="scn-ff-doc" data-key={key} data-highlighted={item.highlighted}
                data-size={item.highlighted ? 'large' : 'row'} data-lifted={pose.lifted === key}
                aria-current={item.highlighted ? 'true' : undefined}
                layout={reduce ? false : 'position'}
                initial={false}
                animate={pose.coverOpen ? { rotate: 0, x: 0, y: pose.lifted === key ? -2 : 0 } : { rotate: askew.r, x: askew.x, y: 0 }}
                transition={{ ...move(LIFT_S), layout: move(LIFT_S) }}>
                <span className="scn-ff-head">
                  <span className="scn-ff-tag">{item.tag}</span>
                  <span className="scn-ff-t">{item.title}</span>
                </span>
                {item.detail && <span className="scn-ff-d">{keepTogether(item.detail)}</span>}
              </motion.li>
            );
          })}
        </ul>
        <motion.span className="scn-ff-cover" aria-hidden="true" data-open={pose.coverOpen}
          initial={false}
          animate={pose.coverOpen ? { rotateX: -84, opacity: 0 } : { rotateX: 0, opacity: 1 }}
          transition={{ rotateX: move(COVER_S), opacity: reduce ? { duration: 0 } : { duration: COVER_S, ease: 'easeIn' } }} />
      </motion.div>
    </div>
  );
}
