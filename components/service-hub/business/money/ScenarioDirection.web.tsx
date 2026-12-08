/**
 * Money direction D — SCENARIO (interactive profit intelligence). One DIAL holds the money the whole way through, and a
 * MAP of the options shows the trade-off at a glance: when each option arrives (across) against what the owner keeps
 * (up), with the owner's minimum and the crew's day drawn as lines — so "why" is visible: anything that lands after the
 * crew's day pays people to wait.
 *   job      the dial is the whole contract (Number Flow counts it up); the job's photo is a small identity mark.
 *   split    the ring opens into its pieces, each labelled where it sits on the ring.
 *   profit   the ring re-scales onto the profit (the costs fold away) with the minimum marked on it.
 *   problem  Radial Orbital (21st.dev #1820) turns through the cause; the wages break off the end of the profit.
 *   options  the map: every option at its delivery date and its profit; the dial follows the option in focus; the
 *            recommended one settles in Glowing Shadow (#5655). The owner can pick any option on the map.
 *   decide   the dial holds the recommended outcome; the decision dock takes the map's place.
 */
import React from 'react';
import { motion } from 'motion/react';
import { MONEY, moneyStoryCopy, ymdIn } from '../copy';
import { GlowingShadow } from '@/components/ui/GlowingShadow.web';
import { RadialOrbital } from '../presentations/RadialOrbital.web';
import { Amount, DecisionDock, Say, fade, move, optionBeatIndex, reached, scopeMoney, shortDay, type DirectionProps } from './parts.web';

const R = 40; const C = 2 * Math.PI * R; // ring in a 100×100 box
const DAY = 86_400_000;
const STROKE: Record<string, string> = { actual: '#626267', committed: 'url(#mx-stripes)', estimate: 'rgba(255,255,255,.16)', projection: '#cc5500', risk: '#ff453a' };

export function ScenarioDirection({ story, visuals, beat, beatIndex, photos, reduce, onPick, onInspect, onAction, notice }: DirectionProps) {
  const ch = beat.chapter;
  const photo = story.photoAssetId ? photos[story.photoAssetId] : undefined;
  const option = beat.optionId ? story.options.find((o) => o.id === beat.optionId) ?? null : null;
  const rec = story.recommendation ? story.options.find((o) => o.id === story.recommendation!.optionId) ?? null : null;
  const afterProblem = reached(story, beatIndex, 'problem') && !!story.problem;
  const shown = option ?? (ch === 'decide' ? rec : null);
  const profitNow = shown ? shown.profitCents : afterProblem ? story.problem!.profitAfterCents : story.profitCents;
  const total = Math.max(story.contractCents, story.costCents);
  const zoom = ch !== 'job' && ch !== 'split';
  const zoomMax = Math.max(story.profitCents, story.floorCents ?? 0, ...story.options.map((o) => o.profitCents), 1) * 1.18;
  const arc = (cents: number) => (cents / (zoom ? zoomMax : total)) * C * (zoom ? 0.86 : 1);

  // Ring segments: costs (fold away when zoomed) then profit, then the wages that break off it.
  let at = 0;
  const segs = [
    ...story.pieces.filter((p) => p.kind !== 'profit').map((p) => ({ key: p.kind, basis: p.basis as string, cents: p.cents, label: p.label, piece: p })),
    { key: 'profit', basis: 'projection', cents: Math.max(0, profitNow), label: MONEY.yourProfit, piece: story.pieces.find((p) => p.kind === 'profit') ?? null },
  ].map((s) => {
    const len = zoom && s.key !== 'profit' ? 0 : ch === 'job' ? 0 : arc(s.cents);
    const out = { ...s, len, start: at };
    at += len + (len > 0 && !zoom ? 0.6 : 0);
    return out;
  });
  const profitSeg = segs.find((s) => s.key === 'profit')!;
  const floorAt = story.floorCents !== null ? arc(story.floorCents) : null;
  const lost = ch === 'problem' && story.problem ? arc(story.problem.costCents) : 0;

  // The options map: x = delivery date, y = profit.
  const p = story.problem;
  const dates = p ? [p.needIso, ...story.options.map((o) => o.arrivesIso)].map((d) => Date.parse(`${ymdIn(d, story.tz)}T12:00:00Z`)) : [];
  const dMin = Math.min(...dates) - DAY; const dMax = Math.max(...dates) + DAY;
  const profits = [...story.options.map((o) => o.profitCents), story.floorCents ?? story.profitCents];
  const pMin = Math.min(...profits); const pMax = Math.max(...profits); const pad = Math.max(1, (pMax - pMin) * 0.35);
  const mx = (iso: string) => ((Date.parse(`${ymdIn(iso, story.tz)}T12:00:00Z`) - dMin) / Math.max(1, dMax - dMin)) * 100;
  const my = (cents: number) => 100 - ((cents - (pMin - pad)) / ((pMax + pad) - (pMin - pad))) * 100;
  const mapOn = ch === 'option' && story.options.length >= 2;

  return (
    <div className="mx">
      <div className="mx-id">
        {photo && <span className="mx-photo" style={{ backgroundImage: `url("${photo}")` }} aria-hidden="true" />}
        <span className="mx-name">{story.name}</span>
      </div>

      {/* The dial. */}
      <div className="mx-dial">
        <svg viewBox="0 0 100 100" className="mx-ring" aria-hidden="true">
          <defs>
            <pattern id="mx-stripes" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="3" height="3" fill="#3f3f44" /><rect width=".8" height="3" fill="rgba(255,255,255,.3)" />
            </pattern>
          </defs>
          <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="7" />
          <motion.circle cx="50" cy="50" r={R} fill="none" stroke="rgba(245,245,247,.85)" strokeWidth="7" strokeLinecap="round" initial={reduce ? false : { strokeDasharray: `0 ${C}` }}
            animate={{ strokeDasharray: ch === 'job' ? `${C} 0` : `0 ${C}`, opacity: ch === 'job' ? 1 : 0 }} transition={reduce ? { duration: 0 } : { duration: 1.2, ease: [0.65, 0, 0.35, 1], delay: 0.2 }} />
          {segs.map((s) => (
            <motion.circle key={s.key} cx="50" cy="50" r={R} fill="none" stroke={STROKE[s.basis]} strokeWidth={s.key === 'profit' && zoom ? 9 : 7} className="mx-seg"
              initial={false} animate={{ strokeDasharray: `${Math.max(0, s.len)} ${C}`, strokeDashoffset: -s.start }} transition={move(reduce, ch === 'split' ? 0.2 : 0)}
              onClick={() => s.piece && onInspect({ kind: 'piece', piece: s.piece })} />
          ))}
          {lost > 0 && !reduce && (
            <motion.circle cx="50" cy="50" r={R} fill="none" stroke="#ff453a" strokeWidth="9" initial={{ strokeDasharray: `${lost} ${C}`, strokeDashoffset: -profitSeg.len, opacity: 0 }}
              animate={{ opacity: [0, 1, 0], strokeDashoffset: [-profitSeg.len, -profitSeg.len, -profitSeg.len - 6] }} transition={{ duration: 2, times: [0, 0.35, 1], delay: 0.8 }} />
          )}
          {floorAt !== null && (() => {
            // The minimum, marked across the ring where it falls (angle 0 = 3 o'clock; the svg is turned so it reads from 12).
            const t = (floorAt / C) * 2 * Math.PI;
            const pt = (r: number) => ({ x: 50 + Math.cos(t) * r, y: 50 + Math.sin(t) * r });
            const a = pt(R - 7); const b = pt(R + 7);
            return <motion.line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#f5f5f7" strokeWidth="1.4" initial={false} animate={{ opacity: zoom && story.profitCents > 0 ? 1 : 0 }} transition={fade(reduce)} />;
          })()}
        </svg>
        <div className="mx-center">
          <span className="mx-center-n mny-num" data-tone={zoom ? (story.floorCents !== null && profitNow < story.floorCents ? 'risk' : 'accent') : undefined}>
            <Amount cents={ch === 'job' || ch === 'split' ? story.contractCents : profitNow} from={0} reduce={reduce} delay={ch === 'problem' ? 1.2 : 0.4} />
          </span>
          <span className="mx-center-t">{ch === 'job' || ch === 'split' ? moneyStoryCopy.dial.pays(story.completed) : shown && shown.kind === 'switch' ? moneyStoryCopy.dial.switchTo(shown.supplier) : shown ? moneyStoryCopy.dial.wait : afterProblem ? moneyStoryCopy.dial.crewWaits : MONEY.yourProfit}</span>
          {zoom && story.floorCents !== null && (
            <span className="mx-center-s">You wanted at least <Amount cents={story.floorCents} reduce={reduce} />.</span>
          )}
        </div>
        {/* Labels where each piece sits on the ring. */}
        {ch === 'split' && segs.filter((s) => s.len > 0).map((s) => {
          const mid = ((s.start + s.len / 2) / C) * 2 * Math.PI - Math.PI / 2;
          const x = 50 + Math.cos(mid) * 57; const y = 50 + Math.sin(mid) * 50;
          return (
            <motion.button key={s.key} type="button" className="mx-call mny-hit" data-side={x >= 50 ? 'r' : 'l'} style={{ left: `${x}%`, top: `${y}%` }}
              initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade(reduce, 0.7)} onClick={() => s.piece && onInspect({ kind: 'piece', piece: s.piece })}>
              <span className="mny-label">{s.label}</span><span className="mx-call-n mny-num" data-key={s.key}><Amount cents={s.cents} reduce={reduce} /></span>
            </motion.button>
          );
        })}
      </div>

      {/* The cause, turning in its orbit. */}
      {ch === 'problem' && visuals.cause && (
        <motion.div className="mny-region mx-orbit" initial={reduce ? false : { opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={fade(reduce, 0.2)}>
          <RadialOrbital v={visuals.cause} reduce={reduce} photos={photos} />
        </motion.div>
      )}

      {/* The options map: when it arrives × what you keep. */}
      {mapOn && p && (
        <motion.div className="mx-map" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade(reduce)} role="group" aria-label="Your options by delivery date and profit">
          <span className="mx-axis-y">What you&rsquo;d keep</span>
          <span className="mx-axis-x">When it arrives</span>
          {story.floorCents !== null && (
            <span className="mx-floor" style={{ top: `${my(story.floorCents)}%` }}><span>You wanted at least <Amount cents={story.floorCents} reduce={reduce} />.</span></span>
          )}
          <span className="mx-need" style={{ left: `${mx(p.needIso)}%` }}><span>{p.crew ?? 'Your crew'} {shortDay(p.needIso, story.tz).replace(/,.*/, '')}</span></span>
          {story.options.map((o) => {
            const on = o.id === option?.id;
            return (
              <motion.div key={o.id} className="mx-pt" data-on={on} data-below={o.belowFloor} initial={false}
                animate={{ left: `${mx(o.arrivesIso)}%`, top: `${my(o.profitCents)}%`, scale: on ? 1 : 0.86 }} transition={move(reduce)}>
                <GlowingShadow active={on && o.recommended} radius={999}>
                  <button type="button" className="mx-orb mny-hit" aria-label={o.line} onClick={() => (on ? onInspect({ kind: 'option', option: o }) : onPick(optionBeatIndex(story, o.id)))} />
                </GlowingShadow>
                <span className="mx-pt-t"><b>{o.kind === 'wait' ? 'Wait' : o.supplier}</b><span className="mny-num"><Amount cents={o.profitCents} reduce={reduce} /></span><small>{shortDay(o.arrivesIso, story.tz)}</small></span>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      <Say beat={beat} reduce={reduce} hideSupport={ch === 'decide'}
        place={ch === 'decide' ? { left: '56%', top: '6%', width: '38%' } : ch === 'problem' || mapOn ? { left: '56%', top: '60%', width: '38%' } : { left: '56%', top: '30%', width: '38%' }} />
      {ch === 'decide' && <DecisionDock story={story} reduce={reduce} onAction={onAction} notice={notice} className="mx-dock" />}
    </div>
  );
}

export const scenarioStyles = scopeMoney(`
.mx { position: absolute; inset: 0; background: radial-gradient(60% 70% at 26% 48%, #1d1d20 0%, #161618 70%); }
.mx-id { position: absolute; left: 5%; top: 6%; display: flex; align-items: center; gap: 12px; z-index: 3; }
.mx-photo { width: clamp(36px, 3.6cqw, 56px); height: clamp(36px, 3.6cqw, 56px); border-radius: 999px; background-size: cover; background-position: center; box-shadow: 0 0 0 2px rgba(255,255,255,.12); }
.mx-name { font-size: clamp(20px, min(2cqw, 4cqh), 32px); font-weight: 600; letter-spacing: -0.02em; }
.mx-dial { position: absolute; left: 9%; top: 19%; width: min(34cqw, 58cqh); aspect-ratio: 1; }
.mx-ring { position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-90deg); overflow: visible; }
.mx-seg { cursor: pointer; }
.mx-center { position: absolute; inset: 22%; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 6px; }
.mx-center-n { font-size: clamp(34px, min(4.6cqw, 8.6cqh), 80px); }
.mx-center-n[data-tone="accent"] { color: #e87836; } .mx-center-n[data-tone="risk"] { color: #ff6b61; }
.mx-center-t { font-size: clamp(15px, 1.2cqw, 19px); color: #d1d1d6; }
.mx-center-s { font-size: clamp(14px, 1cqw, 16px); color: #a1a1a6; }
.mx-call { position: absolute; transform: translate(-50%, -50%); border: 0; background: transparent; padding: 0; color: inherit; font: inherit; display: flex; flex-direction: column; gap: 2px; white-space: nowrap; }
.mx-call[data-side="r"] { transform: translate(0, -50%); align-items: flex-start; }
.mx-call[data-side="l"] { transform: translate(-100%, -50%); align-items: flex-end; }
.mx-call-n { font-size: clamp(18px, min(1.7cqw, 3.4cqh), 30px); }
.mx-call-n[data-key="profit"] { color: #e87836; }
.mx-orbit { left: 54%; top: 6%; width: 42%; height: 50%; }
.mx-map { position: absolute; left: 57%; top: 12%; width: 34%; height: 38%; border-left: 1px solid rgba(255,255,255,.16); border-bottom: 1px solid rgba(255,255,255,.16); }
.mx-axis-y { position: absolute; left: -12px; top: -28px; font-size: 14px; color: #8e8e93; }
.mx-axis-x { position: absolute; right: 0; bottom: -28px; font-size: 14px; color: #8e8e93; }
.mx-floor { position: absolute; left: 0; right: 0; height: 0; border-top: 1.5px dashed rgba(245,245,247,.7); }
.mx-floor > span { position: absolute; left: 8px; top: 6px; font-size: 14px; color: #c7c7cc; white-space: nowrap; }
.mx-need { position: absolute; top: 0; bottom: 0; width: 0; border-left: 1.5px solid rgba(255,69,58,.55); }
.mx-need > span { position: absolute; bottom: 6px; left: 6px; font-size: 14px; color: #ff8a82; white-space: nowrap; }
.mx-pt { position: absolute; width: 0; height: 0; }
.mx-pt .gls { position: absolute; left: -11px; top: -11px; width: 22px; height: 22px; }
.mx-orb { width: 22px; height: 22px; border-radius: 999px; border: 0; padding: 0; background: #636368; box-shadow: 0 0 0 4px rgba(22,22,24,.9); }
.mx-pt[data-on="true"] .mx-orb { background: #cc5500; }
.mx-pt[data-on="true"][data-below="true"] .mx-orb { background: #ff453a; }
.mx-pt-t { position: absolute; left: 18px; top: -12px; display: flex; flex-direction: column; gap: 1px; white-space: nowrap; font-size: 14px; color: #a1a1a6; }
.mx-pt-t b { font-weight: 600; color: #d1d1d6; font-size: 15px; }
.mx-pt-t .mny-num { font-size: clamp(17px, 1.4cqw, 24px); color: #c7c7cc; }
.mx-pt[data-on="true"] .mx-pt-t b { color: #fff; }
.mx-pt[data-on="true"] .mx-pt-t .mny-num { color: #e87836; }
.mx-pt[data-on="true"][data-below="true"] .mx-pt-t .mny-num { color: #ff6b61; }
.mx-dock { left: 56%; top: 26%; width: 36%; }
`);
