/**
 * Money canvas — moments: the one focused composition each beat brings onto the stage (beside whatever stays from the
 * last beat). Editorial scale, no cards-in-cards; every amount comes from the story.
 *   dates     the late delivery as three big dates over the crew close-up; the day the crew can't work in red.
 *   options   every way forward placed on a time axis by WHEN it arrives, against the crew's day — so "why waiting
 *             costs money" is visible; each shows what you'd keep vs your minimum, the crew impact and whether it is
 *             confirmed. The one Tim is talking about is in focus; the owner can pick any.
 *   decide    the recommended way forward, what it's worth, what still has to be confirmed, the record, the actions.
 *   drift     losing: a waterfall from what you expected when you signed to now, one recorded cause per step.
 *   control   losing: the costs as one band against what the job pays — locked in vs still yours to control.
 *   recover   losing: the ways back as a ladder from the loss, easiest first, each with who has to agree.
 *   watch     healthy: what's still to spend, by category (the part still in your hands).
 *   answer    a question about a category: its total, how much is paid / agreed / still to spend, its biggest lines.
 */
import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MONEY, moneyStoryCopy, scheduleCopy, usd } from '../../copy';
import { CrewGlyphs, Amount, fade, move, optionBeatIndex, scopeMoney, type InspectTarget } from '../parts.web';
import type { MoneyStory } from '../story';
import type { Moment, Shot } from './compose';
import { followUp, statusLine, waitingLine, type MoneySession } from '../timSync';
import { GlowingShadow } from '@/components/ui/GlowingShadow.web';
import { ProgressiveFluxLoader } from '@/components/ui/ProgressiveFluxLoader.web';

type Props = {
  story: MoneyStory; shot: Shot; reduce: boolean; onPick: (i: number) => void; onInspect: (t: InspectTarget) => void; onAction: (a: 'check' | 'keep' | 'ask') => void; notice: string | null;
  /** Tim sync: the owner's decision, the follow-up it started, and how the owner answers (explicit only). */
  session: MoneySession; onDecision: (o: 'approve' | 'reject' | 'defer' | 'reconsider') => void;
  /** Extra seconds the moment waits before entering (0 by default: scene cuts reveal it — cuts.web.tsx). */
  hold?: number;
};

const weekday = (iso: string, tz: string) => new Date(iso).toLocaleDateString('en-US', { weekday: 'short', timeZone: tz });
const dayNum = (iso: string, tz: string) => new Date(iso).toLocaleDateString('en-US', { day: 'numeric', timeZone: tz });
const ymd = (iso: string, tz: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: tz });

export function MomentLayer(p: Props) {
  const m: Moment = p.shot.moment;
  return (
    // One moment on stage at a time: the last one leaves before the next arrives (no crossfaded clutter).
    <AnimatePresence mode="wait">
      {m !== 'none' && (
        <motion.div key={m} className="mm" data-moment={m} data-nophoto={p.shot.photo.mode === 'off'} initial={p.reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={p.reduce ? undefined : { opacity: 0, transition: { duration: 0.1 } }} transition={fade(p.reduce, 0.45 + (p.hold ?? 0))}>
          {m === 'dates' && <Dates {...p} />}
          {m === 'options' && <Options {...p} />}
          {m === 'decide' && <Decide {...p} />}
          {m === 'drift' && <Drift {...p} />}
          {m === 'control' && <Control {...p} />}
          {m === 'recover' && <Recover {...p} />}
          {m === 'watch' && <Watch {...p} />}
          {m === 'answer' && <Answer {...p} />}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Dates({ story, reduce, onInspect }: Props) {
  const p = story.problem;
  if (!p) return null;
  const days = [
    { iso: p.plannedIso, label: scheduleCopy.wasDue(p.material), risk: false },
    { iso: p.needIso, label: scheduleCopy.workDay(p.crew), risk: true },
    { iso: p.arrivesIso, label: scheduleCopy.arrives(p.material), risk: false },
  ];
  return (
    <div className="mm-dates">
      {days.map((d, i) => (
        <motion.div key={d.label} className="mm-day" data-risk={d.risk} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={move(reduce, 0.5 + i * 0.12)}>
          <span className="mm-day-w">{weekday(d.iso, story.tz)}</span>
          <span className="mm-day-n mny-num">{dayNum(d.iso, story.tz)}</span>
          <span className="mm-day-l">{d.label}</span>
          {d.risk && (
            <button type="button" className="mm-crew mny-hit" onClick={() => onInspect({ kind: 'problem' })} aria-label={p.costLine.text}>
              <CrewGlyphs workers={p.workers} tone="risk" label={p.costLine.text} />
            </button>
          )}
        </motion.div>
      ))}
    </div>
  );
}

function Options({ story, shot, reduce, onPick, onInspect }: Props) {
  const p = story.problem;
  if (!p) return null;
  const dates = [p.needIso, ...story.options.map((o) => o.arrivesIso)].map((d) => ymd(d, story.tz)).sort();
  const first = new Date(`${dates[0]}T12:00:00Z`).getTime() - 86_400_000;
  const last = new Date(`${dates[dates.length - 1]}T12:00:00Z`).getTime() + 86_400_000;
  const days: string[] = [];
  for (let t = first; t <= last; t += 86_400_000) days.push(new Date(t).toISOString().slice(0, 10));
  const xOf = (iso: string) => 6 + ((days.indexOf(ymd(iso, story.tz)) + 0.5) / days.length) * 88;
  const focus = shot.beat.optionId;
  const need = ymd(p.needIso, story.tz);
  return (
    <div className="mm-opts">
      <span className="mm-axis" />
      {days.map((d) => (
        <span key={d} className="mm-tick" data-need={d === need} style={{ left: `${6 + ((days.indexOf(d) + 0.5) / days.length) * 88}%` }}>
          {new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })}
        </span>
      ))}
      <span className="mm-need" style={{ left: `${xOf(p.needIso)}%` }}><i>{scheduleCopy.workDay(p.crew)}</i></span>
      {/* A soft spotlight glides along the timeline to the option Tim is talking about. */}
      {focus && (() => { const fo = story.options.find((o) => o.id === focus); return fo ? (
        <motion.span className="mm-spot" data-below={fo.belowFloor} initial={false} animate={{ left: `${xOf(fo.arrivesIso)}%` }} transition={reduce ? { duration: 0 } : { duration: 0.9, ease: [0.65, 0, 0.35, 1] }} aria-hidden="true" />
      ) : null; })()}
      {story.options.map((o) => {
        const on = o.id === focus;
        const diff = story.floorCents !== null ? o.profitCents - story.floorCents : null;
        return (
          <motion.button key={o.id} type="button" className="mm-opt mny-hit" data-on={on} data-below={o.belowFloor} data-rec={o.recommended}
            style={{ left: `${xOf(o.arrivesIso)}%` }} initial={false} animate={{ opacity: on ? 1 : 0.42, y: on ? 0 : 6 }} transition={move(reduce)}
            onClick={() => (on ? onInspect({ kind: 'option', option: o }) : onPick(optionBeatIndex(story, o.id)))} aria-label={o.line}>
            {/* In focus: what you'd keep and how it sits against your minimum. Out of focus: just the name and the amount. */}
            {on && o.kind === 'switch' && !o.confirmed && <span className="mm-badge" data-kind="unconfirmed">{moneyStoryCopy.notConfirmedBadge}</span>}
            <span className="mm-opt-t">{o.kind === 'wait' ? 'Wait for your order' : o.supplier}</span>
            <span className="mm-opt-n mny-num"><Amount cents={o.profitCents} reduce={reduce} /></span>
            {on && diff !== null && <span className="mm-opt-s" data-tone={diff < 0 ? 'risk' : undefined}>{moneyStoryCopy.vsMinimum(diff)}</span>}
            <span className="mm-stem" />
          </motion.button>
        );
      })}
    </div>
  );
}

function DecisionPanel({ story, reduce, onAction, session, onDecision }: Props) {
  const d = story.decision;
  if (!d) return null;
  const state = session.decision;
  const steps = followUp(story);
  const status = statusLine(story, session, story.demo);
  const waiting = waitingLine(story, session);
  return (
    <div className="mm-decide" data-state={state}>
      {/* The approved choice settles in one burnt-orange glow (Glowing Shadow, 21st.dev #5655) — once, no pulse. */}
      <GlowingShadow active={state === 'approved'} radius={18}>
        <p className="mm-decide-n mny-num"><span>+</span><Amount cents={d.gainCents} from={0} reduce={reduce} delay={0.6} /></p>
      </GlowingShadow>
      {d.kind === 'recover' && <p className="mm-decide-t">{d.title}</p>}
      <AnimatePresence mode="wait" initial={false}>
        {state === 'pending' ? (
          <motion.div key="ask" className="mm-decide-body" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduce ? undefined : { opacity: 0, transition: { duration: 0.2 } }} transition={fade(reduce)}>
            {d.unconfirmed && <p className="mm-decide-q"><span className="mm-badge" data-kind="unconfirmed">{moneyStoryCopy.notConfirmedBadge}</span>{d.unconfirmed}</p>}
            {d.evidence && <p className="mm-decide-e">“{d.evidence.claim}” {d.evidence.asOf ? moneyStoryCopy.recordAsOf(d.evidence.asOf, story.tz) : ''}</p>}
            <div className="mm-decide-act">
              <button type="button" className="mny-btn" data-variant="primary" onClick={() => onDecision('approve')}>{d.primary}</button>
              <button type="button" className="mny-btn" data-variant="ghost" onClick={() => onDecision(d.kind === 'switch' ? 'reject' : 'defer')}>{d.secondary}</button>
              <button type="button" className="mny-btn" data-variant="quiet" onClick={() => onAction('ask')}>{moneyStoryCopy.askTim}</button>
            </div>
          </motion.div>
        ) : (
          <motion.div key={state} className="mm-decide-body" role="status" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0, transition: { duration: 0.2 } }} transition={fade(reduce, 0.15)}>
            <p className="mm-decide-s">{status}</p>
            {state === 'approved' && steps.length > 0 && (
              // Progressive Flux Loader (21st.dev #14831): only the real follow-up steps; never a percentage, never "done".
              <ProgressiveFluxLoader phases={steps} current={session.workStep} label={moneyStoryCopy.followUpTitle(story.demo)} />
            )}
            {waiting && <p className="mm-decide-q">{waiting}</p>}
            <div className="mm-decide-act">
              <button type="button" className="mny-btn" data-variant="quiet" onClick={() => onDecision('reconsider')}>{moneyStoryCopy.changeAnswer}</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
const Decide = DecisionPanel;

function Drift({ story, reduce, onInspect }: Props) {
  const d = story.drift;
  if (!d) return null;
  const floor = story.floorCents ?? 0;
  const hi = Math.max(d.signedProfitCents, floor, 0) * 1.1;
  const lo = Math.min(d.currentProfitCents, 0) * 1.18;
  const y = (v: number) => ((hi - v) / (hi - lo)) * 100;
  const cols = d.drivers.length + 2;
  const cx = (i: number) => ((i + 0.5) / cols) * 100;
  const w = (100 / cols) * 0.56;
  let run = d.signedProfitCents;
  const steps = d.drivers.map((dr) => { const from = run; run -= dr.deltaCents; return { ...dr, from, to: run }; });
  return (
    <div className="mm-drift">
      <div className="mm-plot">
        <span className="mm-zero" style={{ top: `${y(0)}%` }}><i>{moneyStoryCopy.breakEven}</i></span>
        {story.floorCents !== null && <span className="mm-floor" style={{ top: `${y(floor)}%` }}><i>{moneyStoryCopy.tickMinimum} {usd(floor)}</i></span>}
        <motion.span className="mm-bar" data-tone="accent" initial={reduce ? false : { height: '0%', top: `${y(0)}%` }} animate={{ top: `${y(d.signedProfitCents)}%`, height: `${y(0) - y(d.signedProfitCents)}%` }} transition={move(reduce, 0.3)} style={{ left: `${cx(0) - w / 2}%`, width: `${w}%` }} />
        <span className="mm-amt mny-num" data-tone="accent" style={{ left: `${cx(0)}%`, top: `${y(d.signedProfitCents)}%` }}>{usd(d.signedProfitCents)}</span>
        {/* Each cause DROPS into place (AnimatedFall gravity), one after another — the money falling out of the job. They
            fall INSIDE the chart (it clips them), so nothing ever drops through Tim's words above it. */}
        <div className="mm-fall">
          {steps.map((s, i) => (
            <motion.button key={i} type="button" className="mm-bar mny-hit" data-tone="risk" aria-label={s.label} initial={reduce ? false : { opacity: 0, y: -220 }} animate={{ opacity: 1, y: 0 }}
              transition={reduce ? { duration: 0 } : { y: { duration: 0.62, ease: [0.55, 0, 1, 0.45], delay: 0.7 + i * 0.34 }, opacity: { duration: 0.15, delay: 0.7 + i * 0.34 } }}
              style={{ left: `${cx(i + 1) - w / 2}%`, width: `${w}%`, top: `${y(s.from)}%`, height: `${y(s.to) - y(s.from)}%` }}
              onClick={() => onInspect({ kind: 'record', title: s.label, cents: -s.deltaCents, line: s.label + '.', evidence: s.evidence })} />
          ))}
        </div>
        {steps.map((s, i) => (
          <React.Fragment key={i}>
            <span className="mm-link" style={{ left: `${cx(i) + w / 2}%`, width: `${cx(i + 1) - cx(i) - w}%`, top: `${y(s.from)}%` }} />
            <motion.span className="mm-amt mny-num" data-tone="risk" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade(reduce, 1.25 + i * 0.34)} style={{ left: `${cx(i + 1)}%`, top: `${y(s.from)}%` }}>−{usd(s.deltaCents)}</motion.span>
          </React.Fragment>
        ))}
        <span className="mm-link" style={{ left: `${cx(cols - 2) + w / 2}%`, width: `${cx(cols - 1) - cx(cols - 2) - w}%`, top: `${y(d.currentProfitCents)}%` }} />
        <motion.span className="mm-bar" data-tone="loss" initial={reduce ? false : { height: '0%', top: `${y(0)}%` }} animate={{ top: `${y(0)}%`, height: `${y(d.currentProfitCents) - y(0)}%` }} transition={move(reduce, 0.9 + steps.length * 0.34)} style={{ left: `${cx(cols - 1) - w / 2}%`, width: `${w}%` }} />
      </div>
      <div className="mm-caps">
        <span style={{ left: `${cx(0)}%` }}>{moneyStoryCopy.whenSigned}</span>
        {steps.map((s, i) => <span key={i} style={{ left: `${cx(i + 1)}%` }}>{s.label}</span>)}
        <span style={{ left: `${cx(cols - 1)}%` }} data-strong="true">{moneyStoryCopy.now}<b className="mny-num mm-now">−{usd(-d.currentProfitCents)}</b></span>
      </div>
    </div>
  );
}

function Control({ story, reduce, onInspect }: Props) {
  const paid = story.pieces.find((p) => p.kind === 'spent');
  const agreed = story.pieces.find((p) => p.kind === 'committed');
  const still = story.pieces.find((p) => p.kind === 'remaining');
  const total = story.costCents;
  const pct = (c: number) => `${(c / total) * 100}%`;
  const segs = [paid, agreed, still].filter((s): s is NonNullable<typeof s> => !!s);
  let at = 0;
  const contractAt = (story.contractCents / total) * 100;
  return (
    <div className="mm-control">
      <div className="mm-band">
        {segs.map((s, i) => {
          const left = at; at += s.cents;
          return (
            <motion.button key={s.kind} type="button" className="mny-fill mny-hit mm-seg" data-basis={s.basis} data-control={s.kind === 'remaining'} aria-label={s.sentence}
              initial={reduce ? false : { opacity: 0, scaleX: 0 }} animate={{ opacity: 1, scaleX: 1 }} transition={move(reduce, 0.3 + i * 0.15)}
              style={{ left: pct(left), width: pct(s.cents), transformOrigin: 'left' }} onClick={() => onInspect({ kind: 'piece', piece: s })}>
              <span className="mm-seg-h"><i>{s.label}</i><b className="mny-num">{usd(s.cents)}</b></span>
            </motion.button>
          );
        })}
        {story.contractCents < total && (
          <>
            {/* The part of the costs the job doesn't pay for: the loss, on the band itself. */}
            {/* What the job pays drops in as a hard line; the costs past it CRACK off in red (a short jolt). */}
            <motion.span className="mm-over" initial={reduce ? false : { opacity: 0, x: 0 }} animate={{ opacity: 1, x: reduce ? 0 : [0, 0, 7, -5, 3, 0] }}
              transition={reduce ? { duration: 0 } : { opacity: { duration: 0.2, delay: 1.35 }, x: { duration: 0.6, delay: 1.35, times: [0, 0.1, 0.3, 0.55, 0.8, 1] } }} style={{ left: `${contractAt}%`, width: `${100 - contractAt}%` }}>
              <i>{moneyStoryCopy.overTag(usd(total - story.contractCents))}</i>
            </motion.span>
            <motion.span className="mm-contract" initial={reduce ? false : { scaleY: 0, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }} transition={reduce ? { duration: 0 } : { duration: 0.45, ease: [0.55, 0, 1, 0.45], delay: 1.0 }}
              style={{ left: `${contractAt}%`, transformOrigin: 'top' }}><i>{moneyStoryCopy.paysTag(usd(story.contractCents))}</i></motion.span>
          </>
        )}
      </div>
      <div className="mm-brackets">
        <span className="mm-bracket" style={{ left: 0, width: pct((paid?.cents ?? 0) + (agreed?.cents ?? 0)) }}><i>{moneyStoryCopy.lockedIn}</i><b className="mny-num">{usd((paid?.cents ?? 0) + (agreed?.cents ?? 0))}</b></span>
        {still && (
          <span className="mm-bracket" data-tone="accent" style={{ left: pct((paid?.cents ?? 0) + (agreed?.cents ?? 0)), width: pct(still.cents) }}>
            <i>{moneyStoryCopy.yoursToControl}</i><b className="mny-num">{usd(still.cents)}</b>
          </span>
        )}
      </div>
    </div>
  );
}

function Recover({ story, reduce, onInspect }: Props) {
  const r = story.recovery;
  if (!r) return null;
  const order = { you: 0, supplier: 1, customer: 2 } as const;
  const rows = [...r.options].sort((a, b) => order[a.needs] - order[b.needs]);
  const floor = story.floorCents ?? 0;
  const lo = Math.min(story.profitCents, 0) * 1.2;
  const hi = Math.max(floor, r.profitIfAllCents, 0) * 1.12;
  // Each way back reads as a row: what it is (and who has to say yes) on the left, the money it brings back on the
  // TRACK to the right. The break-even and minimum guides live only on the track, so no line ever runs through words.
  const TRACK = 40;
  const x = (v: number) => TRACK + ((v - lo) / (hi - lo)) * (100 - TRACK);
  let run = story.profitCents;
  const steps = rows.map((o) => { const from = run; run += o.deltaCents; return { ...o, from, to: run }; });
  return (
    <div className="mm-recover">
      <span className="mm-vline" style={{ left: `${x(0)}%` }}><i>{moneyStoryCopy.breakEven}</i></span>
      {story.floorCents !== null && <span className="mm-vline" data-kind="floor" style={{ left: `${x(floor)}%` }}><i>{moneyStoryCopy.tickMinimum} {usd(floor)}</i></span>}
      {steps.map((s, i) => (
        <motion.button key={s.id} type="button" className="mm-step mny-hit" style={{ top: `${i * 26}%` }} initial={reduce ? false : { opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}
          transition={move(reduce, 0.4 + i * 0.3)} onClick={() => onInspect({ kind: 'record', title: s.title, cents: s.deltaCents, line: s.detail, evidence: s.evidence })}>
          <span className="mm-step-t" style={{ width: `${TRACK - 4}%` }}><span className="mm-step-l">{s.title}</span><span className="mm-needs" data-needs={s.needs}>{moneyStoryCopy.needs[s.needs]}</span></span>
          <motion.span className="mm-step-bar" initial={reduce ? false : { width: '0%' }} animate={{ width: `${x(s.to) - x(s.from)}%` }}
            transition={reduce ? { duration: 0 } : { duration: 0.75, ease: [0.16, 1, 0.3, 1], delay: 0.7 + i * 0.45 }} style={{ left: `${x(s.from)}%` }} />
          <span className="mm-step-n mny-num" style={{ left: `${x(s.to)}%` }}>+{usd(s.deltaCents)}</span>
        </motion.button>
      ))}
      <span className="mm-end" data-tone="risk" style={{ left: `${x(story.profitCents)}%` }}><b className="mny-num">−{usd(-story.profitCents)}</b><i>{moneyStoryCopy.now}</i></span>
      <span className="mm-end" data-tone={r.profitIfAllCents >= 0 ? 'accent' : 'risk'} style={{ left: `${x(r.profitIfAllCents)}%` }}><b className="mny-num">{r.profitIfAllCents < 0 ? '−' : ''}{usd(Math.abs(r.profitIfAllCents))}</b><i>{moneyStoryCopy.ifAllTag}</i></span>
    </div>
  );
}

function Watch({ story, reduce }: Props) {
  const still = story.pieces.find((p) => p.kind === 'remaining');
  const cats = [...story.categories].filter((c) => c.remainingCents > 0).sort((a, b) => b.remainingCents - a.remainingCents);
  const max = Math.max(1, ...cats.map((c) => c.remainingCents));
  if (!still) return null;
  return (
    // Tim's line already says the total ("You still expect to spend $9,000…"), so the stage shows where it goes instead
    // of repeating the figure.
    <div className="mm-side">
      <p className="mm-side-k">{MONEY.stillToSpend}</p>
      <ul className="mm-bars">
        {cats.map((c, i) => (
          <li key={c.category}>
            <span className="mm-bars-l">{c.title}</span>
            <motion.span className="mny-fill mm-bars-b" data-basis="estimate" initial={reduce ? false : { width: '0%' }} animate={{ width: `${(c.remainingCents / max) * 100}%` }} transition={move(reduce, 0.6 + i * 0.1)} />
            <b className="mny-num">{usd(c.remainingCents)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Answer({ story, shot, reduce, onInspect }: Props) {
  const c = story.categories.find((x) => x.category === shot.beat.category);
  if (!c) return null;
  const max = Math.max(1, ...c.lines.map((l) => l.cents));
  const parts = [
    { k: 'actual', label: MONEY.spentSoFar, cents: c.actualCents }, { k: 'committed', label: MONEY.alreadyOrdered, cents: c.committedCents }, { k: 'estimate', label: MONEY.stillToSpend, cents: c.remainingCents },
  ].filter((p) => p.cents > 0);
  return (
    // Tim's line already names the category ("…on materials…"), so the panel starts with its total.
    <div className="mm-side">
      <p className="mm-side-n mny-num"><Amount cents={c.totalCents} from={0} reduce={reduce} delay={0.4} /></p>
      <div className="mm-mini">
        {parts.map((p) => <motion.span key={p.k} className="mny-fill" data-basis={p.k} initial={reduce ? false : { flexGrow: 0 }} animate={{ flexGrow: p.cents }} transition={move(reduce, 0.5)} />)}
      </div>
      <p className="mm-mini-l">{parts.map((p) => `${p.label} ${usd(p.cents)}`).join('   ')}</p>
      <ul className="mm-bars">
        {c.lines.slice(0, 3).map((l, i) => (
          <li key={l.label}>
            <button type="button" className="mm-bars-l mny-hit" onClick={() => onInspect({ kind: 'record', title: l.label, cents: l.cents, line: `${l.label}: ${usd(l.cents)} in this job's budget.`, evidence: null })}>{l.label}</button>
            <motion.span className="mny-fill mm-bars-b" data-basis="actual" initial={reduce ? false : { width: '0%' }} animate={{ width: `${(l.cents / max) * 100}%` }} transition={move(reduce, 0.6 + i * 0.1)} />
            <b className="mny-num">{usd(l.cents)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export const momentStyles = scopeMoney(`
.mm { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
.mm button, .mm .mm-decide { pointer-events: auto; }
.mm-badge { align-self: flex-start; font-size: 13px; font-weight: 600; letter-spacing: .02em; padding: 3px 9px; border-radius: 999px; color: #d1d1d6; box-shadow: inset 0 0 0 1px rgba(255,255,255,.22); }
.mm-badge:empty { display: none; }
.mm-badge[data-kind="unconfirmed"] { color: #f5c08f; box-shadow: inset 0 0 0 1px rgba(232,120,54,.55); border: 0; background: rgba(204,85,0,.08); }
/* The three days sit beside the crew, never on them: right column under Tim's line (or the left when there's no photo). */
.mm-dates { position: absolute; left: 56%; bottom: 9%; width: 39%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4%; }
.mm[data-nophoto="true"] .mm-dates { left: 5%; width: 50%; }
.mm-day { display: flex; flex-direction: column; gap: 4px; padding-top: 12px; border-top: 2px solid rgba(245,245,247,.6); }
.mm-day[data-risk="true"] { border-top-color: #ff453a; }
.mm-day-w { font-size: clamp(15px, 1.2cqw, 19px); color: #e5e5ea; }
.mm-day-n { font-size: clamp(54px, min(6.4cqw, 12cqh), 112px); }
.mm-day[data-risk="true"] .mm-day-n { color: #ff6b61; }
.mm-day-l { font-size: clamp(15px, 1.15cqw, 18px); color: #f5f5f7; line-height: 1.3; }
.mm-crew { margin-top: 8px; border: 0; background: transparent; padding: 0; align-self: flex-start; }
.mm-crew svg { width: 24px; height: 32px; }
.mm-opts { position: absolute; inset: 0; }
.mm-axis { position: absolute; left: 6%; right: 6%; top: 82%; height: 2px; background: rgba(245,245,247,.22); }
.mm-tick { position: absolute; top: calc(82% + 12px); transform: translateX(-50%); font-size: clamp(14px, 1.05cqw, 16px); color: #8e8e93; white-space: nowrap; }
.mm-tick[data-need="true"] { color: #ff8a82; font-weight: 600; }
.mm-need { position: absolute; top: 50%; height: 32%; width: 0; border-left: 2px dashed rgba(255,69,58,.7); }
.mm-need i { position: absolute; top: -26px; left: 0; transform: translateX(-50%); font-style: normal; font-size: clamp(14px, 1.05cqw, 16px); color: #ff8a82; white-space: nowrap; }
.mm-spot { position: absolute; bottom: 14%; width: 22%; height: 52%; transform: translateX(-30%); pointer-events: none; border-radius: 50%;
  background: radial-gradient(closest-side, rgba(204,85,0,.16), rgba(204,85,0,0)); }
.mm-spot[data-below="true"] { background: radial-gradient(closest-side, rgba(255,69,58,.12), rgba(255,69,58,0)); }
.mm-opt { position: absolute; bottom: 22%; width: 14%; display: flex; flex-direction: column; gap: 6px; text-align: left; border: 0; background: transparent; padding: 0 0 18px 14px; color: #f5f5f7; font: inherit; border-left: 2px solid rgba(245,245,247,.25); }
.mm-opt[data-on="true"] { border-left-color: #e87836; }
.mm-opt[data-on="true"][data-below="true"] { border-left-color: #ff453a; }
.mm-opt-t { font-size: clamp(16px, 1.3cqw, 21px); font-weight: 600; line-height: 1.2; }
.mm-opt-n { font-size: clamp(30px, min(3.2cqw, 6cqh), 56px); }
.mm-opt[data-on="true"] .mm-opt-n { color: #e87836; }
.mm-opt[data-on="true"][data-below="true"] .mm-opt-n { color: #ff6b61; }
.mm-opt-s { font-size: clamp(14px, 1.05cqw, 16px); color: #c7c7cc; line-height: 1.35; }
.mm-opt-s[data-tone="risk"] { color: #ff8a82; }
.mm-stem { position: absolute; left: -7px; bottom: -14px; width: 12px; height: 12px; border-radius: 99px; background: #636368; }
.mm-opt[data-on="true"] .mm-stem { background: #e87836; }
.mm-opt[data-on="true"][data-below="true"] .mm-stem { background: #ff453a; }
.mm-decide { position: absolute; left: 5%; top: 33%; width: 44%; display: flex; flex-direction: column; gap: 8px; }
/* Beside the material photo the decision builds up from the bottom, so a three-line headline never meets it. */
.mm[data-nophoto="false"] .mm-decide { width: 39%; top: auto; bottom: 8%; }
/* Once answered, Tim's follow-up takes the room: the gain steps down so the panel never climbs into the headline. */
.mm-decide:not([data-state="pending"]) .mm-decide-n { font-size: clamp(34px, min(3.8cqw, 7.5cqh), 64px); }
.mm-decide:not([data-state="pending"]) { gap: 6px; }
.mm-decide-t { margin: 2px 0 0; font-size: clamp(18px, 1.5cqw, 24px); font-weight: 600; color: #d1d1d6; }
.mm-decide-n { margin: 0; font-size: clamp(48px, min(6.2cqw, 12cqh), 108px); color: #e87836; line-height: 1; display: flex; align-items: baseline; }
.mm-decide-n > span:first-child { font-size: .55em; margin-right: 6px; }
.mm-decide-s { margin: 0; font-size: clamp(18px, 1.45cqw, 23px); color: #f5f5f7; line-height: 1.35; max-width: 34ch; }
.mm-decide-q { margin: 0; font-size: clamp(15px, 1.15cqw, 18px); color: #f5c08f; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.mm-decide-e { margin: 0; font-size: clamp(15px, 1.1cqw, 17px); color: #c7c7cc; line-height: 1.45; padding-left: 12px; border-left: 2px solid rgba(255,255,255,.2); max-width: 46ch; }
.mm-decide-act { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
.mm-notice { margin: 0; font-size: 15px; color: #e5e5ea; }
.mm-decide-body { display: flex; flex-direction: column; gap: 10px; }
.mm-decide .gls { align-self: flex-start; padding: 4px 14px 6px 6px; }
.mm-decide .pfl { max-width: 440px; margin: 0; text-align: left; }
.mm-drift { position: absolute; left: 6%; right: 6%; top: 47%; bottom: 4%; }
.mm-plot { position: absolute; left: 0; right: 0; top: 0; bottom: 22%; }
.mm-zero, .mm-floor { position: absolute; left: 0; right: 0; height: 0; border-top: 1.5px solid rgba(245,245,247,.35); }
.mm-floor { border-top: 1.5px dashed rgba(245,245,247,.7); }
.mm-zero i, .mm-floor i { position: absolute; right: 0; bottom: 4px; font-style: normal; font-size: clamp(14px, 1.05cqw, 16px); color: #a1a1a6; }
.mm-fall { position: absolute; inset: 0; overflow: hidden; }
.mm-bar { position: absolute; border: 0; padding: 0; border-radius: 6px; }
.mm-bar[data-tone="accent"] { background: #cc5500; }
.mm-bar[data-tone="risk"] { background: repeating-linear-gradient(135deg, #ff453a 0 7px, rgba(255,69,58,.6) 7px 13px); }
.mm-bar[data-tone="loss"] { background: #ff453a; }
.mm-link { position: absolute; height: 0; border-top: 1px dashed rgba(245,245,247,.35); }
.mm-amt { position: absolute; transform: translate(-50%, calc(-100% - 6px)); font-size: clamp(18px, min(1.7cqw, 3.4cqh), 30px); white-space: nowrap; }
.mm-amt[data-tone="accent"] { color: #e87836; } .mm-amt[data-tone="risk"] { color: #ff6b61; }
.mm-amt[data-big="true"] { transform: translate(-50%, 0); font-size: clamp(28px, min(3cqw, 6cqh), 52px); }
.mm-caps { position: absolute; left: 0; right: 0; bottom: 0; height: 22%; }
.mm-caps span { position: absolute; top: 8px; width: 12%; transform: translateX(-50%); text-align: center; font-size: clamp(14px, 1.05cqw, 16px); color: #c7c7cc; line-height: 1.3; }
.mm-caps span[data-strong="true"] { color: #f5f5f7; font-weight: 600; display: flex; flex-direction: column; align-items: center; gap: 2px; }
.mm-now { font-size: clamp(24px, min(2.6cqw, 5cqh), 44px); color: #ff6b61; }
.mm-control { position: absolute; left: 6%; right: 6%; top: 53%; bottom: 4%; }
.mm-band { position: relative; height: 20%; }
.mm-seg { position: absolute; top: 0; height: 100%; padding: 0; border: 0; border-radius: 8px; color: #f5f5f7; font: inherit; }
.mm-seg[data-control="true"] { box-shadow: 0 0 0 2px #e87836; }
.mm-seg-h { position: absolute; left: 0; bottom: calc(100% + 10px); display: flex; flex-direction: column; gap: 2px; text-align: left; white-space: nowrap; }
.mm-seg-h i { font-style: normal; font-size: clamp(14px, 1.05cqw, 17px); color: #c7c7cc; }
.mm-seg-h b { font-size: clamp(24px, min(2.4cqw, 4.6cqh), 42px); font-weight: 600; letter-spacing: -0.03em; }
.mm-contract { position: absolute; top: -14px; bottom: -14px; width: 0; border-left: 2px solid #f5f5f7; }
.mm-over { position: absolute; top: 0; height: 100%; border-radius: 0 8px 8px 0; background: repeating-linear-gradient(135deg, rgba(255,69,58,.85) 0 6px, rgba(255,69,58,.35) 6px 11px); pointer-events: none; }
/* Its own row under "What it pays", so the two never read as one run-on line. */
.mm-over i { position: absolute; right: 0; top: calc(100% + 44px); font-style: normal; font-size: clamp(14px, 1.05cqw, 16px); color: #ff8a82; white-space: nowrap; }
.mm-contract i { position: absolute; top: calc(100% + 6px); left: 0; transform: translateX(-100%); padding-right: 8px; font-style: normal; font-size: clamp(14px, 1.05cqw, 16px); color: #f5f5f7; white-space: nowrap; }
.mm-brackets { position: relative; margin-top: 76px; height: 40%; }
.mm-bracket { position: absolute; top: 0; padding-top: 12px; border-top: 2px solid rgba(245,245,247,.5); display: flex; flex-direction: column; gap: 2px; }
.mm-bracket[data-tone="accent"] { border-top-color: #e87836; }
.mm-bracket i { font-style: normal; font-size: clamp(15px, 1.15cqw, 18px); color: #d1d1d6; }
.mm-bracket b { font-size: clamp(26px, min(2.6cqw, 5cqh), 46px); font-weight: 600; letter-spacing: -0.03em; }
.mm-bracket[data-tone="accent"] b { color: #e87836; }
.mm-chips { display: flex; flex-direction: column; gap: 4px; margin-top: 10px; white-space: nowrap; }
.mm-chip { font-size: clamp(14px, 1.05cqw, 16px); color: #c7c7cc; }
.mm-bracket .mm-chip b { font-size: inherit; letter-spacing: 0; color: #f5f5f7; font-weight: 600; }
.mm-recover { position: absolute; left: 6%; right: 6%; top: 47%; bottom: 6%; }
.mm-vline { position: absolute; top: -2%; bottom: 18%; width: 0; border-left: 1.5px solid rgba(245,245,247,.35); }
.mm-vline[data-kind="floor"] { border-left: 1.5px dashed rgba(245,245,247,.75); }
.mm-vline i { position: absolute; bottom: -24px; left: 0; transform: translateX(-50%); white-space: nowrap; font-style: normal; font-size: clamp(14px, 1.05cqw, 16px); color: #a1a1a6; }
.mm-step { position: absolute; left: 0; right: 0; height: 22%; border: 0; background: transparent; padding: 0; color: inherit; font: inherit; text-align: left; }
/* The badge flows right after the last word (it never takes a line of its own). */
.mm-step-t { position: absolute; left: 0; top: 50%; transform: translateY(-50%); display: block; line-height: 1.35; }
.mm-step-l { font-size: clamp(15px, 1.2cqw, 19px); font-weight: 600; }
.mm-needs { display: inline-block; margin-left: 8px; vertical-align: 2px; line-height: 1.3; font-size: 13px; font-weight: 600; padding: 2px 8px; border-radius: 999px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.25); color: #d1d1d6; white-space: nowrap; }
.mm-needs[data-needs="customer"] { color: #f5c08f; box-shadow: inset 0 0 0 1px rgba(232,120,54,.55); }
.mm-step-bar { position: absolute; top: calc(50% - 7px); height: 14px; border-radius: 7px; background: #cc5500; }
.mm-step-n { position: absolute; top: 50%; transform: translate(12px, -50%); font-size: clamp(18px, 1.6cqw, 26px); color: #e87836; white-space: nowrap; }
.mm-end { position: absolute; bottom: 0; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 0; }
.mm-end b { font-size: clamp(26px, min(2.6cqw, 5cqh), 46px); font-weight: 600; letter-spacing: -0.03em; }
.mm-end i { font-style: normal; font-size: clamp(14px, 1.05cqw, 16px); color: #a1a1a6; }
.mm-end[data-tone="risk"] b { color: #ff6b61; } .mm-end[data-tone="accent"] b { color: #e87836; }
/* Beside a close-up the numbers build UP from the bottom, so they never run into Tim's line however long it is. */
.mm-side { position: absolute; left: 56%; bottom: 7%; width: 39%; display: flex; flex-direction: column; gap: 6px; }
.mm[data-nophoto="true"] .mm-side { bottom: auto; }
.mm[data-nophoto="true"] .mm-side { left: 52%; top: 16%; width: 42%; }
.mm-side-k { margin: 0; font-size: clamp(16px, 1.3cqw, 21px); color: #d1d1d6; }
.mm-side-n { margin: 0; font-size: clamp(48px, min(6cqw, 11.5cqh), 104px); line-height: 1; }
.mm-side-l { margin: 0; font-size: clamp(16px, 1.3cqw, 21px); color: #d1d1d6; }
.mm-mini { display: flex; gap: 3px; height: 14px; margin-top: 8px; }
.mm-mini .mny-fill { position: relative; border-radius: 4px; flex-basis: 0; }
.mm-mini-l { margin: 0; font-size: clamp(14px, 1.05cqw, 16px); color: #a1a1a6; white-space: pre; }
.mm-bars { list-style: none; margin: 14px 0 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.mm-bars li { display: grid; grid-template-columns: minmax(120px, 34%) 1fr auto; align-items: center; gap: 12px; }
.mm-bars-l { font-size: clamp(15px, 1.15cqw, 18px); color: #e5e5ea; text-align: left; border: 0; background: transparent; padding: 0; font-family: inherit; }
.mm-bars-b { position: relative; height: 14px; border-radius: 7px; }
.mm-bars b { font-size: clamp(17px, 1.35cqw, 22px); font-weight: 600; }
/* Short stages (the canvas can be 380–640 px tall): the same composition, tighter — details stay one tap away. */
@container scn (max-height: 620px) {
  .mm-opt { gap: 3px; padding-bottom: 14px; }
  .mm-opt-n { font-size: clamp(24px, 6cqh, 40px); }
  .mm-opt-s + .mm-opt-s { display: none; }
  .mm-need { top: 56%; height: 26%; }
  .mm-badge { font-size: 12px; padding: 2px 7px; }
  .mm-decide { top: 36%; gap: 5px; }
  .mm-decide-n { font-size: clamp(38px, 10cqh, 72px); }
  .mm-decide-e, .mm-decide-t { display: none; }
  .mm-day-n { font-size: clamp(40px, 11cqh, 80px); }
  .mm-bars { gap: 6px; margin-top: 6px; }
  .mm-bars li:nth-child(n+3) { display: none; }
  .mm[data-nophoto="false"] .mm-decide:not([data-state="pending"]) > :first-child { display: none; } /* the headline already says the gain */
}
@container scn (max-height: 520px) {
  .mm-decide { top: 29%; gap: 4px; }
  .mm-decide-body { gap: 6px; }
  .mm-decide-s { font-size: 15px; }
  .mm-side-n { font-size: clamp(34px, 10cqh, 60px); }
  .mm-chips { display: none; }
  .mm-control { top: 62%; }
  .mm-recover { top: 52%; }
  .mm-drift { top: 53%; }
  .mm-caps span:not([data-strong]) { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .mm-opt-t { font-size: 15px; }
  .mm-need i { display: none; }
  .mm-dates { bottom: 4%; }
  .mm-day { gap: 2px; padding-top: 8px; }
  .mm-day-n { font-size: clamp(32px, 8cqh, 56px); }
  .mm-crew { margin-top: 4px; }
  .mm-crew svg { width: 16px; height: 22px; }
  .mm-step-l { font-size: 14px; }
  .mm-needs { font-size: 11px; padding: 1px 6px; }
}
`);
