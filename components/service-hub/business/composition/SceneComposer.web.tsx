/**
 * Scene Composer — the ONE renderer for gated composition plans (Visual Direction Kit V1.0). Design language from
 * the kit's positive references: breadcrumb + provenance pill, an orange eyebrow saying what kind of answer this is,
 * an answer-first headline, one hero number, one primary visual, the caveat always visible. Manual and guided
 * exploration render through here; it never decides content (the Director + gate do).
 * Primitives adapted from the 21st.dev registry: Donut Chart With Center Stats (21st.dev #30656, on recharts), Currency
 * Counter (21st.dev #21513), Sliding Number (21st.dev #1667), Linear Card (21st.dev #2833, evidence records).
 */
import React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { useReducedMotion } from 'motion/react';
import { User } from 'lucide-react';
import { CurrencyCounter } from '@/components/ui/CurrencyCounter.web';
import { SlidingNumber } from '@/components/ui/SlidingNumber.web';
import type { CompositionPlan, SliceTone, VisualBlock } from '@/lib/magicCanvas/composition';
import { atmosphereStyle, type AtmosphereId } from '../atmosphere';
import { scopeToStage } from './scopeToStage';
import { canvasTypeCss, typeVar } from './canvasType';
import { SceneTitle } from './SceneTitle.web';
import type { TitleEffectChoice } from './titleEffects';
import { PROVENANCE_LABEL, keepTogether, plural } from '../copy';
import { RadialProgress } from '@/components/ui/RadialProgress.web';
import { GlowingShadow } from '@/components/ui/GlowingShadow.web';
import type { PresentationId } from '../presentations/presentationRegistry';
import { PresentationView, presentationBeats } from '../presentations/index.web';
import { locateBeat, type Movement } from './recipes';
import { AnimatePresence, motion } from 'motion/react';

const ORANGE = '#cc5500';
/** Orange for small TEXT: existing Service Hub token #E87836 (5.9:1 on the stage); #CC5500 is 3.99:1 — fills only. */
const ORANGE_TEXT = '#e87836';
/**
 * Three neutrals that stay apart AND clear 3:1 against the #1b1b1d stage (darkest #6c6c70 ≈ 3.3:1) — VD-09 D6 — while
 * the lightest stays below the orange accent's visual weight (it must not out-shine the profit slice).
 */
const TONE: Record<SliceTone, string> = { 'neutral-1': '#b0b0b5', 'neutral-2': '#8e8e93', 'neutral-3': '#6c6c70', accent: ORANGE, risk: '#ff453a', caution: '#ffd60a' };
const isFigure = (value: string) => /^[−-]?\$?\d/.test(value);
const usd = (cents: number) => `${cents < 0 ? '−' : ''}${(Math.abs(cents) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}`;

/** Scoped under `.scn` so host-page resets (e.g. `.svo p { margin: 0 }`) cannot change the composer's layout. */
export const sceneComposerStyles = scopeToStage(`
${canvasTypeCss}
.scn { position: absolute; inset: 0; overflow: hidden; color: #f5f5f7; background: #1b1b1d; container: scn / size;
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; font-variant-numeric: tabular-nums; }
.scn-atmo { position: absolute; inset: 0; }
.scn-top { position: absolute; top: 34px; left: 44px; right: 44px; display: flex; align-items: center; justify-content: space-between; gap: 16px; z-index: 1; }
.scn-crumb { color: #e5e5ea; font-size: ${typeVar('support')}; display: flex; align-items: center; gap: 8px; }
.scn-crumb span { color: #8e8e93; }
.scn-back { appearance: none; border: 0; margin: 0 0 0 -10px; padding: 0; width: 34px; height: 34px; border-radius: 999px; background: transparent;
  color: #e5e5ea; font: inherit; font-size: 22px; line-height: 1; display: inline-grid; place-items: center; cursor: pointer; transition: background 160ms ease; }
.scn-back:hover { background: rgba(255,255,255,.08); }
.scn-back:focus-visible { outline: 2px solid ${ORANGE_TEXT}; outline-offset: 2px; }
.scn-pill { border: 1px solid rgba(255,255,255,.18); border-radius: 999px; padding: 6px 13px; font-size: ${typeVar('label')}; color: #d1d1d6; white-space: nowrap; }
.scn-body { position: absolute; inset: 96px 70px 116px; display: grid; align-items: center; gap: 56px; }
.scn-body[data-layout="split"] { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.scn-body[data-layout="stacked"] { grid-template-columns: minmax(0, 1fr); align-content: center; gap: 30px; }
.scn-eyebrow { margin: 0; color: ${ORANGE_TEXT}; font-size: ${typeVar('label')}; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; }
.scn-headline { margin: 14px 0 0; font-size: ${typeVar('headline')}; font-weight: 500; letter-spacing: -0.025em; line-height: 1.08; }
/* The headline is ONE sentence: its lines flow as one balanced paragraph at whatever width the stage has (the plan's
   line split only proves it fits); dates and dashes are kept together (keepTogether), so no line reads as cut off. */
.scn-headline { text-wrap: balance; }
.scn-headline span { display: inline; }
.scn-headline span + span::before { content: " "; }
/* The amount inside the headline sentence ("You should make $11,000 on this job."): larger, in the accent. */
.scn-headline .scn-fig { display: inline; color: ${ORANGE_TEXT}; font-size: 1.12em; font-weight: 600; letter-spacing: -0.035em; white-space: nowrap; }
.scn-sub { margin: 16px 0 0; color: #a1a1a6; font-size: ${typeVar('support')}; }
.scn-sub b { color: ${ORANGE_TEXT}; font-weight: 500; }
.scn-glyphs { display: flex; gap: 10px; margin-top: 18px; color: ${ORANGE}; }
.scn-hero { margin: 20px 0 0; font-size: ${typeVar('hero')}; font-weight: 500; letter-spacing: -0.04em; line-height: 1; }
.scn-hero small { font-size: ${typeVar('heroUnit')}; letter-spacing: -0.01em; color: #d1d1d6; margin-left: 10px; }
.scn-progress { margin: 20px 0 0; }
.scn-note { margin: 10px 0 0; color: #a1a1a6; font-size: ${typeVar('support')}; }
.scn-rule { height: 1px; background: rgba(255,255,255,.14); margin: 28px 0 22px; }
.scn-context { margin: 0; font-size: ${typeVar('body')}; color: #e5e5ea; }
.scn-context b { color: ${ORANGE_TEXT}; font-weight: 500; }
.scn-caveat { margin: 6px 0 0; color: #a1a1a6; font-size: ${typeVar('support')}; line-height: 1.45; max-width: 52ch; }
/* In a stacked scene the caveat applies to every option: it spans the full width under a rule (VD-09 R3-3). */
.scn-body[data-layout="stacked"] > .scn-caveat { max-width: none; padding-top: 14px; border-top: 1px solid rgba(255,255,255,.1); }
/* donut */
.scn-donut { position: relative; height: min(46vh, 360px); min-height: 240px; }
.scn-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; }
.scn-center b { font-size: ${typeVar('center')}; font-weight: 500; letter-spacing: -0.03em; }
.scn-center > span { color: #a1a1a6; font-size: ${typeVar('label')}; margin-top: 4px; }
.scn-donut :focus, .scn-donut :focus-visible { outline: none; }
.scn-legend-h { margin: 22px auto 0; width: min(100%, 380px); color: #a1a1a6; font-size: ${typeVar('label')}; }
.scn-legend-h + .scn-legend { margin-top: 10px; }
.scn-legend { list-style: none; margin: 22px auto 0; padding: 0; width: min(100%, 380px); display: grid; gap: 9px; font-size: ${typeVar('support')}; }
.scn-legend li { display: grid; grid-template-columns: 10px 1fr auto; align-items: center; gap: 10px; color: #d1d1d6; }
.scn-legend i { width: 9px; height: 9px; border-radius: 50%; }
.scn-legend em { font-style: normal; color: #f5f5f7; }
/* A legend row that explains itself: one sentence, its amount in bold (founder, 2026-12-01). */
.scn-legend li.scn-legend-x { grid-template-columns: 10px 1fr; align-items: start; line-height: 1.35; }
.scn-legend li.scn-legend-x i { margin-top: .42em; }
.scn-legend li.scn-legend-x b { color: #f5f5f7; font-weight: 600; }
/* compare */
.scn-pair { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 56px; }
.scn-opt { border-top: 1px solid rgba(255,255,255,.22); padding-top: 22px; }
.scn-opt[data-selected="true"] { border-top: 2px solid ${ORANGE}; padding-top: 21px; }
.scn-opt h3 { margin: 0; font-size: ${typeVar('itemTitle')}; font-weight: 500; }
.scn-opt .scn-opt-tag { margin: 0 0 6px; font-size: ${typeVar('label')}; font-weight: 500; color: #a1a1a6; }
.scn-opt[data-selected="true"] .scn-opt-tag { color: ${ORANGE_TEXT}; }
.scn-opt .scn-opt-v { margin: 14px 0 0; font-size: ${typeVar('figure')}; color: #f5f5f7; font-weight: 500; letter-spacing: -0.035em; line-height: 1;
  display: flex; align-items: flex-end; gap: 10px; }
.scn-opt p { margin: 10px 0 0; color: #a1a1a6; font-size: ${typeVar('support')}; }
/* Sliding digits are a vertical stack (their CSS baseline is the top digit), so the unit is bottom-anchored and lifted by
   roughly the numeral's descent to sit on the digits' baseline (VD-09 D15). */
.scn-opt .scn-opt-u { font-size: ${typeVar('figureUnit')}; color: #d1d1d6; letter-spacing: 0; margin-bottom: .3em; }
.scn-bar { height: 10px; border-radius: 999px; background: rgba(255,255,255,.12); margin-top: 16px; overflow: hidden; }
.scn-bar { display: flex; }
.scn-bar i { display: block; height: 100%; background: #8e8e93; transition: width 420ms cubic-bezier(.23,1,.32,1); }
.scn-bar i:first-child { border-radius: 999px 0 0 999px; }
.scn-bar i:last-child { border-radius: 0 999px 999px 0; }
.scn-bar i:only-child { border-radius: 999px; }
/* The orange is only the DIFFERENCE the headline talks about (VD-09 D10): the shared part of the bar stays grey. */
.scn-bar i.scn-bar-delta { background: ${ORANGE}; }
.scn[data-motion="none"] .scn-bar i { transition: none; }
/* Day counts sit below the headline in the hierarchy — the headline is the answer (VD-09 N1). */
.scn-pair[data-unit="working_days"] .scn-opt .scn-opt-v { font-size: ${typeVar('figureDays')}; }
/* timeline */
.scn-photo { width: 100%; aspect-ratio: 16 / 7.4; border-radius: 16px; object-fit: cover; display: block; box-shadow: 0 0 0 1px rgba(255,255,255,.08); }
.scn-track { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); margin-top: 26px; position: relative; text-align: center; }
.scn-track::before { content: ""; position: absolute; left: calc(50% / var(--n)); right: calc(50% / var(--n)); top: 47px; height: 1px; background: rgba(255,255,255,.28); }
.scn-pt-d { color: #a1a1a6; font-size: ${typeVar('support')}; }
.scn-pt-dot { width: 13px; height: 13px; border-radius: 50%; background: #8e8e93; margin: 15px auto 0; position: relative; }
.scn-pt[data-accent="true"] .scn-pt-dot { background: ${ORANGE}; }
.scn-pt-l { margin-top: 14px; font-size: ${typeVar('body')}; font-weight: 500; }
.scn-pt-s { color: #a1a1a6; font-size: ${typeVar('label')}; margin-top: 3px; }
/* evidence */
.scn-ev { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.scn-ev li { border: 1px solid rgba(255,255,255,.12); background: rgba(255,255,255,.035); border-radius: 12px; padding: 16px 20px; }
.scn-ev li[data-highlighted="true"] { border-color: ${ORANGE}; }
.scn-ev-tag { color: ${ORANGE_TEXT}; font-size: ${typeVar('label')}; }
.scn-ev-t { margin-top: 6px; font-size: ${typeVar('itemTitle')}; font-weight: 500; }
.scn-ev-d { margin-top: 4px; color: #d1d1d6; font-size: ${typeVar('support')}; }
/* table fallback */
.scn-table { width: min(100%, 520px); border-collapse: collapse; font-size: ${typeVar('support')}; }
.scn-table caption { text-align: left; color: #a1a1a6; font-size: ${typeVar('label')}; padding-bottom: 12px; }
.scn-table td { padding: 10px 0; border-top: 1px solid rgba(255,255,255,.1); }
.scn-table td:last-child { text-align: right; color: #f5f5f7; }
/* A sentence (e.g. why a move is blocked) is read, not scanned: left-aligned at body size, label above it (VD-09 D3). */
.scn-table td.scn-row-text { text-align: left; padding: 14px 0; }
.scn-row-text .scn-row-l { display: block; color: #a1a1a6; font-size: ${typeVar('label')}; }
.scn-row-text .scn-row-v { display: block; margin-top: 6px; color: #f5f5f7; font-size: ${typeVar('lead')}; line-height: 1.45; }
/* Job tabs (manual): the stage sits on the job's blurred photo and the breadcrumb clears the page's "All jobs" button. */
.scn[data-chrome="job"] { background: transparent; }
/* No breadcrumb or Demo pill on a job tab (the owner knows which job they're in); the view switch sits top centre and
   "All jobs" owns the top right. */
.scn[data-chrome="job"] .scn-top { top: 16px; left: 24px; right: 24px; min-height: 32px; justify-content: center; }
.scn-views { display: inline-flex; gap: 2px; padding: 3px; border-radius: 999px; background: rgba(255,255,255,.06); box-shadow: inset 0 0 0 1px rgba(255,255,255,.1); min-width: 0; overflow-x: auto; scrollbar-width: none; }
.scn-views button { appearance: none; border: 0; margin: 0; padding: 6px 14px; border-radius: 999px; background: transparent; color: #a1a1a6; font: inherit;
  font-size: ${typeVar('label')}; white-space: nowrap; cursor: pointer; transition: background 160ms ease, color 160ms ease; }
.scn-views button:hover { color: #f5f5f7; }
.scn-views button[aria-pressed="true"] { background: rgba(255,255,255,.14); color: #f5f5f7; }
.scn-views button:focus-visible, .scn-action:focus-visible { outline: 2px solid ${ORANGE_TEXT}; outline-offset: 2px; }
.scn-action { appearance: none; margin: 22px 0 0; padding: 10px 18px; border-radius: 999px; border: 1px solid rgba(204,85,0,.7); background: rgba(204,85,0,.14);
  color: #f5f5f7; font: inherit; font-size: ${typeVar('label')}; font-weight: 500; cursor: pointer; transition: background 160ms ease; }
.scn-action:hover { background: rgba(204,85,0,.26); }
@media (max-width: 900px) {
  .scn-body, .scn-body[data-layout="split"] { grid-template-columns: 1fr; inset: 84px 24px 108px; gap: 28px; overflow-y: auto; }
  .scn-pair { gap: 28px; }
}
/* The stage sizes its own type: a shorter canvas (laptop, small window) gets a tighter scale, never spill-over. */
@container scn (max-height: 880px) {
  .scn-top { top: 28px; }
  .scn-body { inset: 86px 64px 100px; }
  .scn-body[data-layout="stacked"] { gap: 22px; }
  .scn-headline { margin-top: 12px; }
  .scn-glyphs { margin-top: 14px; } .scn-glyphs svg { width: 26px; height: 26px; }
  .scn-hero { margin-top: 14px; }
  .scn-note { margin-top: 8px; } .scn-sub { margin-top: 14px; }
  .scn-rule { margin: 22px 0 18px; }
  .scn-opt { padding-top: 18px; } .scn-opt[data-selected="true"] { padding-top: 17px; }
  .scn-opt .scn-opt-v { margin-top: 10px; }
  .scn-opt p { margin-top: 8px; } .scn-bar { margin-top: 12px; }
  .scn-donut { height: min(38vh, 300px); min-height: 200px; }
}
@container scn (max-height: 720px) {
  .scn-top { top: 22px; }
  .scn-body { inset: 74px 48px 92px; }
  .scn-body[data-layout="stacked"] { gap: 16px; }
  .scn-headline { margin-top: 8px; }
  .scn-glyphs { margin-top: 10px; } .scn-glyphs svg { width: 22px; height: 22px; }
  .scn-hero { margin-top: 10px; }
  .scn-opt { padding-top: 14px; } .scn-opt[data-selected="true"] { padding-top: 13px; }
  .scn-opt .scn-opt-v { margin-top: 8px; }
  .scn-opt p { margin-top: 6px; } .scn-bar { margin-top: 10px; height: 8px; }
  .scn-sub { margin-top: 12px; }
  .scn-donut { height: min(34vh, 240px); min-height: 170px; }
  .scn-ev { gap: 8px; } .scn-ev li { padding: 12px 16px; }
}
/* Laptop-height stages (~1366x768): crew glyphs only echo the eyebrow ("Moving two workers"), so they go first. */
@container scn (max-height: 620px) {
  .scn-top { top: 18px; }
  .scn-body { inset: 64px 44px 82px; }
  .scn-body[data-layout="stacked"] { gap: 12px; }
  .scn-headline { margin-top: 6px; }
  .scn-glyphs { display: none; }
  .scn-hero { margin-top: 8px; }
  .scn-rule { margin: 16px 0 12px; }
  .scn-opt .scn-opt-v { margin-top: 6px; }
  .scn-caveat { line-height: 1.4; }
  .scn-donut { height: min(30vh, 200px); min-height: 150px; }
  .scn-legend { margin-top: 14px; gap: 6px; }
  .scn-track { margin-top: 16px; }
}
@container scn (max-height: 560px) {
  .scn-body[data-layout="stacked"] { gap: 8px; }
}
`);

/** `glow`: Tim's scenes only — the selected option gets Glowing Shadow (#5655); manual job tabs keep their approved look. */
export function SceneVisual({ v, reduce, photos, glow = false }: { v: VisualBlock; reduce: boolean; photos: Record<string, string>; glow?: boolean }) {
  switch (v.primitive) {
    case 'proportion-donut':
      return (
        <div data-qa="visual">
          <div className="scn-donut" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart accessibilityLayer={false}>
                <Pie data={v.slices} dataKey="cents" nameKey="label" innerRadius="72%" outerRadius="100%" startAngle={90} endAngle={-270}
                  stroke="#1b1b1d" strokeWidth={2} isAnimationActive={!reduce} animationDuration={650} animationEasing="ease-out">
                  {v.slices.map((s) => <Cell key={s.key} fill={TONE[s.tone]} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="scn-center"><b><SlidingNumber value={v.center.percent} decimals={1} suffix="%" /></b><span>{v.center.label}</span></div>
          </div>
          {v.caption && <p className="scn-legend-h">{v.caption}</p>}
          <ul className="scn-legend">
            {v.slices.map((s) => {
              if (!s.explain) return <li key={s.key}><i style={{ background: TONE[s.tone] }} />{s.label}<em>{usd(s.cents)}</em></li>;
              const amount = usd(s.cents);
              const at = s.explain.indexOf(amount);
              return (
                <li key={s.key} className="scn-legend-x"><i style={{ background: TONE[s.tone] }} />
                  <span>{at < 0 ? s.explain : <>{s.explain.slice(0, at)}<b>{amount}</b>{s.explain.slice(at + amount.length)}</>}</span>
                </li>
              );
            })}
          </ul>
        </div>
      );
    case 'compare-pair': {
      // Bars only where they read correctly (money on a shared, labelled scale). "Days left" bars read as progress — VD-09 D2.
      const bars = v.unit === 'usd_cents';
      const tagged = v.options.some((o) => o.tag);
      const fmt = (x: number) => (v.unit === 'usd_cents' ? usd(x) : `${x} working days`);
      const pct = (x: number) => Math.max(0, Math.min(100, (x / v.scaleMax) * 100));
      // Shared part of every bar = the lowest option's value; the selected option's extra above it is the orange delta.
      const floor = Math.min(...v.options.map((o) => o.value));
      return (
        <div data-qa="visual">
          <div className="scn-pair" data-unit={v.unit} style={{ ['--n' as string]: v.options.length }}>
            {v.options.map((o) => {
              const card = (
              <section key={o.key} className="scn-opt" data-selected={o.selected}>
                {/* Columns stay aligned: an untagged option keeps an empty tag line (a U+00A0 non-breaking space — a plain
                    space collapses to zero height) when any option has one. */}
                {tagged && <p className="scn-opt-tag" aria-hidden={o.tag ? undefined : true}>{o.tag ?? ' '}</p>}
                <h3>{o.title}</h3>
                <p className="scn-opt-v">{v.unit === 'usd_cents' ? <CurrencyCounter cents={o.value} /> : <><SlidingNumber value={o.value} decimals={Number.isInteger(o.value) ? 0 : 1} /><small className="scn-opt-u">days of work left</small></>}</p>
                <p>{o.detail}</p>
                {bars && (
                  <div className="scn-bar" role="img" aria-label={`${fmt(o.value)} of ${fmt(v.scaleMax)}${o.selected && o.value > floor ? `, ${fmt(o.value - floor)} more than the lowest option` : ''}`}>
                    {o.selected && o.value > floor
                      ? <><i style={{ width: `${pct(floor)}%` }} /><i className="scn-bar-delta" style={{ width: `${pct(o.value) - pct(floor)}%` }} /></>
                      : <i style={{ width: `${pct(o.value)}%` }} />}
                  </div>
                )}
                {o.footnote && <p>{o.footnote}</p>}
              </section>
              );
              // Manual job tabs keep today's exact DOM; only Tim's scenes wrap the chosen option in Glowing Shadow.
              return glow ? <GlowingShadow key={o.key} active={o.selected} radius={4}>{card}</GlowingShadow> : card;
            })}
          </div>
        </div>
      );
    }
    case 'timeline-track':
      return (
        <div data-qa="visual">
          {v.photoAssetId && photos[v.photoAssetId] && <img className="scn-photo" src={photos[v.photoAssetId]} alt="" />}
          <ol className="scn-track" style={{ ['--n' as string]: v.points.length, listStyle: 'none', padding: 0 }}>
            {v.points.map((p) => (
              <li key={p.key} className="scn-pt" data-accent={p.accent}>
                <div className="scn-pt-d">{p.date}</div>
                <div className="scn-pt-dot" aria-hidden="true" />
                <div className="scn-pt-l">{p.label}</div>
                <div className="scn-pt-s">{p.sub}</div>
              </li>
            ))}
          </ol>
        </div>
      );
    case 'evidence-list':
      return (
        <ul className="scn-ev" data-qa="visual">
          {v.items.map((i) => (
            <li key={i.key} data-highlighted={i.highlighted}>
              <div className="scn-ev-tag">{i.tag}</div>
              <div className="scn-ev-t">{i.title}</div>
              {i.detail && <div className="scn-ev-d">{keepTogether(i.detail)}</div>}
            </li>
          ))}
        </ul>
      );
    case 'number-table':
      return (
        <table className="scn-table" data-qa="visual">
          <caption>{v.caption}</caption>
          <tbody>{v.rows.map((r) => (isFigure(r.value)
            ? <tr key={r.label}><td>{r.label}</td><td>{r.value}</td></tr>
            : <tr key={r.label}><td className="scn-row-text" colSpan={2}><span className="scn-row-l">{r.label}</span><span className="scn-row-v">{r.value}</span></td></tr>))}</tbody>
        </table>
      );
    default:
      return null;
  }
}

export type SceneView = { id: string; label: string };

export function SceneComposer({ plan, photos = {}, atmosphere, onBack, titleEffect = 'none', titleKey = '', chrome = 'scene', crumb, views, view, onView, action, presentation = 'default', beat, recipe }: {
  plan: CompositionPlan;
  /** Guided recipe: components combined on this ONE stage; Tim's beats walk through them (the answer text stays). */
  recipe?: readonly Movement[];
  /** Tim's current beat for the presentation (undefined = settled, everything readable). */
  beat?: number;
  /** Guided scenes: the Choreography Director's presentation pick (presentationRegistry). Manual tabs: 'default'. */
  presentation?: PresentationId;
  photos?: Record<string, string>;
  /** Guided scenes may carry a constrained atmosphere; default is the plain stage of the references. */
  atmosphere?: AtmosphereId;
  onBack?: () => void;
  /** Guided scenes only: the Director's title effect (plays once per `titleKey`, then the regular headline). */
  titleEffect?: TitleEffectChoice;
  titleKey?: string;
  /** 'job' = a manual job tab: transparent over the job's backdrop, breadcrumb beside the page's "All jobs" button. */
  chrome?: 'scene' | 'job';
  /** Breadcrumb tail (default: the plan's scene name). */
  crumb?: string;
  /** Alternatives the owner can switch between (e.g. today's plan / if the delay holds); shown only when 2+. */
  views?: readonly SceneView[];
  view?: string;
  onView?: (id: string) => void;
  /** One next step under the text (e.g. "Compare suppliers on the map"). */
  action?: { label: string; onClick: () => void };
}) {
  const reduce = (useReducedMotion() ?? false) || plan.motion === 'none';
  // A recipe picks the movement (component + visual) for Tim's beat; otherwise the single gated visual.
  const located = recipe && recipe.length ? locateBeat(recipe.map((m) => presentationBeats(m.presentation, m.visual)), beat) : null;
  const move = located && recipe ? recipe[located.movement] : null;
  const visual = move ? move.visual : plan.visual;
  const pres: PresentationId = move ? move.presentation : presentation;
  const innerBeat = located ? located.inner : beat;
  const layout = visual.primitive === 'compare-pair' ? 'stacked' : 'split';
  const single = pres !== 'default' || visual.primitive === 'cause-chain' || visual.primitive === 'image-compare'
    ? <PresentationView id={pres} v={visual} reduce={reduce} photos={photos} beat={innerBeat} />
    : <SceneVisual v={visual} reduce={reduce} photos={photos} glow={chrome !== 'job'} />;
  // The stage persists; only the component moves in and out (shared timing, no slide change, no headline swap).
  const drawn = move ? (
    <div className="scn-movement">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={`${located?.movement}:${pres}`} initial={reduce ? false : { opacity: 0, scale: 0.98, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.01, y: -8 }}
          transition={{ duration: reduce ? 0 : 0.36, ease: [0.23, 1, 0.32, 1] }}>
          {single}
        </motion.div>
      </AnimatePresence>
    </div>
  ) : single;
  const hero = plan.hero;
  const pill = [plan.demo ? 'Demo' : '', PROVENANCE_LABEL[plan.provenance]].filter(Boolean).join(' · ');
  // An inline hero is a figure INSIDE the headline sentence; it is drawn there (large, accent) and not repeated below.
  const fig = hero && hero.kind === 'currency' && hero.inline ? usd(Math.abs(hero.cents)) : null;
  const inline = fig !== null && plan.headline.some((l) => l.includes(fig));
  const heroText = !hero ? '' : hero.kind === 'currency' ? usd(hero.cents) : hero.kind === 'count' ? `${hero.value} ${hero.unit}` : `${hero.label}: ${hero.percent === null ? 'not started' : `${hero.percent}%`}`;
  const summary = `${plan.headline.join(' ')}${hero && !inline ? ` ${heroText}.` : ''}${hero?.note ? ` ${hero.note}` : ''}${plan.caveat ? ` ${plan.caveat}` : ''}`;
  const sentence = (c: { highlight?: string; text: string }) => {
    const at = c.highlight ? c.text.indexOf(c.highlight) : -1;
    return at < 0 || !c.highlight ? keepTogether(c.text) : <>{keepTogether(c.text.slice(0, at))}<b>{c.highlight}</b>{keepTogether(c.text.slice(at + c.highlight.length))}</>;
  };
  const text = (
    <div data-qa="text">
      {chrome !== 'job' && <p className="scn-eyebrow">{plan.eyebrow}</p>}
      {inline && fig && hero && hero.kind === 'currency'
        ? (
          <h2 className="scn-headline">
            {plan.headline.map((l) => {
              const at = l.indexOf(fig);
              return <span key={l}>{at < 0 ? keepTogether(l) : <>{keepTogether(l.slice(0, at))}<b className="scn-fig"><CurrencyCounter cents={Math.abs(hero.cents)} /></b>{keepTogether(l.slice(at + fig.length))}</>}</span>;
            })}
          </h2>
        )
        : <SceneTitle key={titleKey} className="scn-headline" lines={plan.headline.map(keepTogether)} effect={titleEffect} playKey={titleKey} />}
      {plan.crewGlyphs !== undefined && (
        <div className="scn-glyphs" role="img" aria-label={`${plan.crewGlyphs} ${plural(plan.crewGlyphs, 'worker', 'workers')}`}>
          {Array.from({ length: plan.crewGlyphs }, (_, i) => <User key={i} size={30} strokeWidth={0} fill="currentColor" aria-hidden="true" />)}
        </div>
      )}
      {hero && !inline && hero.kind === 'progress' && (
        <div className="scn-progress">
          <RadialProgress value={hero.percent} size={112} name={plan.subjectName} caption={hero.label} />
        </div>
      )}
      {hero && !inline && hero.kind !== 'progress' && (
        <p className="scn-hero">
          {hero.kind === 'currency' ? <CurrencyCounter cents={hero.cents} /> : <><SlidingNumber value={hero.value} /><small>{hero.unit}</small></>}
        </p>
      )}
      {hero?.note && <p className="scn-note">{keepTogether(hero.note)}</p>}
      {layout === 'stacked' && plan.context && <p className="scn-sub">{sentence(plan.context)}</p>}
      {layout === 'split' && (plan.context || plan.caveat) && (
        <>
          <div className="scn-rule" aria-hidden="true" />
          {plan.context && <p className="scn-context">{sentence(plan.context)}</p>}
          {plan.caveat && <p className="scn-caveat">{keepTogether(plan.caveat)}</p>}
        </>
      )}
      {action && <button type="button" className="scn-action" onClick={action.onClick}>{action.label}</button>}
    </div>
  );
  return (
    <div className="scn" role="region" aria-label={`${plan.subjectName} — ${crumb ?? plan.scene}`} data-intent={plan.intent} data-motion={reduce ? 'none' : plan.motion} data-chrome={chrome}>
      {atmosphere && <div className="scn-atmo" style={atmosphereStyle(atmosphere)} aria-hidden="true" />}
      <p aria-live="polite" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{summary}</p>
      <div className="scn-top" data-qa="top">
        {chrome !== 'job' && (
          <div className="scn-crumb">
            {onBack && <button type="button" className="scn-back" onClick={onBack} aria-label="Close this scene">‹</button>}
            {plan.subjectName} <span>/</span> {crumb ?? plan.scene}
          </div>
        )}
        {views && views.length > 1 && (
          <div className="scn-views" role="group" aria-label="View">
            {views.map((v) => <button key={v.id} type="button" aria-pressed={v.id === view} onClick={() => onView?.(v.id)}>{v.label}</button>)}
          </div>
        )}
        {chrome !== 'job' && pill && <span className="scn-pill">{pill}</span>}
      </div>
      <div className="scn-body" data-layout={layout}>
        {text}
        {drawn}
        {layout === 'stacked' && plan.caveat && <p className="scn-caveat" style={{ marginTop: 0 }}>{plan.caveat}</p>}
      </div>
    </div>
  );
}
