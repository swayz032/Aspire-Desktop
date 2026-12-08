/**
 * Money direction C — JOB SITE (project-driven financial intelligence). The real job photo is the stage throughout;
 * it is darker while numbers lead and brighter when the site itself is the point. The money stands ON the site like a
 * building: a dashed outline is what the job pays; it fills from the foundation up — paid, agreed, still to spend —
 * and the roof is the owner's profit.
 *   job      Circular Reveal (21st.dev #35718) opens the photo; Fall Title (AnimatedFall) lands the job's name; Radial
 *            Progress (#47563) shows the crew's reported progress. A job with a labelled second image (future work /
 *            finished look) shows it with Image Comparison (#7763) instead of the outline.
 *   split    the building rises floor by floor inside the outline.
 *   profit   the lower floors darken; the roof is measured against the owner's minimum.
 *   problem  Service Calendar (Event Manager) brings in the week: the day the crew can't work is in focus; five people
 *            appear; the roof loses the wages.
 *   options  the calendar's focus ring moves to the day each option would arrive; the roof follows each option.
 *   decide   Frosted Folder (#47123) opens the records behind the recommendation; the decision dock beside it.
 */
import React from 'react';
import { motion } from 'motion/react';
import { PROGRESS } from '../copy';
import { RadialProgress } from '@/components/ui/RadialProgress.web';
import { FallTitle } from '@/components/ui/titles/FallTitle.web';
import { ServiceCalendar } from '../presentations/ServiceCalendar.web';
import { FrostedFolder } from '../presentations/FrostedFolder.web';
import { ImageComparison } from '../presentations/ImageComparison.web';
import { Amount, CrewGlyphs, DecisionDock, PhotoPlate, Say, fade, move, optionBeatIndex, reached, scopeMoney, type DirectionProps } from './parts.web';

/** The building on the stage (percent). */
const B = { left: 68, width: 16, base: 88, height: 70 };

export function SiteDirection({ story, visuals, beat, beatIndex, photos, reduce, onPick, onInspect, onAction, notice }: DirectionProps) {
  const ch = beat.chapter;
  const photo = story.photoAssetId ? photos[story.photoAssetId] : undefined;
  const option = beat.optionId ? story.options.find((o) => o.id === beat.optionId) ?? null : null;
  const optIndex = option ? story.options.indexOf(option) : -1;
  const afterProblem = reached(story, beatIndex, 'problem') && !!story.problem;
  const rec = story.recommendation ? story.options.find((o) => o.id === story.recommendation!.optionId) ?? null : null;
  const roofCents = option ? option.profitCents : ch === 'decide' && rec ? rec.profitCents : afterProblem ? story.problem!.profitAfterCents : Math.max(0, story.profitCents);
  const total = Math.max(story.contractCents, story.costCents);
  const unitSplit = B.height / total;
  const zoomMax = Math.max(story.profitCents, story.floorCents ?? 0, ...story.options.map((o) => o.profitCents), 1) * 1.15;
  const zoom = ch === 'profit' || ch === 'problem' || ch === 'option' || ch === 'decide';
  const roofUnit = zoom ? (B.height * 0.62) / zoomMax : unitSplit;
  const costs = story.pieces.filter((p) => p.kind !== 'profit');
  const history = ch === 'job' && visuals.history;
  const dark = ({ job: 0.12, split: 0.5, profit: 0.62, problem: 0.4, option: 0.58, decide: 0.66 } as Record<string, number>)[ch] ?? 0.6;

  // Floors from the foundation up (paid, agreed, still to spend); in focus beats they compress below the roof.
  let y = B.base;
  const floors = costs.map((p) => {
    const h = zoom ? (B.height * 0.3) * (p.cents / story.costCents) : p.cents * unitSplit;
    y -= h;
    return { p, top: y, h };
  });
  const roofH = roofCents * roofUnit;
  const roofTop = y - roofH;
  const lostH = afterProblem && ch === 'problem' ? story.problem!.costCents * roofUnit : 0;
  const floorLineY = story.floorCents !== null ? y - story.floorCents * roofUnit : null;

  const say: React.CSSProperties = ch === 'job' ? { left: '5%', top: '66%', width: '46%' } : ch === 'option' ? { left: '5%', top: '11%', width: '56%' } : { left: '5%', top: '11%', width: '44%' };
  // The decision takes the stage: the building steps back, the records and the dock lead.
  const building = ch !== 'decide';
  const calendar = ch === 'problem' ? visuals.timeline : ch === 'option' ? visuals.arrivals : null;
  const calendarBeat = ch === 'option' && option ? 1 + optIndex : undefined;

  return (
    <div className="ms">
      <PhotoPlate url={photo} reduce={reduce} opacity={1} clip={reduce ? 'circle(150% at 70% 45%)' : 'circle(150% at 70% 45%)'} scale={ch === 'profit' ? 1.06 : 1} blur={ch === 'decide' ? 6 : 0} />
      {photo && !reduce && ch === 'job' && (
        // Circular Reveal (#35718): the site opens out of a growing circle the first time it appears.
        <motion.div className="ms-reveal" aria-hidden="true" initial={{ clipPath: 'circle(0% at 70% 45%)' }} animate={{ clipPath: 'circle(150% at 70% 45%)' }}
          transition={{ duration: 1.1, ease: [0.65, 0, 0.35, 1] }} style={{ backgroundImage: `url("${photo}")` }} />
      )}
      <motion.div className="ms-shade" aria-hidden="true" initial={false} animate={{ opacity: dark }} transition={{ duration: reduce ? 0 : 1, ease: [0.65, 0, 0.35, 1] }} />
      <div className="ms-scrim" aria-hidden="true" />

      {ch === 'job' ? (
        <div className="ms-title">
          <FallTitle lines={[story.name]} reduce={reduce} className="ms-name" />
          <p className="ms-contract mny-num"><Amount cents={story.contractCents} from={0} reduce={reduce} delay={0.9} /></p>
          <div className="ms-progress">
            <RadialProgress value={story.progressPercent} size={96} strokeWidth={7} showTicks={false} name={story.name}
              caption={story.completed ? PROGRESS.final : story.progressPercent === null ? PROGRESS.noneYet : PROGRESS.fromLatest} />
          </div>
        </div>
      ) : <p className="ms-corner">{story.name}</p>}

      {!building ? null : history && visuals.history ? (
        <motion.div className="mny-region ms-history" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade(reduce, 0.6)}>
          <ImageComparison v={visuals.history} reduce={reduce} photos={photos} />
        </motion.div>
      ) : (
        <>
          {/* What the job pays: the outline the building stands in. */}
          <motion.div className="ms-outline" aria-hidden="true" initial={false}
            animate={{ left: `${B.left}%`, width: `${B.width}%`, top: `${B.base - story.contractCents * unitSplit}%`, height: `${story.contractCents * unitSplit}%`, opacity: zoom ? 0 : 1 }} transition={move(reduce)}>
            <motion.span className="ms-outline-t mny-num" initial={false} animate={{ opacity: ch === 'job' ? 1 : 0 }} transition={fade(reduce)}><Amount cents={story.contractCents} reduce={reduce} /></motion.span>
          </motion.div>
          {floors.map(({ p, top, h }, i) => (
            <React.Fragment key={p.kind}>
              <motion.button type="button" className="mny-fill mny-hit ms-floor" data-basis={p.basis} aria-label={p.sentence} tabIndex={ch === 'split' ? 0 : -1}
                initial={false} animate={{ left: `${B.left}%`, width: `${B.width}%`, top: `${ch === 'job' ? B.base : top}%`, height: `${ch === 'job' ? 0 : h}%`, opacity: ch === 'job' ? 0 : zoom ? 0.55 : 1 }}
                transition={move(reduce, ch === 'split' ? 0.15 * i : 0)} onClick={() => onInspect({ kind: 'piece', piece: p })} />
              <motion.span className="ms-flab" aria-hidden="true" initial={false} animate={{ top: `${top + h / 2}%`, opacity: ch === 'split' ? 1 : 0 }} transition={fade(reduce, ch === 'split' ? 0.3 + 0.15 * i : 0)}>
                <span className="mny-label">{p.label}</span><span className="ms-famt mny-num"><Amount cents={p.cents} from={0} reduce={reduce} delay={0.4 + 0.15 * i} /></span>
              </motion.span>
            </React.Fragment>
          ))}
          {/* The roof: your profit. */}
          {story.profitCents > 0 && (
            <>
              <motion.button type="button" className="mny-fill mny-hit ms-roof" data-basis={option && option.belowFloor ? 'quiet' : 'projection'} data-whatif={!!option && option.kind === 'switch'}
                aria-label={option ? option.line : story.pieces.find((p) => p.kind === 'profit')?.sentence} tabIndex={ch === 'job' ? -1 : 0}
                initial={false} animate={{ left: `${B.left}%`, width: `${B.width}%`, top: `${ch === 'job' ? B.base : roofTop}%`, height: `${ch === 'job' ? 0 : roofH}%`, opacity: ch === 'job' ? 0 : 1 }}
                transition={move(reduce, ch === 'split' ? 0.5 : ch === 'problem' ? 1.2 : 0)}
                onClick={() => (option ? onInspect({ kind: 'option', option }) : onInspect({ kind: 'piece', piece: story.pieces.find((p) => p.kind === 'profit')! }))} />
              {ch === 'problem' && lostH > 0 && !reduce && (
                <motion.span className="mny-fill" data-basis="risk" aria-hidden="true" initial={{ top: `${y - story.profitCents * roofUnit}%`, height: `${lostH}%`, left: `${B.left}%`, width: `${B.width}%`, opacity: 0 }}
                  animate={{ opacity: [0, 1, 0], top: [`${y - story.profitCents * roofUnit}%`, `${y - story.profitCents * roofUnit}%`, `${y - story.profitCents * roofUnit - 10}%`] }}
                  transition={{ duration: 2.2, times: [0, 0.4, 1], delay: 0.9, ease: 'easeInOut' }} />
              )}
              <motion.span className="ms-roof-n mny-num" data-tone={option?.belowFloor ? 'risk' : 'accent'} initial={false}
                animate={{ top: `${roofTop - 1.5}%`, opacity: ch === 'job' ? 0 : 1, fontSize: zoom ? 'clamp(40px, min(5cqw, 9.5cqh), 88px)' : 'clamp(22px, min(2cqw, 4cqh), 34px)' }}
                transition={move(reduce, ch === 'split' ? 0.5 : 0)} aria-hidden="true">
                <Amount cents={roofCents} from={0} reduce={reduce} delay={ch === 'problem' ? 1.4 : 0.4} />
              </motion.span>
              {story.floorCents !== null && floorLineY !== null && (
                <motion.span className="ms-min" initial={false} animate={{ top: `${floorLineY}%`, opacity: zoom ? 1 : 0 }} transition={move(reduce, ch === 'profit' ? 0.4 : 0)}>
                  <span className="ms-min-t">You wanted at least <Amount cents={story.floorCents} reduce={reduce} />.</span>
                </motion.span>
              )}
            </>
          )}
        </>
      )}

      {/* The week: Service Calendar — the crew's day, and when each option would arrive. */}
      {calendar && (
        <motion.div key={ch} className="mny-region ms-cal" initial={reduce ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={fade(reduce, 0.3)}>
          <ServiceCalendar v={calendar} reduce={reduce} photos={photos} beat={calendarBeat ?? (ch === 'problem' ? 1 : undefined)} />
        </motion.div>
      )}
      {ch === 'problem' && story.problem && (
        <motion.button type="button" className="ms-crew mny-hit" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade(reduce, 0.8)}
          onClick={() => onInspect({ kind: 'problem' })} aria-label={story.problem.costLine.text}>
          <CrewGlyphs workers={story.problem.workers} tone="risk" label={story.problem.costLine.text} />
        </motion.button>
      )}
      {ch === 'option' && (
        <div className="ms-opts" role="tablist" aria-label="Your options">
          {story.options.map((o) => (
            <button key={o.id} type="button" role="tab" aria-selected={o.id === option?.id} className="mf-tab" data-below={o.belowFloor}
              onClick={() => (o.id === option?.id ? onInspect({ kind: 'option', option: o }) : onPick(optionBeatIndex(story, o.id)))}>{o.kind === 'wait' ? 'Wait' : o.supplier}</button>
          ))}
        </div>
      )}

      {/* The records behind the decision: Frosted Folder opens with the recommended quote on top. */}
      {ch === 'decide' && visuals.records && (
        <motion.div className="mny-region ms-folder" initial={reduce ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={fade(reduce, 0.2)}>
          <FrostedFolder v={visuals.records} reduce={reduce} photos={photos} />
        </motion.div>
      )}

      <Say beat={beat} reduce={reduce} place={say} hideSupport={ch === 'decide'} />
      {ch === 'decide' && <DecisionDock story={story} reduce={reduce} onAction={onAction} notice={notice} className="ms-dock" />}
    </div>
  );
}

export const siteStyles = scopeMoney(`
.ms { position: absolute; inset: 0; }
.ms-reveal { position: absolute; inset: 0; background-size: cover; background-position: center; }
.ms-shade { position: absolute; inset: 0; background: #0e0e10; pointer-events: none; }
.ms-scrim { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, rgba(14,14,16,.88) 0%, rgba(14,14,16,.55) 38%, rgba(14,14,16,0) 62%), linear-gradient(0deg, rgba(14,14,16,.6) 0%, rgba(14,14,16,0) 30%); }
.ms-title { position: absolute; left: 5%; top: 8%; z-index: 3; display: flex; flex-direction: column; gap: 6px; }
.ms-name { font-size: clamp(34px, min(4.4cqw, 8.6cqh), 76px); font-weight: 600; letter-spacing: -0.035em; line-height: 1.02; }
.ms-contract { margin: 4px 0 0; font-size: clamp(48px, min(6.6cqw, 12.5cqh), 116px); }
.ms-progress { margin-top: 10px; color: #f5f5f7; }
.ms-corner { position: absolute; left: 5%; top: 5%; margin: 0; z-index: 3; font-size: clamp(16px, 1.3cqw, 21px); font-weight: 600; color: #e5e5ea; }
.ms-history { left: 50%; top: 12%; width: 46%; height: 74%; }
.ms-outline { position: absolute; box-sizing: border-box; border: 2px dashed rgba(245,245,247,.85); border-radius: 12px; background: rgba(14,14,16,.38); }
.ms-outline-t { position: absolute; left: 0; top: -8px; transform: translateY(-100%); font-size: clamp(22px, min(2cqw, 4cqh), 34px); color: #f5f5f7; }
.ms-floor, .ms-roof { padding: 0; border: 0; }
.ms-flab { position: absolute; right: calc(100% - ${B.left}% + 14px); transform: translateY(-50%); display: flex; flex-direction: column; align-items: flex-end; text-align: right; z-index: 2; text-shadow: 0 1px 14px rgba(0,0,0,.7); }
.ms-famt { font-size: clamp(18px, min(1.7cqw, 3.4cqh), 30px); }
.ms-roof-n { position: absolute; left: ${B.left}%; transform: translateY(-100%); z-index: 2; color: #e87836; text-shadow: 0 2px 18px rgba(0,0,0,.6); }
.ms-roof-n[data-tone="risk"] { color: #ff6b61; }
.ms-min { position: absolute; left: ${B.left - 3}%; width: ${B.width + 9}%; height: 0; border-top: 1.5px dashed rgba(245,245,247,.85); z-index: 2; }
.ms-min-t { position: absolute; right: 0; top: 8px; white-space: nowrap; font-size: clamp(14px, 1.1cqw, 17px); color: #e5e5ea; text-shadow: 0 1px 10px rgba(0,0,0,.8); }
.ms-cal { left: 4%; top: 44%; width: 56%; height: 46%; }
.ms-crew { position: absolute; left: 51%; top: 31%; border: 0; background: transparent; padding: 0; }
.ms-crew svg { width: 28px; height: 38px; }
.ms-opts { position: absolute; left: 5%; top: 38.6%; display: flex; gap: 6px; z-index: 4; }
.ms-folder { left: 4%; top: 30%; width: 44%; height: 62%; }
.ms-dock { left: 54%; top: 14%; width: 34%; }
`);
