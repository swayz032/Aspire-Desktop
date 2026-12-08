/**
 * Money directions — shared rendering primitives (approved building blocks every direction composes; no direction
 * invents its own number, sentence or colour). Aspire identity: solid dark-grey stage, burnt orange for the owner's
 * profit, red only for money a problem takes away.
 *   - The four kinds of money always LOOK different (how sure the number is): paid = solid, agreed = striped,
 *     still to spend = dashed outline (an estimate), profit = burnt orange. "What if" outcomes carry a dashed edge.
 *   - Amounts are Number Flow (21st.dev #21513 Currency Counter) and can count up on entrance.
 *   - Tim's line is the largest text after the numbers (founder: no tiny explanatory type).
 */
import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, type Transition } from 'motion/react';
import { CurrencyCounter } from '@/components/ui/CurrencyCounter.web';
import { dayFull, moneyStoryCopy } from '../copy';
import { scopeToStage } from '../composition/scopeToStage';
import type { Beat, MoneyOption, MoneyPiece, MoneyStory } from './story';
import type { StoryVisuals } from './visuals';
import { RollingTitle } from '@/components/ui/titles/RollingTitle.web';

/** Slow-in/slow-out for anything the owner tracks; one stage ≈ 0.8 s (research: ~1 s simple stages). */
export const INOUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
export const STAGE_S = 0.8;
export const move = (reduce: boolean, delay = 0): Transition => (reduce ? { duration: 0 } : { duration: STAGE_S, ease: INOUT, delay });
export const fade = (reduce: boolean, delay = 0): Transition => (reduce ? { duration: 0 } : { duration: 0.5, ease: INOUT, delay });

export type InspectTarget = { kind: 'piece'; piece: MoneyPiece } | { kind: 'option'; option: MoneyOption } | { kind: 'problem' }
  | { kind: 'record'; title: string; cents: number | null; line: string; evidence: { claim: string; asOf: string } | null };

export type DirectionProps = {
  story: MoneyStory;
  /** Gated visual blocks the library components draw (cause, dates, option pair, records, before/after). */
  visuals: StoryVisuals;
  beat: Beat;
  beatIndex: number;
  photos: Record<string, string>;
  reduce: boolean;
  /** The owner (or Tim) jumps to a beat — e.g. picking an option. */
  onPick: (beatIndex: number) => void;
  onInspect: (t: InspectTarget) => void;
  onAction: (a: 'check' | 'keep' | 'ask') => void;
  notice: string | null;
};

/** Index of the option beat for an option id. */
export const optionBeatIndex = (story: MoneyStory, optionId: string) => story.beats.findIndex((b) => b.optionId === optionId);
export const chapterIndex = (story: MoneyStory, chapter: Beat['chapter']) => story.beats.findIndex((b) => b.chapter === chapter);
/** How far into the story a beat is, by chapter (so directions can say "from the profit beat on"). */
export const reached = (story: MoneyStory, beatIndex: number, chapter: Beat['chapter']) => {
  const i = chapterIndex(story, chapter);
  return i >= 0 && beatIndex >= i;
};

/** An amount that counts up from `from` when it first appears (and rolls whenever it changes). */
export function Amount({ cents, from, reduce, className, delay = 0 }: { cents: number; from?: number; reduce: boolean; className?: string; delay?: number }) {
  const [shown, setShown] = useState(reduce || from === undefined ? cents : from);
  useEffect(() => {
    if (reduce) { setShown(cents); return; }
    const id = window.setTimeout(() => setShown(cents), Math.max(30, delay * 1000));
    return () => window.clearTimeout(id);
  }, [cents, reduce, delay]);
  return <span className={className}><CurrencyCounter cents={shown} /></span>;
}

/** Tim's line for the current beat: the line, what it means, and the honest condition behind it. */
export function Say({ beat, reduce, place, hideSupport, hideCaveat, quietLine, rolling, hold = 0 }: { beat: Beat; reduce: boolean; place: React.CSSProperties; hideSupport?: boolean; hideCaveat?: boolean; quietLine?: boolean; rolling?: boolean; hold?: number }) {
  if (rolling) {
    // Rolling Title (Forge): the sentence itself rolls into the next one, letter by letter — one place on stage.
    // quietLine: the stage already shows this sentence as figures, so it is read (screen readers) but not drawn twice.
    // Same place → the sentence rolls into the next one. New place → the old words fade where they are and the new
    // ones appear at their place: words never travel across the stage through the visuals.
    const spot = `${place.left}|${place.top}|${place.width}`;
    return (
      <div className="mny-say">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={spot} className="mny-say-in" style={place} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, transition: { duration: 0.22 } }} transition={fade(reduce, 0.2 + hold * 0.85)}>
            {quietLine ? <p className="mny-sr" aria-live="polite">{beat.line}</p> : <p className="mny-line" aria-live="polite"><RollingTitle lines={[beat.line]} reduce={reduce} /></p>}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={beat.id} className="mny-say-more" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0, transition: { duration: 0.18 } }} transition={fade(reduce, 0.35)}>
                {beat.support && !hideSupport && <p className="mny-support">{beat.support}</p>}
                {beat.caveat && !hideCaveat && <p className="mny-caveat">{beat.caveat}</p>}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>
      </div>
    );
  }
  return (
    <div className="mny-say">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={beat.id} className="mny-say-in" style={place} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: -8 }} transition={fade(reduce, 0.15)}>
          <p className="mny-line" aria-live="polite">{beat.line}</p>
          {beat.support && !hideSupport && <p className="mny-support">{beat.support}</p>}
          {beat.caveat && <p className="mny-caveat">{beat.caveat}</p>}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** Chapters the owner can jump between (interrupts Tim in Guided mode). Options show as one chapter with steps. */
export function ChapterRail({ story, beatIndex, onJump }: { story: MoneyStory; beatIndex: number; onJump: (i: number) => void }) {
  const chapters: { chapter: Beat['chapter']; first: number; steps: number[] }[] = [];
  story.beats.forEach((b, i) => {
    const last = chapters[chapters.length - 1];
    if (last && last.chapter === b.chapter) last.steps.push(i);
    else chapters.push({ chapter: b.chapter, first: i, steps: [i] });
  });
  const current = story.beats[beatIndex]?.chapter;
  return (
    <nav className="mny-rail" aria-label="Money story chapters">
      {chapters.map((c) => (
        <div key={c.chapter} className="mny-rail-ch" data-on={c.chapter === current}>
          <button type="button" className="mny-rail-btn" aria-current={c.chapter === current ? 'step' : undefined} onClick={() => onJump(c.first)}>
            {moneyStoryCopy.chapters[c.chapter]}
          </button>
          {c.steps.length > 1 && (
            <span className="mny-rail-steps">
              {c.steps.map((s) => (
                <button key={s} type="button" className="mny-rail-dot" data-on={s === beatIndex} aria-label={story.beats[s].optionId ? story.options.find((o) => o.id === story.beats[s].optionId)?.title : `Step ${s + 1}`} onClick={() => onJump(s)} />
              ))}
            </span>
          )}
        </div>
      ))}
    </nav>
  );
}

/** What a number is and how sure it is; the record behind it; ask Tim. A functional sheet (the one allowed panel). */
export function InspectSheet({ story, target, reduce, onClose, onAsk }: { story: MoneyStory; target: InspectTarget | null; reduce: boolean; onClose: () => void; onAsk: () => void }) {
  return (
    <AnimatePresence>
      {target && (
        <motion.aside key={target.kind === 'piece' ? target.piece.kind : target.kind === 'option' ? target.option.id : target.kind === 'record' ? `r:${target.title}` : 'problem'} className="mny-sheet" role="dialog" aria-label="Details"
          initial={reduce ? false : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? undefined : { opacity: 0, x: 24 }} transition={fade(reduce)}>
          {target.kind === 'piece' && (
            <>
              <p className="mny-sheet-k"><span className="mny-swatch" data-basis={target.piece.basis} aria-hidden="true" />{target.piece.label}</p>
              <p className="mny-sheet-n"><CurrencyCounter cents={target.piece.cents} /></p>
              <p className="mny-sheet-t">{target.piece.sentence}</p>
              <p className="mny-sheet-s">{target.piece.about}</p>
              {story.asOf && <p className="mny-sheet-s">{moneyStoryCopy.budgetAsOf(story.asOf, story.tz)}</p>}
            </>
          )}
          {target.kind === 'option' && (
            <>
              <p className="mny-sheet-k">{target.option.title}</p>
              <p className="mny-sheet-n" data-tone={target.option.belowFloor ? 'risk' : target.option.recommended ? 'accent' : undefined}><CurrencyCounter cents={target.option.profitCents} /></p>
              <p className="mny-sheet-t">{target.option.line}</p>
              <p className="mny-sheet-s">{target.option.detail}</p>
              <p className="mny-sheet-s">{target.option.footnote}</p>
              {target.option.floorLine && <p className="mny-sheet-s">{target.option.floorLine}</p>}
              {target.option.kind === 'switch' && !target.option.confirmed && <p className="mny-sheet-s">{moneyStoryCopy.notConfirmed(target.option.supplier)}</p>}
              {target.option.evidence && <p className="mny-sheet-e">“{target.option.evidence.claim}” {target.option.evidence.asOf ? moneyStoryCopy.recordAsOf(target.option.evidence.asOf, story.tz) : ''}</p>}
            </>
          )}
          {target.kind === 'record' && (
            <>
              <p className="mny-sheet-k">{target.title}</p>
              {target.cents !== null && <p className="mny-sheet-n" data-tone={target.cents < 0 ? 'risk' : 'accent'}>{target.cents < 0 ? '−' : '+'}<CurrencyCounter cents={Math.abs(target.cents)} /></p>}
              <p className="mny-sheet-t">{target.line}</p>
              {target.evidence && <p className="mny-sheet-e">“{target.evidence.claim}” {target.evidence.asOf ? moneyStoryCopy.recordAsOf(target.evidence.asOf, story.tz) : ''}</p>}
            </>
          )}
          {target.kind === 'problem' && story.problem && (
            <>
              <p className="mny-sheet-k">{moneyStoryCopy.chapters.problem}</p>
              <p className="mny-sheet-n" data-tone="risk"><CurrencyCounter cents={story.problem.costCents} /></p>
              <p className="mny-sheet-t">{story.problem.headline}</p>
              <p className="mny-sheet-s">{story.problem.costLine.text}</p>
              {story.problem.evidence && <p className="mny-sheet-e">“{story.problem.evidence.claim}” {story.problem.evidence.asOf ? moneyStoryCopy.recordAsOf(story.problem.evidence.asOf, story.tz) : ''}</p>}
            </>
          )}
          <div className="mny-sheet-act">
            <button type="button" className="mny-btn" data-variant="ghost" onClick={onAsk}>{moneyStoryCopy.askTim}</button>
            <button type="button" className="mny-btn" data-variant="quiet" onClick={onClose}>Close</button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

/** The decision: the recommended way forward, its gain over waiting, what still has to be confirmed, and the next step. */
export function DecisionDock({ story, reduce, onAction, notice, className }: { story: MoneyStory; reduce: boolean; onAction: (a: 'check' | 'keep' | 'ask') => void; notice: string | null; className?: string }) {
  const rec = story.recommendation;
  const opt = rec ? story.options.find((o) => o.id === rec.optionId) : null;
  if (!rec || !opt) return null;
  return (
    <motion.section className={`mny-dock ${className ?? ''}`} aria-label="Decide" initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={fade(reduce, 0.2)}>
      <p className="mny-dock-k">{opt.title}</p>
      <p className="mny-dock-n"><span className="mny-plus">+</span><Amount cents={rec.gainCents} from={0} reduce={reduce} delay={0.5} /></p>
      {!opt.confirmed && <p className="mny-dock-s">{moneyStoryCopy.notConfirmed(opt.supplier)}</p>}
      {opt.evidence && <p className="mny-dock-e">“{opt.evidence.claim}” {opt.evidence.asOf ? moneyStoryCopy.recordAsOf(opt.evidence.asOf, story.tz) : ''}</p>}
      <div className="mny-dock-act">
        <button type="button" className="mny-btn" data-variant="primary" onClick={() => onAction('check')}>{rec.action}</button>
        <button type="button" className="mny-btn" data-variant="ghost" onClick={() => onAction('keep')}>{moneyStoryCopy.keepOrder}</button>
        <button type="button" className="mny-btn" data-variant="quiet" onClick={() => onAction('ask')}>{moneyStoryCopy.askTim}</button>
      </div>
      {notice && <p className="mny-dock-notice" role="status">{notice}</p>}
    </motion.section>
  );
}

/** The real job photo as a plate: never decoration — the directions decide when it carries context. */
export function PhotoPlate({ url, opacity, blur = 0, scale = 1, clip = 'inset(0% 0% 0% 0%)', reduce, origin = '60% 50%' }: {
  url: string | undefined; opacity: number; blur?: number; scale?: number; clip?: string; reduce: boolean; origin?: string;
}) {
  if (!url) return null;
  return (
    <motion.div className="mny-photo" aria-hidden="true" initial={false}
      animate={{ opacity, filter: `blur(${blur}px) saturate(${opacity > 0.5 ? 1 : 0.85})`, scale, clipPath: clip }}
      transition={reduce ? { duration: 0 } : { duration: 1.1, ease: INOUT }} style={{ backgroundImage: `url("${url}")`, transformOrigin: origin }} />
  );
}

/** People, drawn — "five people paid to wait" made concrete. */
export function CrewGlyphs({ workers, tone, label }: { workers: number; tone: 'quiet' | 'risk'; label: string }) {
  return (
    <span className="mny-crew" data-tone={tone} role="img" aria-label={label}>
      {Array.from({ length: Math.min(workers, 12) }, (_, i) => (
        <svg key={i} viewBox="0 0 24 32" width="22" height="30" aria-hidden="true">
          <circle cx="12" cy="7" r="5.2" fill="currentColor" />
          <path d="M3 31c0-7.2 4-12.5 9-12.5s9 5.3 9 12.5z" fill="currentColor" />
        </svg>
      ))}
    </span>
  );
}

export const shortDay = (iso: string, tz: string) => dayFull(iso, tz).replace(/^(\w{3})\w*,/, '$1,');

/** Every money selector lives under the canvas stage (`.scn`), like the scene components (contract rule). */
export const scopeMoney = (css: string): string => scopeToStage(css).replace(/(^|[{},]\s*)(\.m[a-z]{1,2}(?:-|\b))/gm, '$1.scn $2');

export const partsStyles = scopeMoney(`
.mny { position: absolute; inset: 0; overflow: hidden; background: #161618; color: #f5f5f7; }
.mny-photo { position: absolute; inset: 0; background-size: cover; background-position: center; will-change: opacity, transform, filter; }
.mny-scrim { position: absolute; inset: 0; pointer-events: none; }
.mny-fill { position: absolute; box-sizing: border-box; border-radius: 10px; transition: background-color .6s cubic-bezier(.65,0,.35,1); }
.mny-fill[data-basis="quiet"] { background-color: #48484d; }
.mny-fill[data-basis="actual"], .mny-swatch[data-basis="actual"] { background: #626267; }
.mny-fill[data-basis="committed"], .mny-swatch[data-basis="committed"] { background: repeating-linear-gradient(135deg, rgba(255,255,255,.26) 0 2px, rgba(255,255,255,0) 2px 9px), #3f3f44; }
.mny-fill[data-basis="estimate"], .mny-swatch[data-basis="estimate"] { background: rgba(255,255,255,.04); border: 1.5px dashed rgba(255,255,255,.5); }
.mny-fill[data-basis="projection"], .mny-swatch[data-basis="projection"] { background: #cc5500; }
.mny-fill[data-basis="risk"], .mny-swatch[data-basis="risk"] { background: #ff453a; }
.mny-fill[data-basis="premium"], .mny-swatch[data-basis="premium"] { background: #8a5a2b; }
.mny-fill[data-whatif="true"] { outline: 1.5px dashed rgba(255,255,255,.55); outline-offset: 3px; }
.mny-swatch { display: inline-block; width: 14px; height: 14px; border-radius: 4px; margin-right: 8px; vertical-align: -2px; box-sizing: border-box; }
.mny-num { font-weight: 600; letter-spacing: -0.035em; line-height: 1; font-variant-numeric: tabular-nums; white-space: nowrap; }
.mny-say { position: absolute; inset: 0; z-index: 4; pointer-events: none; }
.mny-say-in { position: absolute; display: flex; flex-direction: column; gap: 10px; pointer-events: auto; }
.mny-say-more { display: flex; flex-direction: column; gap: 10px; }
.mny-sr { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.mny-toast { position: absolute; z-index: 7; left: 50%; bottom: 70px; transform: translateX(-50%); margin: 0; padding: 10px 16px; border-radius: 12px; background: #222225; color: #e5e5ea; font-size: 15px; box-shadow: 0 0 0 1px rgba(255,255,255,.08); }
.mny-region { position: absolute; }
.mny-line { margin: 0; font-size: clamp(18px, min(2.05cqw, 5cqh), 34px); font-weight: 600; line-height: 1.22; letter-spacing: -0.015em; color: #f5f5f7; text-wrap: balance; }
.mny-support { margin: 0; font-size: clamp(15px, min(1.3cqw, 3.3cqh), 21px); line-height: 1.42; color: #d1d1d6; text-wrap: pretty; }
.mny-caveat { margin: 0; font-size: clamp(14px, min(1.02cqw, 2.8cqh), 16px); line-height: 1.45; color: #9a9aa0; text-wrap: pretty; }
.mny-label { font-size: clamp(14px, 1.05cqw, 17px); color: #c7c7cc; line-height: 1.3; }
.mny-rail { position: absolute; z-index: 6; left: 50%; bottom: 18px; transform: translateX(-50%); display: flex; gap: 4px; padding: 5px; border-radius: 999px;
  background: rgba(28,28,31,.86); box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); }
.mny-rail-ch { display: flex; align-items: center; gap: 2px; border-radius: 999px; }
.mny-rail-ch[data-on="true"] { background: rgba(255,255,255,.08); }
.mny-rail-btn { border: 0; background: transparent; color: #8e8e93; font: inherit; font-size: 14px; padding: 7px 12px; border-radius: 999px; cursor: pointer; white-space: nowrap; }
.mny-rail-ch[data-on="true"] .mny-rail-btn { color: #f5f5f7; }
.mny-rail-btn:hover { color: #e5e5ea; }
.mny-rail-steps { display: flex; gap: 5px; padding-right: 10px; }
.mny-rail-dot { width: 8px; height: 8px; padding: 0; border-radius: 99px; border: 0; background: rgba(255,255,255,.28); cursor: pointer; }
.mny-rail-dot[data-on="true"] { background: #e87836; }
.mny-rail-btn:focus-visible, .mny-rail-dot:focus-visible, .mny-btn:focus-visible, .mny-hit:focus-visible { outline: 2px solid #e87836; outline-offset: 2px; }
.mny-sheet { position: absolute; z-index: 7; top: 7%; right: 2.5%; width: min(380px, 32cqw); padding: 22px 22px 18px; border-radius: 20px;
  background: #222225; box-shadow: 0 0 0 1px rgba(255,255,255,.08), 0 24px 60px rgba(0,0,0,.45); display: flex; flex-direction: column; gap: 10px; }
.mny-sheet-k { margin: 0; font-size: 15px; color: #c7c7cc; display: flex; align-items: center; }
.mny-sheet-n { margin: 0; font-size: clamp(30px, 2.6cqw, 44px); font-weight: 600; letter-spacing: -0.03em; }
.mny-sheet-n[data-tone="accent"] { color: #e87836; } .mny-sheet-n[data-tone="risk"] { color: #ff6b61; }
.mny-sheet-t { margin: 0; font-size: 17px; line-height: 1.4; color: #f5f5f7; }
.mny-sheet-s { margin: 0; font-size: 15px; line-height: 1.45; color: #a1a1a6; }
.mny-sheet-e { margin: 0; font-size: 15px; line-height: 1.45; color: #c7c7cc; padding-left: 12px; border-left: 2px solid rgba(255,255,255,.18); }
.mny-sheet-act, .mny-dock-act { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
.mny-btn { font: inherit; font-size: 15px; font-weight: 600; border-radius: 999px; padding: 10px 16px; cursor: pointer; border: 1px solid transparent; }
.mny-btn[data-variant="primary"] { background: #cc5500; color: #fff; }
.mny-btn[data-variant="primary"]:hover { background: #d9620d; }
.mny-btn[data-variant="ghost"] { background: rgba(255,255,255,.06); color: #f5f5f7; border-color: rgba(255,255,255,.16); }
.mny-btn[data-variant="quiet"] { background: transparent; color: #a1a1a6; }
.mny-dock { position: absolute; z-index: 5; display: flex; flex-direction: column; gap: 10px; }
.mny-dock-k { margin: 0; font-size: clamp(16px, 1.3cqw, 20px); color: #c7c7cc; }
.mny-dock-n { margin: 0; font-size: clamp(48px, 5.4cqw, 96px); font-weight: 600; letter-spacing: -0.04em; color: #e87836; line-height: 1; display: flex; align-items: baseline; }
.mny-plus { font-size: .6em; margin-right: 4px; }
.mny-dock-t { margin: 0; font-size: clamp(20px, 1.8cqw, 30px); font-weight: 600; line-height: 1.25; letter-spacing: -0.01em; max-width: 26ch; }
.mny-dock-s { margin: 0; font-size: clamp(15px, 1.1cqw, 18px); color: #c7c7cc; line-height: 1.45; max-width: 46ch; }
.mny-dock-e { margin: 0; font-size: 15px; color: #a1a1a6; line-height: 1.45; max-width: 46ch; padding-left: 12px; border-left: 2px solid rgba(255,255,255,.18); }
.mny-dock-notice { margin: 4px 0 0; font-size: 15px; color: #e5e5ea; }
.mny-chip { position: absolute; z-index: 6; top: 18px; right: 20px; font-size: 14px; color: #a1a1a6; padding: 5px 11px; border-radius: 999px; box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
.mny-crew { display: inline-flex; gap: 6px; color: #8e8e93; }
.mny-crew[data-tone="risk"] { color: #ff6b61; }
.mny-hit { cursor: pointer; }
.mny-hit:hover { filter: brightness(1.12); }
`);
