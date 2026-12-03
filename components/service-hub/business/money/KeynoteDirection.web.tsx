/**
 * Money direction A — KEYNOTE (cinematic financial storytelling). Typography-led and asymmetric: the numbers are the
 * actors, the sentence Tim says rolls from one idea into the next.
 *   job      Image Reveal (21st.dev #2522) opens the real job photo through a growing soft circle; Wipe Title (Cinematic
 *            Hero) brings in the job's name; the contract counts up (Currency Counter #21513); Radial Progress (#47563)
 *            shows the crew's reported progress.
 *   split    the contract SPLITS: its amount travels into four pillars textured by how sure each number is.
 *   profit   the costs step out of focus; the camera pushes in on the profit pillar against the owner's minimum.
 *   problem  Product Timeline (#26930) lands the late delivery's dates, led by the job photo; the five people who'd be
 *            paid to wait appear, and the wait cracks off the profit and falls away while the number rolls down.
 *   options  each option rises as a pillar on the same scale as the minimum; the recommended one settles in Glowing
 *            Shadow (#5655); one below the minimum shows it.
 *   decide   Pendulum Wipe (founder-supplied) holds wait vs switch side by side; the decision dock beside it.
 * Tim's line: Rolling Title (Forge) — one place on stage, the sentence rolls into the next one.
 * A losing job gets its own picture: what it pays vs what it costs, the overrun in red.
 */
import React from 'react';
import { motion } from 'motion/react';
import { MONEY, PROGRESS } from '../copy';
import { RadialProgress } from '@/components/ui/RadialProgress.web';
import { GlowingShadow } from '@/components/ui/GlowingShadow.web';
import { WipeTitle } from '@/components/ui/titles/WipeTitle.web';
import { ProductTimeline } from '../presentations/ProductTimeline.web';
import { PendulumWipe } from '../presentations/PendulumWipe.web';
import { Amount, CrewGlyphs, DecisionDock, PhotoPlate, Say, move, fade, optionBeatIndex, reached, scopeMoney, type DirectionProps } from './parts.web';
import type { MoneyPiece } from './story';

type Box = { left: number; top: number; width: number; height: number; opacity: number };
const pct = (b: Box) => ({ left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%`, opacity: b.opacity });

const BASE = 80; // pillar baseline (% from top)
const SPLIT_H = 50;
const ZOOM_H = 56;

export function KeynoteDirection({ story, visuals, beat, beatIndex, photos, reduce, onPick, onInspect, onAction, notice }: DirectionProps) {
  const ch = beat.chapter;
  const photo = story.photoAssetId ? photos[story.photoAssetId] : undefined;
  const loss = story.profitCents <= 0;
  const costs = story.pieces.filter((p) => p.kind !== 'profit');
  const profitPiece = story.pieces.find((p) => p.kind === 'profit') ?? null;
  const pieceMax = Math.max(...story.pieces.map((p) => p.cents));
  const zoomMax = Math.max(story.profitCents, story.floorCents ?? 0, ...story.options.map((o) => o.profitCents), 1);
  const unit = ZOOM_H / zoomMax;
  const currentOption = beat.optionId ? story.options.find((o) => o.id === beat.optionId) ?? null : null;
  const optIndex = currentOption ? story.options.indexOf(currentOption) : -1;
  const afterProblem = reached(story, beatIndex, 'problem') && !!story.problem;
  const inOptions = ch === 'option';
  const shownProfit = currentOption ? currentOption.profitCents : afterProblem ? story.problem!.profitAfterCents : story.profitCents;
  const withTimeline = ch === 'problem' && !!visuals.timeline;

  // Photo: Image Reveal opens it, it recedes for the numbers, and returns only to carry the cause (Product Timeline).
  const photoState = ch === 'job' ? { opacity: 0.72, blur: 0, clip: 'circle(150% at 68% 48%)', scale: 1.03 }
    : ch === 'split' ? { opacity: 0.1, blur: 12, clip: 'circle(150% at 68% 48%)', scale: 1.08 }
      : { opacity: 0, blur: 16, clip: 'circle(150% at 68% 48%)', scale: 1.08 };

  const splitCol = (i: number) => 40 + i * 14.5;
  const pillarFor = (p: MoneyPiece, i: number): Box => {
    if (ch === 'job') return { left: splitCol(i), top: BASE, width: 10, height: 0, opacity: 0 };
    if (ch === 'split') { const h = (p.cents / pieceMax) * SPLIT_H; return { left: splitCol(i), top: BASE - h, width: 10, height: h, opacity: 1 }; }
    const below = costs.slice(0, costs.indexOf(p)).reduce((n, c) => n + c.cents, 0);
    const h = (p.cents / story.costCents) * SPLIT_H;
    // The costs step out of frame (left) as the camera pushes in on the profit.
    return { left: 30, top: BASE - (below / story.costCents) * SPLIT_H - h, width: 3.2, height: h, opacity: 0 };
  };

  // The profit actor: ONE object from the split through the options (object constancy). In the options it is "wait".
  const profitBox = (): Box => {
    if (!profitPiece || ch === 'job') return { left: splitCol(3), top: BASE, width: 10, height: 0, opacity: 0 };
    if (ch === 'split') { const h = (profitPiece.cents / pieceMax) * SPLIT_H; return { left: splitCol(3), top: BASE - h, width: 10, height: h, opacity: 1 }; }
    if (ch === 'decide') return { left: 40, top: BASE, width: 9.5, height: 0, opacity: 0 };
    if (inOptions) { const h = (story.options[0]?.profitCents ?? shownProfit) * unit; return { left: 40, top: BASE - h, width: 9.5, height: h, opacity: 1 }; }
    const h = shownProfit * unit;
    return { left: withTimeline ? 68 : 50, top: BASE - h, width: withTimeline ? 12 : 15, height: h, opacity: 1 };
  };
  const pb = profitBox();
  const floorY = story.floorCents !== null ? BASE - story.floorCents * unit : null;
  const showFloor = floorY !== null && !loss && (ch === 'profit' || ch === 'problem' || inOptions);
  const floorLeft = inOptions ? 37 : withTimeline ? 67 : 46;

  const contractStyle = ch === 'job' ? { top: '30%', scale: 1, opacity: 1 } : ch === 'split' ? { top: '16%', scale: 0.36, opacity: 1 } : { top: '16%', scale: 0.36, opacity: ch === 'profit' ? 0.45 : 0 };
  const say: React.CSSProperties = ch === 'job' ? { left: '5%', top: '62%', width: '46%' }
    : ch === 'problem' ? { left: '5%', top: '7%', width: '60%' }
      : ch === 'decide' ? { left: '5%', top: '9%', width: '52%' }
        : { left: '5%', top: '33%', width: '30%' };

  return (
    <div className="mk">
      <PhotoPlate url={photo} reduce={reduce} opacity={photoState.opacity} blur={photoState.blur} clip={photoState.clip} scale={photoState.scale} />
      {photo && !reduce && ch === 'job' && (
        // Image Reveal (#2522): the first time the job appears, a soft circle opens the photo from the subject.
        <motion.div className="mny-photo" aria-hidden="true" style={{ backgroundImage: `url("${photo}")`, filter: 'blur(14px) brightness(.45)' }}
          initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.2, ease: [0.65, 0, 0.35, 1], delay: 0.15 }} />
      )}
      <motion.div className="mk-scrim" aria-hidden="true" initial={false} animate={{ opacity: ch === 'job' ? 1 : 0 }} transition={move(reduce)} />

      {/* Name: Wipe Title on the opening; afterwards a quiet title in the corner. */}
      <motion.div className="mk-name" initial={false} animate={{ opacity: ch === 'job' ? 1 : 0 }} transition={fade(reduce)} aria-hidden={ch !== 'job'}>
        {ch === 'job' ? <WipeTitle lines={[story.name]} reduce={reduce} /> : story.name}
      </motion.div>
      <motion.p className="mk-corner" initial={false} animate={{ opacity: ch === 'job' ? 0 : 1 }} transition={fade(reduce)}>{story.name}</motion.p>
      <motion.p className="mk-contract mny-num" initial={false} animate={contractStyle} transition={move(reduce)}>
        <Amount cents={story.contractCents} from={0} reduce={reduce} delay={0.6} />
      </motion.p>
      <motion.div className="mk-progress" initial={false} animate={{ opacity: ch === 'job' ? 1 : 0, y: ch === 'job' ? 0 : 12 }} transition={fade(reduce, ch === 'job' ? 0.9 : 0)} aria-hidden={ch !== 'job'}>
        <RadialProgress value={story.progressPercent} size={112} strokeWidth={8} showTicks={false} name={story.name}
          caption={story.completed ? PROGRESS.final : story.progressPercent === null ? PROGRESS.noneYet : PROGRESS.fromLatest} />
      </motion.div>

      {loss && ch !== 'job' ? <LossColumns story={story} reduce={reduce} onInspect={onInspect} /> : (
        <>
          {costs.map((p, i) => {
            const b = pillarFor(p, i);
            return (
              <React.Fragment key={p.kind}>
                <motion.button type="button" className="mny-fill mny-hit mk-pillar" data-basis={p.basis} aria-label={p.sentence}
                  initial={false} animate={pct(b)} transition={move(reduce, ch === 'split' ? i * 0.06 : 0)} onClick={() => onInspect({ kind: 'piece', piece: p })} tabIndex={b.opacity > 0.5 ? 0 : -1} />
                <motion.span className="mk-amt mny-num" aria-hidden="true" initial={false} animate={{ left: `${b.left}%`, top: `${b.top - 1.5}%`, opacity: ch === 'split' ? 1 : 0 }}
                  transition={ch === 'split' ? move(reduce, i * 0.06) : { ...fade(reduce), duration: reduce ? 0 : 0.25 }}>
                  <Amount cents={p.cents} from={0} reduce={reduce} delay={0.3 + i * 0.06} />
                </motion.span>
                <motion.span className="mk-lab mny-label" aria-hidden="true" initial={false} animate={{ left: `${b.left}%`, opacity: ch === 'split' ? 1 : 0 }} transition={fade(reduce)} style={{ top: `${BASE + 2}%` }}>{p.label}</motion.span>
              </React.Fragment>
            );
          })}

          {profitPiece && (
            <>
              <motion.button type="button" className="mny-fill mny-hit mk-pillar" data-basis={inOptions && optIndex !== 0 ? 'quiet' : 'projection'} aria-label={profitPiece.sentence} initial={false} animate={pct(pb)}
                transition={move(reduce, ch === 'split' ? 0.18 : 0)} tabIndex={pb.opacity > 0.5 ? 0 : -1}
                onClick={() => (inOptions && story.options[0] ? (optIndex === 0 ? onInspect({ kind: 'option', option: story.options[0] }) : onPick(optionBeatIndex(story, story.options[0].id))) : onInspect({ kind: 'piece', piece: profitPiece }))} />
              {story.problem && (
                // Sits exactly on the top of the profit pillar (no travel), cracks red, then falls straight down.
                <motion.span key={`wait-${ch}`} className="mny-fill" data-basis="risk" aria-hidden="true"
                  style={{ left: `${pb.left}%`, width: `${pb.width}%`, height: `${story.problem.costCents * unit}%` }}
                  initial={{ top: `${BASE - story.profitCents * unit}%`, opacity: 0 }}
                  animate={ch === 'problem' && !reduce
                    ? { top: [`${BASE - story.profitCents * unit}%`, `${BASE - story.profitCents * unit}%`, `${BASE - story.profitCents * unit + 12}%`], opacity: [0, 1, 0] }
                    : { opacity: 0 }}
                  transition={ch === 'problem' && !reduce ? { duration: 2.2, times: [0, 0.4, 1], ease: 'easeInOut', delay: 1.0 } : { duration: 0 }} />
              )}
              <motion.span className="mk-amt mny-num" data-tone={ch === 'split' ? undefined : 'accent'} aria-hidden="true" initial={false}
                animate={{ left: `${pb.left}%`, top: `${pb.top - 1.5}%`, opacity: pb.opacity > 0 ? (inOptions && optIndex !== 0 ? 0.5 : 1) : 0,
                  fontSize: ch === 'profit' ? 'clamp(48px, min(7.2cqw, 13cqh), 128px)' : ch === 'problem' ? 'clamp(40px, min(5.4cqw, 10cqh), 96px)' : 'clamp(26px, min(2.6cqw, 5cqh), 46px)' }}
                transition={move(reduce, ch === 'split' ? 0.18 : 0)}>
                <Amount cents={inOptions ? story.options[0]?.profitCents ?? shownProfit : shownProfit} from={0} reduce={reduce} delay={ch === 'problem' ? 1.5 : 0.3} />
              </motion.span>
              <motion.span className="mk-lab mny-label" aria-hidden="true" initial={false} animate={{ left: `${pb.left}%`, opacity: ch === 'split' ? 1 : 0 }} transition={fade(reduce)} style={{ top: `${BASE + 2}%` }}>{MONEY.yourProfit}</motion.span>
            </>
          )}

          {story.floorCents !== null && floorY !== null && (
            <>
              <motion.span className="mk-floor" aria-hidden="true" initial={false} animate={{ top: `${floorY}%`, opacity: showFloor ? 1 : 0, left: `${floorLeft}%` }} transition={move(reduce, ch === 'profit' ? 0.5 : 0)} />
              <motion.span className="mk-floor-t" initial={false} animate={{ top: `${floorY}%`, opacity: showFloor && !withTimeline ? 1 : 0 }} transition={fade(reduce, ch === 'profit' ? 0.7 : 0)}>
                You wanted at least <Amount cents={story.floorCents} reduce={reduce} />.
              </motion.span>
              {(ch === 'profit' || ch === 'problem') && (
                <motion.span className="mk-room mny-num" data-tone={shownProfit < story.floorCents ? 'risk' : 'accent'} initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1, left: `${pb.left + pb.width + 1}%`, top: `${BASE - Math.max(shownProfit, story.floorCents) * unit}%`, height: `${Math.abs(shownProfit - story.floorCents) * unit}%` }}
                  transition={move(reduce, ch === 'problem' ? 1.5 : 0.9)}>
                  <span className="mk-room-n">{shownProfit >= story.floorCents ? '+' : '−'}<Amount cents={Math.abs(shownProfit - story.floorCents)} reduce={reduce} delay={ch === 'problem' ? 1.5 : 0} /></span>
                </motion.span>
              )}
            </>
          )}

          {/* Options rise one at a time on the minimum's scale (wait is the profit actor itself). */}
          {story.options.slice(1).map((o, k) => {
            const i = k + 1;
            const shown = inOptions && i <= optIndex;
            const h = o.profitCents * unit;
            const left = 40 + i * 15;
            const on = i === optIndex;
            return (
              <React.Fragment key={o.id}>
                <motion.div className="mk-optcol" initial={false} animate={{ left: `${left}%`, top: `${shown ? BASE - h : BASE}%`, height: `${shown ? h : 0}%`, opacity: shown ? 1 : 0 }} transition={move(reduce)}>
                  <GlowingShadow active={on && o.recommended} radius={10}>
                    <button type="button" className="mny-fill mny-hit mk-pillar mk-fillall" data-basis={on && !o.belowFloor ? 'projection' : 'quiet'} data-whatif="true" data-below={o.belowFloor}
                      aria-label={o.line} onClick={() => (on ? onInspect({ kind: 'option', option: o }) : onPick(optionBeatIndex(story, o.id)))} tabIndex={shown ? 0 : -1} />
                  </GlowingShadow>
                </motion.div>
                <motion.span className="mk-amt mny-num" data-tone={o.belowFloor ? 'risk' : 'accent'} aria-hidden="true" initial={false}
                  animate={{ left: `${left}%`, top: `${BASE - h - 1.5}%`, opacity: shown ? (on ? 1 : 0.5) : 0 }} transition={move(reduce)}>
                  <Amount cents={o.profitCents} from={story.options[0].profitCents} reduce={reduce} delay={0.3} />
                </motion.span>
              </React.Fragment>
            );
          })}
          {inOptions && story.options.map((o, i) => (
            <motion.span key={`${o.id}-t`} className="mk-opt mny-label" data-on={i === optIndex} aria-hidden="true" initial={false}
              animate={{ left: `${40 + i * 15}%`, opacity: i <= optIndex ? 1 : 0 }} transition={fade(reduce)} style={{ top: `${BASE + 2}%` }}>
              {o.kind === 'wait' ? 'Wait' : o.supplier}
            </motion.span>
          ))}
        </>
      )}

      {/* The cause: Product Timeline lands the dates, led by the job photo; the people who'd be paid to wait. */}
      {withTimeline && visuals.timeline && (
        <motion.div className="mny-region mk-timeline" initial={reduce ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={fade(reduce, 0.2)}>
          <ProductTimeline v={visuals.timeline} reduce={reduce} photos={photos} />
        </motion.div>
      )}
      {story.problem && ch === 'problem' && (
        <motion.button type="button" className="mk-crew mny-hit" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade(reduce, 0.7)}
          onClick={() => onInspect({ kind: 'problem' })} aria-label={story.problem.costLine.text}>
          <CrewGlyphs workers={story.problem.workers} tone="risk" label={story.problem.costLine.text} />
        </motion.button>
      )}

      {/* The decision: Pendulum Wipe holds both ways forward side by side; the dock carries the next step. */}
      {ch === 'decide' && visuals.pair && (
        <motion.div className="mny-region mk-pendulum" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade(reduce)}>
          <PendulumWipe v={visuals.pair} reduce={reduce} photos={photos} />
        </motion.div>
      )}

      <Say beat={beat} reduce={reduce} place={say} rolling hideSupport={ch === 'decide'} />
      {ch === 'decide' && <DecisionDock story={story} reduce={reduce} onAction={onAction} notice={notice} className="mk-dock" />}
    </div>
  );
}

/** Losing money: what the job pays against what it costs, the overrun in red. */
function LossColumns({ story, reduce, onInspect }: Pick<DirectionProps, 'story' | 'reduce' | 'onInspect'>) {
  const costs = story.pieces.filter((p) => p.kind !== 'profit');
  const H = 58;
  const contractH = (story.contractCents / story.costCents) * H;
  let y = BASE;
  return (
    <>
      <motion.div className="mny-fill" style={{ background: 'rgba(245,245,247,.82)' }} aria-hidden="true" initial={reduce ? false : { height: '0%', top: `${BASE}%`, left: '44%', width: '14%' }}
        animate={{ left: '44%', width: '14%', top: `${BASE - contractH}%`, height: `${contractH}%` }} transition={move(reduce)} />
      <motion.span className="mk-amt mny-num" initial={false} animate={{ left: '44%', top: `${BASE - contractH - 1.5}%` }} transition={move(reduce)}><Amount cents={story.contractCents} reduce={reduce} /></motion.span>
      <span className="mk-lab mny-label" style={{ left: '44%', top: `${BASE + 2}%` }}>What it pays</span>
      {costs.map((p) => {
        const h = (p.cents / story.costCents) * H; y -= h;
        return (
          <motion.button key={p.kind} type="button" className="mny-fill mny-hit" data-basis={p.basis} aria-label={p.sentence} initial={reduce ? false : { height: '0%', top: `${BASE}%`, left: '62%', width: '14%' }}
            animate={{ left: '62%', width: '14%', top: `${y}%`, height: `${h}%` }} transition={move(reduce)} onClick={() => onInspect({ kind: 'piece', piece: p })} />
        );
      })}
      <motion.span className="mny-fill" data-basis="risk" aria-hidden="true" initial={reduce ? false : { opacity: 0, left: '62%', width: '14%', top: `${BASE - H}%`, height: `${H - contractH}%` }}
        animate={{ opacity: 0.9, left: '62%', width: '14%', top: `${BASE - H}%`, height: `${H - contractH}%` }} transition={move(reduce, 0.6)} />
      <motion.span className="mk-amt mny-num" data-tone="risk" initial={false} animate={{ left: '78%', top: `${BASE - H + (H - contractH) / 2 + 3}%` }} transition={move(reduce)}>
        −<Amount cents={-story.profitCents} reduce={reduce} />
      </motion.span>
      <span className="mk-lab mny-label" style={{ left: '62%', top: `${BASE + 2}%` }}>What it costs</span>
      <span className="mk-floor" style={{ left: '40%', top: `${BASE - contractH}%`, opacity: 0.6 }} aria-hidden="true" />
    </>
  );
}

export const keynoteStyles = scopeMoney(`
.mk { position: absolute; inset: 0; }
.mk-scrim { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, rgba(22,22,24,.95) 0%, rgba(22,22,24,.72) 40%, rgba(22,22,24,.12) 100%); }
.mk-name { position: absolute; left: 5%; top: 9%; z-index: 3; font-size: clamp(28px, min(4cqw, 8cqh), 70px); font-weight: 600; letter-spacing: -0.035em; line-height: 1.02; max-width: 90%; white-space: nowrap; }
.mk-corner { position: absolute; left: 5%; top: 6%; margin: 0; z-index: 3; font-size: clamp(16px, 1.3cqw, 21px); font-weight: 600; color: #d1d1d6; }
.mk-contract { position: absolute; left: 5%; margin: 0; transform-origin: left top; font-size: clamp(72px, min(11cqw, 20cqh), 200px); z-index: 3; }
.mk-progress { position: absolute; right: 5%; bottom: 11%; z-index: 3; color: #f5f5f7; padding: 14px; border-radius: 999px; background: rgba(18,18,20,.55); }
.mk-pillar { padding: 0; border: 0; }
.mk-fillall { position: absolute; inset: 0; width: 100%; height: 100%; }
.mk-optcol { position: absolute; width: 9.5%; }
.mk-optcol > .gls { position: absolute; inset: 0; }
.mk-pillar[data-below="true"] { box-shadow: inset 0 3px 0 #ff453a; }
.mk-amt { position: absolute; transform: translateY(-100%); font-size: clamp(26px, min(2.6cqw, 5cqh), 46px); z-index: 2; }
.mk-amt[data-tone="accent"] { color: #e87836; } .mk-amt[data-tone="risk"] { color: #ff6b61; }
.mk-lab, .mk-opt { position: absolute; max-width: 13%; }
.mk-opt[data-on="true"] { color: #f5f5f7; font-weight: 600; }
.mk-floor { position: absolute; right: 4%; height: 0; border-top: 1.5px dashed rgba(245,245,247,.75); }
.mk-floor-t { position: absolute; right: 4%; transform: translateY(calc(-100% - 8px)); font-size: clamp(15px, 1.15cqw, 18px); color: #d1d1d6; }
.mk-room { position: absolute; width: 0; border-left: 2px solid currentColor; }
.mk-room[data-tone="accent"] { color: #e87836; } .mk-room[data-tone="risk"] { color: #ff6b61; }
.mk-room-n { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); font-size: clamp(20px, min(1.8cqw, 3.4cqh), 32px); white-space: nowrap; }
.mk-timeline { left: 4%; top: 46%; width: 60%; height: 42%; }
.mk-timeline .scn-ptl-photo { height: min(11cqh, 96px); }
.mk-timeline .scn-ptl-pt { min-height: 80px; gap: 4px; }
.mk-crew { position: absolute; left: 66%; top: 83%; border: 0; background: transparent; padding: 0; }
.mk-crew svg { width: 30px; height: 40px; }
.mk-pendulum { left: 4%; top: 37%; width: 52%; height: 55%; }
.mk-dock { left: 62%; top: 12%; width: 33%; }
`);
