/**
 * Money direction B — MONEY FLOW (spatial). The contract is a source; the money streams across the stage into what it
 * pays for, at true scale. Because the profit is a thin stream at contract scale, a MAGNIFIER (the lens idea from the
 * founder-supplied X-Ray Lens, used honestly: an explicit zoom with its callout lines) shows the profit against the
 * owner's minimum at a readable scale.
 *   job      Reveal Title (RevealText) names the job beside its photo mark; the source fills as the contract counts up.
 *   split    streams grow out of the contract into paid / agreed / still to spend / profit (textured like every
 *            direction); amounts land where the money lands.
 *   profit   the other streams quiet down; the magnifier opens on the profit and the minimum.
 *   problem  Workflow Tree (founder-supplied) lays out the cause on the left — late order → crew blocked → wages → profit —
 *            and a red stream branches off the profit into "crew paid to wait".
 *   options  the streams RE-ROUTE for each option (price change, crew waiting, profit), the magnifier follows.
 *   decide   the recommended routing stays; the decision dock replaces the magnifier.
 * Stage: Fine Dots (21st.dev #1537), quiet, like drafting paper. Components: Number Flow (#21513), Reveal Title,
 * Workflow Tree, decision dock; streams + magnifier are the direction's own (no flow component exists in the library).
 */
import React from 'react';
import { motion } from 'motion/react';
import { MONEY } from '../copy';
import { RevealTitle } from '@/components/ui/titles/RevealTitle.web';
import { WorkflowTree } from '../presentations/WorkflowTree.web';
import { Amount, DecisionDock, Say, fade, move, optionBeatIndex, reached, scopeMoney, type DirectionProps } from './parts.web';
import type { Basis, MoneyPiece } from './story';

type Stream = { key: 'spent' | 'committed' | 'remaining' | 'idle' | 'profit'; cents: number; basis: Basis | 'risk'; label: string };
const VW = 1000; const VH = 600; const SRC_W = 22; const NODE_X = 760; const NODE_W = 22; const GAP = 46;
/** The contract (source) is drawn shorter than the fan of pieces, so the money visibly pours out into them. */
const SRC_TOP = 110; const SRC_H = 380;
/** The flow region on the stage (percent). */
const R = { left: 5, top: 27, width: 52, height: 62 };
const toStage = (x: number, y: number) => ({ left: R.left + (x / VW) * R.width, top: R.top + (y / VH) * R.height });

function layout(streams: Stream[], total: number) {
  const visible = streams.filter((s) => s.cents > 0).length;
  const avail = VH - GAP * Math.max(0, visible - 1);
  let src = SRC_TOP; let dst = 0;
  return streams.map((s) => {
    const sh = (s.cents / total) * SRC_H;
    const th = (s.cents / total) * avail;
    const out = { ...s, s0: src, s1: src + sh, t0: dst, t1: dst + th };
    src += sh; dst += th + (s.cents > 0 ? GAP : 0);
    return out;
  });
}
const ribbon = (s0: number, s1: number, t0: number, t1: number) => {
  const a = SRC_W; const b = NODE_X; const m = (a + b) / 2;
  return `M ${a} ${s0} C ${m} ${s0} ${m} ${t0} ${b} ${t0} L ${b} ${t1} C ${m} ${t1} ${m} ${s1} ${a} ${s1} Z`;
};
const FILL: Record<string, string> = { actual: '#626267', committed: 'url(#mf-stripes)', estimate: 'rgba(255,255,255,.05)', projection: '#cc5500', risk: '#ff453a' };

export function FlowDirection({ story, visuals, beat, beatIndex, photos, reduce, onPick, onInspect, onAction, notice }: DirectionProps) {
  const ch = beat.chapter;
  const photo = story.photoAssetId ? photos[story.photoAssetId] : undefined;
  const option = beat.optionId ? story.options.find((o) => o.id === beat.optionId) ?? null : (ch === 'decide' && story.recommendation ? story.options.find((o) => o.id === story.recommendation!.optionId) ?? null : null);
  const piece = (k: MoneyPiece['kind']) => story.pieces.find((p) => p.kind === k);
  const afterProblem = reached(story, beatIndex, 'problem') && !!story.problem && !option;
  const split = option ? option.split : {
    spent: piece('spent')?.cents ?? 0, committed: piece('committed')?.cents ?? 0, remaining: piece('remaining')?.cents ?? 0,
    idle: afterProblem ? story.problem!.costCents : 0, profit: afterProblem ? story.problem!.profitAfterCents : Math.max(0, story.profitCents),
  };
  const total = Math.max(story.contractCents, story.costCents);
  const streams = layout([
    { key: 'spent', cents: split.spent, basis: 'actual', label: piece('spent')?.label ?? MONEY.spentSoFar },
    { key: 'committed', cents: split.committed, basis: 'committed', label: MONEY.alreadyOrdered },
    { key: 'remaining', cents: split.remaining, basis: 'estimate', label: MONEY.stillToSpend },
    { key: 'idle', cents: split.idle, basis: 'risk', label: MONEY.crewWaiting },
    { key: 'profit', cents: split.profit, basis: 'projection', label: MONEY.yourProfit },
  ], total);
  const grown = ch !== 'job';
  const focusProfit = ch === 'profit' || ch === 'problem' || ch === 'option' || ch === 'decide';
  const profitStream = streams.find((s) => s.key === 'profit')!;
  const shownProfit = split.profit;
  const loss = story.profitCents <= 0;
  const lensOn = focusProfit && ch !== 'decide';
  const zoomMax = Math.max(story.profitCents, story.floorCents ?? 0, ...story.options.map((o) => o.profitCents), 1) * 1.08;
  const lensW = (c: number) => `${(c / zoomMax) * 100}%`;
  const showCause = ch === 'problem' && !!visuals.cause;
  // The problem beat makes room on the left for the cause: the whole flow slides right.
  const shift = showCause ? 24 : 0;

  return (
    <div className="mf" style={{ ['--mf-shift' as string]: `${shift}%` }}>
      <div className="mf-dots" aria-hidden="true" />
      <motion.div className="mf-id" initial={false} animate={{ opacity: 1 }}>
        {photo && <span className="mf-photo" style={{ backgroundImage: `url("${photo}")` }} aria-hidden="true" />}
        <span className="mf-name">{ch === 'job' ? <RevealTitle lines={[story.name]} reduce={reduce} /> : story.name}</span>
      </motion.div>
      <motion.p className="mf-contract mny-num" initial={false} animate={{ opacity: showCause ? 0 : 1, scale: ch === 'job' ? 1 : 0.62 }} transition={move(reduce)}>
        <Amount cents={story.contractCents} from={0} reduce={reduce} delay={0.4} />
      </motion.p>

      {/* The job itself, as a wide window, until the money takes the stage. */}
      {photo && (
        <motion.div className="mf-window" aria-hidden="true" initial={false} animate={{ opacity: ch === 'job' ? 1 : 0, scale: ch === 'job' ? 1 : 0.96 }} transition={fade(reduce)}
          style={{ backgroundImage: `url("${photo}")` }} />
      )}
      <motion.div className="mf-region" initial={false} animate={{ left: `${R.left + shift}%`, width: `${R.width - shift - (shift ? 2 : 0)}%` }} transition={move(reduce)}>
        <svg className="mf-svg" viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <pattern id="mf-stripes" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="9" height="9" fill="#3f3f44" /><rect width="2.2" height="9" fill="rgba(255,255,255,.28)" />
            </pattern>
          </defs>
          <motion.rect x={0} width={SRC_W} rx={6} fill="rgba(245,245,247,.86)" initial={reduce ? false : { y: SRC_TOP + SRC_H, height: 0 }} animate={{ y: SRC_TOP, height: (Math.min(story.contractCents, total) / total) * SRC_H }} transition={reduce ? { duration: 0 } : { duration: 1.1, ease: [0.65, 0, 0.35, 1], delay: 0.2 }} />
          {/* Losing money: the costs need more than the job pays — the shortfall, in red, under the contract. */}
          {story.costCents > story.contractCents && (
            <motion.rect x={0} width={SRC_W} rx={6} fill="#ff453a" initial={false}
              animate={{ y: SRC_TOP + (story.contractCents / total) * SRC_H + 4, height: grown ? ((story.costCents - story.contractCents) / total) * SRC_H - 4 : 0 }} transition={move(reduce, 0.5)} />
          )}
          {streams.map((s, i) => {
            const collapsed = ribbon(s.s0, s.s1, s.s0, s.s1).replace(new RegExp(`${NODE_X}`, 'g'), String(SRC_W + 2));
            const d = grown ? ribbon(s.s0, s.s1, s.t0, s.t1) : collapsed;
            const quiet = focusProfit && s.key !== 'profit' && s.key !== 'idle';
            return (
              <g key={s.key}>
                <motion.path initial={false} animate={{ d, opacity: s.cents <= 0 || !grown ? 0 : quiet ? 0.22 : s.key === 'profit' || s.key === 'idle' ? 0.92 : 0.62 }}
                  transition={reduce ? { duration: 0 } : { duration: 0.95, ease: [0.65, 0, 0.35, 1], delay: ch === 'split' ? 0.08 * i : 0 }}
                  fill={FILL[s.basis]} stroke={s.basis === 'estimate' ? 'rgba(255,255,255,.55)' : 'none'} strokeDasharray={s.basis === 'estimate' ? '6 5' : undefined} vectorEffect="non-scaling-stroke" />
                <motion.rect x={NODE_X} width={NODE_W} rx={5} initial={false} animate={{ y: s.t0, height: Math.max(0, s.t1 - s.t0), opacity: grown && s.cents > 0 ? (quiet ? 0.3 : 1) : 0 }}
                  transition={move(reduce, ch === 'split' ? 0.4 + 0.08 * i : 0)} fill={s.basis === 'estimate' ? 'rgba(255,255,255,.12)' : FILL[s.basis]} />
              </g>
            );
          })}
        </svg>
        {/* Amounts land where the money lands. */}
        {streams.filter((s) => s.cents > 0).map((s) => {
          const mid = (s.t0 + s.t1) / 2;
          const quiet = focusProfit && s.key !== 'profit' && s.key !== 'idle';
          const pieceOf = story.pieces.find((p) => p.kind === s.key);
          return (
            <motion.button key={s.key} type="button" className="mf-lab mny-hit" data-key={s.key} initial={false}
              animate={{ top: `${(mid / VH) * 100}%`, opacity: grown && s.cents > 0 ? (quiet ? 0.38 : 1) : 0 }} transition={move(reduce, ch === 'split' ? 0.5 : 0)}
              onClick={() => (pieceOf ? onInspect({ kind: 'piece', piece: pieceOf }) : story.problem && onInspect({ kind: 'problem' }))} tabIndex={grown && s.cents > 0 ? 0 : -1}>
              <span className="mny-label">{s.label}</span>
              <span className="mf-amt mny-num" data-key={s.key}><Amount cents={s.cents} from={0} reduce={reduce} delay={0.5} /></span>
            </motion.button>
          );
        })}
      </motion.div>

      {/* The cause, laid out as a tree that feeds into the money (Workflow Tree). */}
      {showCause && visuals.cause && (
        <motion.div className="mny-region mf-cause" initial={reduce ? false : { opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={fade(reduce, 0.3)}>
          <WorkflowTree v={visuals.cause} reduce={reduce} photos={photos} />
        </motion.div>
      )}

      {/* The magnifier: the profit at a readable scale against the minimum, tied to its stream by two callout lines. */}
      <motion.div className="mf-lens" initial={false} animate={{ opacity: lensOn ? 1 : 0, x: lensOn ? 0 : 20 }} transition={fade(reduce, ch === 'profit' ? 0.3 : 0)} aria-hidden={!lensOn}>
        <p className="mf-lens-n mny-num" data-tone={loss || (story.floorCents !== null && shownProfit < story.floorCents) ? 'risk' : 'accent'}>
          {loss ? <>−<Amount cents={-story.profitCents} from={0} reduce={reduce} delay={0.5} /></> : <Amount cents={shownProfit} from={story.profitCents} reduce={reduce} delay={0.5} />}
        </p>
        {!loss && <div className="mf-lens-bar">
          <motion.span className="mny-fill" data-basis="projection" data-whatif={!!option && option.kind === 'switch'} initial={false} animate={{ width: lensW(shownProfit) }} transition={move(reduce, 0.3)} style={{ left: 0, top: 0, height: '100%' }} />
          {split.idle > 0 && (
            <motion.span className="mny-fill" data-basis="risk" initial={false} animate={{ left: lensW(shownProfit), width: lensW(split.idle) }} transition={move(reduce, 0.3)} style={{ top: 0, height: '100%' }} />
          )}
          {story.floorCents !== null && (
            <span className="mf-lens-floor" style={{ left: lensW(story.floorCents) }}>
              <span className="mf-lens-floor-t">You wanted at least <Amount cents={story.floorCents} reduce={reduce} />.</span>
            </span>
          )}
        </div>}
        {option && (
          <div className="mf-tabs" role="tablist" aria-label="Your options">
            {story.options.map((o) => (
              <button key={o.id} type="button" role="tab" aria-selected={o.id === option.id} className="mf-tab" data-below={o.belowFloor}
                onClick={() => (o.id === option.id ? onInspect({ kind: 'option', option: o }) : onPick(optionBeatIndex(story, o.id)))}>
                {o.kind === 'wait' ? 'Wait' : o.supplier}
              </button>
            ))}
          </div>
        )}
      </motion.div>
      <motion.svg className="mf-callout" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" initial={false} animate={{ opacity: lensOn && !loss ? 1 : 0 }} transition={fade(reduce)}>
        {(() => {
          // From just past the profit's amount (where its stream lands) to the magnifier's bar.
          const regionLeft = R.left + shift; const regionW = R.width - shift - (shift ? 2 : 0);
          const x = regionLeft + ((NODE_X + NODE_W) / VW) * regionW + 9;
          const y0 = toStage(0, profitStream.t0).top; const y1 = toStage(0, profitStream.t1).top;
          return (<>
            <line x1={x} y1={y0} x2={64} y2={57} />
            <line x1={x} y1={y1} x2={64} y2={66} />
          </>);
        })()}
      </motion.svg>

      <Say beat={beat} reduce={reduce} place={{ left: '62%', top: '7%', width: '34%' }} hideSupport={ch === 'decide'} />
      {ch === 'decide' && <DecisionDock story={story} reduce={reduce} onAction={onAction} notice={notice} className="mf-dock" />}
    </div>
  );
}

export const flowStyles = scopeMoney(`
.mf { position: absolute; inset: 0; }
.mf-dots { position: absolute; inset: 0; background-image: radial-gradient(rgba(255,255,255,.07) 1px, transparent 1.2px); background-size: 22px 22px; pointer-events: none;
  -webkit-mask-image: radial-gradient(80% 80% at 35% 55%, #000 30%, transparent 100%); mask-image: radial-gradient(80% 80% at 35% 55%, #000 30%, transparent 100%); }
.mf-id { position: absolute; left: 5%; top: 6%; display: flex; align-items: center; gap: 14px; z-index: 3; }
.mf-photo { width: clamp(40px, 4.2cqw, 64px); height: clamp(40px, 4.2cqw, 64px); border-radius: 999px; background-size: cover; background-position: center; box-shadow: 0 0 0 2px rgba(255,255,255,.12); }
.mf-name { font-size: clamp(24px, min(2.6cqw, 5cqh), 44px); font-weight: 600; letter-spacing: -0.03em; }
.mf-contract { position: absolute; left: 5%; top: 14%; margin: 0; transform-origin: left top; font-size: clamp(44px, min(6cqw, 11cqh), 104px); z-index: 3; }
.mf-region { position: absolute; top: ${R.top}%; height: ${R.height}%; }
.mf-svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.mf-lab { position: absolute; left: calc(${(NODE_X + NODE_W) / VW * 100}% + 14px); transform: translateY(-50%); border: 0; background: transparent; padding: 0; color: inherit; font: inherit;
  display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; white-space: nowrap; }
.mf-amt { font-size: clamp(18px, min(1.7cqw, 3.4cqh), 30px); }
.mf-amt[data-key="profit"] { color: #e87836; } .mf-amt[data-key="idle"] { color: #ff6b61; }
.mf-cause { left: 3%; top: 17%; width: 25%; height: 75%; }
.mf-window { position: absolute; left: 40%; top: 27%; width: 55%; height: 62%; border-radius: 18px; background-size: cover; background-position: center; box-shadow: 0 0 0 1px rgba(255,255,255,.08); }
.mf-lens { position: absolute; left: 64%; top: 44%; width: 31%; display: flex; flex-direction: column; gap: 14px; z-index: 3; }
.mf-lens-n { margin: 0; font-size: clamp(44px, min(5.6cqw, 10.5cqh), 96px); }
.mf-lens-n[data-tone="accent"] { color: #e87836; } .mf-lens-n[data-tone="risk"] { color: #ff6b61; }
.mf-lens-bar { position: relative; height: clamp(40px, 7cqh, 64px); border-radius: 12px; background: rgba(255,255,255,.04); box-shadow: inset 0 0 0 1px rgba(255,255,255,.1); }
.mf-lens-floor { position: absolute; top: -10px; bottom: -10px; width: 0; border-left: 2px dashed rgba(245,245,247,.85); }
.mf-lens-floor-t { position: absolute; top: calc(100% + 8px); left: 0; transform: translateX(-60%); white-space: nowrap; font-size: clamp(14px, 1.1cqw, 17px); color: #d1d1d6; }
.mf-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 34px; }
.mf-tab { font: inherit; font-size: 15px; padding: 8px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,.14); background: transparent; color: #c7c7cc; cursor: pointer; }
.mf-tab[aria-selected="true"] { background: rgba(204,85,0,.18); border-color: #cc5500; color: #fff; }
.mf-tab[data-below="true"][aria-selected="true"] { background: rgba(255,69,58,.14); border-color: #ff453a; }
.mf-tab:focus-visible { outline: 2px solid #e87836; outline-offset: 2px; }
.mf-callout { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.mf-callout line { stroke: rgba(232,120,54,.45); stroke-width: 1; vector-effect: non-scaling-stroke; stroke-dasharray: 3 4; }
.mf-dock { left: 62%; top: 27%; width: 34%; }
`);
