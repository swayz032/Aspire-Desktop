/**
 * Radial Orbital — "Explain causal links" (Intelligence Constellation), primary presentation for `cause-chain`.
 * Technique from "Radial Orbital Timeline" by @jatin-yadav05 (21st.dev #1820); look is Aspire's own.
 *
 * What was adapted (Magic Canvas V1.2 W5, component_dispositions.csv, ASPIRE_DESIGN_STANDARDS.md, HANDS_FREE_RULE.md):
 *   - Kept only the technique: steps placed around an orbit with a quiet centre, the orbit turning to bring the step in
 *     focus to the top (the original's "centre view on node"). Re-skinned to Aspire — stage greys, one hairline ring, a
 *     still hairline centre point, crisp hairline focus rings (no glow), one burnt-orange accent node (orange ring +
 *     #e87836 numeral, AA), Aspire type roles, 4/8 px rhythm.
 *   - HANDS-FREE, TIM-DRIVEN: nothing is clicked and nothing advances by itself. `beat` is Tim's gesture: beat 0 = the
 *     orbit turns into place (1.1 s) with step 1 shown; each next beat reveals the next cause (arc + node + row) and turns
 *     the orbit to it (420 ms); a final beat lands on the accent (the consequence) when it is not the last step. The pose
 *     is the pure function `orbitalPose(v, beat)`; a new `v` (another accent) re-targets the turn. Undefined beat = the
 *     settled pose with no motion. Settled, every title AND detail is readable in the ordered list — no expand/collapse.
 *   - The idle orbit, timers, pulses, energy meter, status badges and related-node pulses are gone. Edges are never
 *     invented: only step i → step i+1. Tailwind + shadcn (and @radix-ui/react-slot, cva) replaced by plain elements.
 */
import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { keepTogether } from '../copy';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';
import { EASE, STAGE, type BeatCount, type PresentationProps, type VisualOf } from './contract';

/** Orbit geometry in SVG user units (the map is square: viewBox 0 0 200 200). */
const VIEW = 200;
const CENTRE = 100;
const RADIUS = 76;
/** Node diameter = 15% of the map = 30 units; arcs stop this far from a node's centre. */
const NODE_GAP = 15 + 6;
/** How far short of its first pose the orbit starts on Tim's entrance beat (degrees). */
const SETTLE_DEG = 32;
const ENTRANCE_S = 1.1;
const BEAT_S = 0.42;
const REVEAL_S = 0.32;

const rad = (deg: number) => (deg * Math.PI) / 180;
const round = (n: number) => Number(n.toFixed(2));
const onOrbit = (deg: number) => ({ x: round(CENTRE + RADIUS * Math.cos(rad(deg))), y: round(CENTRE + RADIUS * Math.sin(rad(deg))) });
const gapDeg = (NODE_GAP / RADIUS) * (180 / Math.PI);

/** Steps sit evenly around the orbit, clockwise from 12 o'clock, in causal order. */
export function orbitAngles(count: number): number[] {
  return Array.from({ length: count }, (_, i) => -90 + (360 / count) * i);
}

const accentIndex = (v: VisualOf<'cause-chain'>) => Math.max(0, v.steps.findIndex((s) => s.accent));

/** One beat per step revealed, plus a last beat that lands on the accent when the accent is not the last step. */
export const radialOrbitalBeats: BeatCount<'cause-chain'> = (v) => {
  const n = v.steps.length;
  if (n === 0) return 0;
  return n + (accentIndex(v) === n - 1 ? 0 : 1);
};

export type OrbitalPose = { revealed: number; focus: number; rotate: number };

/** Tim's pose for a beat (pure). Undefined/too-high beat = settled: all steps revealed, focus on the accent. */
export function orbitalPose(v: VisualOf<'cause-chain'>, beat?: number): OrbitalPose {
  const n = v.steps.length;
  const last = Math.max(0, radialOrbitalBeats(v) - 1);
  const b = beat === undefined ? last : Math.max(0, Math.min(Math.floor(beat), last));
  const revealed = Math.min(b + 1, n);
  // Beats 0..n-1 focus the step just revealed; the extra last beat (accent not last) lands on the accent.
  const focus = b < n ? b : accentIndex(v);
  // Turn the orbit so the focused step sits at 12 o'clock.
  return { revealed, focus, rotate: n === 0 ? 0 : -(360 / n) * focus };
}

/** Clockwise arc from one node to the next (stopping short of both nodes). */
function arcPath(from: number, to: number): string {
  const s = onOrbit(from + gapDeg);
  const e = onOrbit(to - gapDeg);
  const large = to - from - 2 * gapDeg > 180 ? 1 : 0;
  return `M ${s.x} ${s.y} A ${RADIUS} ${RADIUS} 0 ${large} 1 ${e.x} ${e.y}`;
}

/** Chevron at the end of an arc, pointing along the orbit into the next node. */
function headPath(to: number): string {
  const end = to - gapDeg;
  const tip = onOrbit(end);
  const t = { x: -Math.sin(rad(end)), y: Math.cos(rad(end)) };
  const n = { x: Math.cos(rad(end)), y: Math.sin(rad(end)) };
  const back = 6;
  const wing = 4;
  const a = { x: round(tip.x - t.x * back + n.x * wing), y: round(tip.y - t.y * back + n.y * wing) };
  const b = { x: round(tip.x - t.x * back - n.x * wing), y: round(tip.y - t.y * back - n.y * wing) };
  return `M ${a.x} ${a.y} L ${tip.x} ${tip.y} L ${b.x} ${b.y}`;
}

export const radialOrbitalStyles = scopeToStage(`
.scn-orb { margin: 0; min-width: 0; container: scn-orb / inline-size; }
.scn-orb-cap { margin: 0 0 16px; color: ${STAGE.text3}; font-size: ${typeVar('label')}; line-height: 1.4; }
.scn-orb-body { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 32px; }
.scn-orb-map { position: relative; width: clamp(176px, 36cqi, 256px); aspect-ratio: 1; }
/* The quiet centre: one still hairline point — no orb, gradient or pulse. */
.scn-orb-core { position: absolute; left: 50%; top: 50%; width: 8px; height: 8px; margin: -4px 0 0 -4px; box-sizing: border-box; border-radius: 50%;
  border: 1px solid ${STAGE.hairStrong}; }
.scn-orb-spin { position: absolute; inset: 0; }
.scn-orb-svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.scn-orb-ring { fill: none; stroke: ${STAGE.hair}; stroke-width: 1; }
.scn-orb-arc, .scn-orb-head { fill: none; stroke: ${STAGE.muted}; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
.scn-orb-node { position: absolute; width: 15%; aspect-ratio: 1; margin: -7.5% 0 0 -7.5%; box-sizing: border-box; border-radius: 50%;
  display: grid; place-items: center; background: ${STAGE.bg}; border: 1px solid ${STAGE.hairStrong}; color: ${STAGE.text2};
  font-size: ${typeVar('label')}; font-weight: 600; line-height: 1; user-select: none;
  transition: box-shadow 200ms ease, border-color 200ms ease, color 200ms ease; }
/* Focus = a crisp second hairline ring (no halo or glow). Accent = 2px orange ring + #e87836 numeral (AA on the stage). */
.scn-orb-node[data-focus="true"] { border-color: ${STAGE.text}; color: ${STAGE.text}; box-shadow: 0 0 0 4px ${STAGE.bg}, 0 0 0 5px ${STAGE.hairStrong}; }
.scn-orb-node[data-accent="true"], .scn-orb-node[data-accent="true"][data-focus="true"] { border: 2px solid ${STAGE.accent}; color: ${STAGE.accentText}; }
.scn-orb-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; min-width: 0; }
.scn-orb-row { display: grid; grid-template-columns: 28px minmax(0, 1fr); column-gap: 12px; align-items: start; padding: 8px 16px;
  border-radius: 12px; transition: background-color 200ms ease, box-shadow 200ms ease; }
.scn-orb-row[data-focus="true"] { background: ${STAGE.glass}; box-shadow: inset 0 0 0 1px ${STAGE.hair}; }
.scn-orb-num { width: 28px; height: 28px; margin-top: calc((1.4 * ${typeVar('body')} - 28px) / 2); box-sizing: border-box; border-radius: 50%;
  display: grid; place-items: center; border: 1px solid ${STAGE.hairStrong}; color: ${STAGE.text3}; font-size: ${typeVar('label')};
  font-weight: 600; line-height: 1; }
.scn-orb-row[data-accent="true"] .scn-orb-num { border-color: ${STAGE.accent}; color: ${STAGE.accentText}; }
.scn-orb-text { min-width: 0; }
.scn-orb-t { margin: 0; color: ${STAGE.text}; font-size: ${typeVar('body')}; line-height: 1.4; text-wrap: pretty; }
.scn-orb-d { margin: 4px 0 0; color: ${STAGE.text3}; font-size: ${typeVar('support')}; line-height: 1.45; text-wrap: pretty; }
@container scn-orb (max-width: 460px) {
  .scn-orb-body { grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 16px; }
  .scn-orb-map { width: clamp(152px, 46cqi, 200px); }
  .scn-orb-list { width: 100%; }
}
@container scn (max-height: 720px) {
  .scn-orb-cap { margin-bottom: 12px; }
  .scn-orb-body { gap: 24px; }
  .scn-orb-map { width: clamp(160px, 32cqi, 216px); }
  .scn-orb-row { padding: 8px 12px; }
}
@container scn (max-height: 620px) {
  .scn-orb-map { width: clamp(152px, 28cqi, 184px); }
  .scn-orb-row { padding: 4px 12px; }
  .scn-orb-d { margin-top: 0; }
}
`);

export function RadialOrbital({ v, reduce, beat }: PresentationProps<'cause-chain'>) {
  const steps = v.steps;
  const pose = orbitalPose(v, beat);
  const angles = orbitAngles(steps.length);
  // Static use (no beat) and reduced motion: the pose at once, no motion. Otherwise Tim's entrance plays from the first
  // pose turned back by SETTLE_DEG, and every later pose change (a new beat or a new accent in `v`) is a 420 ms turn.
  const still = reduce || beat === undefined;
  const entered = useRef(false);
  useEffect(() => { entered.current = true; }, []);
  const turn = still ? { duration: 0 } : { duration: entered.current ? BEAT_S : ENTRANCE_S, ease: EASE };
  const fade = still ? { duration: 0 } : { duration: REVEAL_S, ease: EASE };
  const shown = (i: number) => i < pose.revealed;

  return (
    <figure className="scn-orb" data-presentation="orbital" data-revealed={pose.revealed} data-focus-key={steps[pose.focus]?.key}>
      <figcaption className="scn-orb-cap">{keepTogether(v.caption)}</figcaption>
      <div className="scn-orb-body">
        {/* The orbit mirrors the list (same numbers, same order); the list carries every fact for screen readers. */}
        <div className="scn-orb-map" aria-hidden="true">
          <div className="scn-orb-core" />
          <motion.div className="scn-orb-spin" initial={still ? false : { rotate: pose.rotate - SETTLE_DEG, opacity: 0 }}
            animate={{ rotate: pose.rotate, opacity: 1 }} transition={turn}>
            <svg className="scn-orb-svg" viewBox={`0 0 ${VIEW} ${VIEW}`} focusable="false">
              <circle className="scn-orb-ring" cx={CENTRE} cy={CENTRE} r={RADIUS} />
              {steps.slice(1).map((to, i) => (
                <motion.g key={`${steps[i].key}>${to.key}`} className="scn-orb-link" data-from={steps[i].key} data-to={to.key}
                  initial={still ? false : { opacity: 0 }} animate={{ opacity: shown(i + 1) ? 1 : 0 }} transition={fade}>
                  <path className="scn-orb-arc" d={arcPath(angles[i], angles[i + 1])} />
                  <path className="scn-orb-head" d={headPath(angles[i + 1])} />
                </motion.g>
              ))}
            </svg>
            {steps.map((s, i) => {
              const p = onOrbit(angles[i]);
              return (
                <motion.span key={s.key} className="scn-orb-node" data-key={s.key} data-accent={s.accent} data-focus={pose.focus === i}
                  style={{ left: `${(p.x / VIEW) * 100}%`, top: `${(p.y / VIEW) * 100}%` }}
                  initial={still ? false : { rotate: -(pose.rotate - SETTLE_DEG), opacity: 0 }}
                  animate={{ rotate: -pose.rotate, opacity: shown(i) ? 1 : 0 }}
                  transition={{ rotate: turn, opacity: fade }}>
                  {i + 1}
                </motion.span>
              );
            })}
          </motion.div>
        </div>
        <ol className="scn-orb-list">
          {steps.map((s, i) => (
            <motion.li key={s.key} className="scn-orb-row" data-key={s.key} data-accent={s.accent} data-focus={pose.focus === i}
              initial={still ? false : { opacity: 0 }} animate={{ opacity: shown(i) ? 1 : 0 }} transition={fade}>
              <span className="scn-orb-num" aria-hidden="true">{i + 1}</span>
              <div className="scn-orb-text">
                <p className="scn-orb-t">{keepTogether(s.title)}</p>
                <p className="scn-orb-d">{keepTogether(s.detail)}</p>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>
    </figure>
  );
}
