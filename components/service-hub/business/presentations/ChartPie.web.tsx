/**
 * Chart Pie by @uiable (21st.dev #30818), adapted for Aspire (Magic Canvas V1.2 W1, disposition "variant" — "category
 * proportions with real nonnegative totals"): the Choreography Director's alternative to the donut for
 * `proportion-donut` (Living Financial Intelligence). Built on recharts, like the donut.
 *   - a full pie (no inner radius) whose slices are drawn exactly from the plan's cents. The source's paddingAngle is
 *     dropped (gaps steal angle from the slices); slices are parted by a 2px stage-coloured stroke, like the donut
 *   - a pie has no centre: the plan's centre figure (`center.percent` through Sliding Number, one decimal, %) and its
 *     label read as one figure line under the pie ("16.7% is your profit") instead of the source's in-ring total
 *   - the same caption and explained legend as the donut (each slice's sentence with its amount in bold; label + amount
 *     when a slice has no sentence); slice colours = the composer's tone map (greys + the one orange)
 *   - shadcn ChartContainer/ChartTooltip/chart config → plain recharts, no hover tooltip (every amount is already in
 *     the legend); the chart is decorative to assistive tech, the legend carries the facts
 *   - one primary motion: the pie sweeps in once (450ms, ease-out, no overshoot); reduced motion / plan motion 'none' → drawn at once
 *   - Tailwind → `scn-pie-` CSS scoped under `.scn`
 * https://21st.dev/@uiable/components/chart-pie
 */
import React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { SlidingNumber } from '@/components/ui/SlidingNumber.web';
import type { SliceTone } from '@/lib/magicCanvas/composition';
import type { PresentationProps } from './contract';
import { STAGE } from './contract';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';

/** Same tone map as SceneComposer's donut (VD-09 D6): three separable greys, the one orange, labelled risk/caution. */
const TONE: Record<SliceTone, string> = { 'neutral-1': '#b0b0b5', 'neutral-2': '#8e8e93', 'neutral-3': '#6c6c70', accent: STAGE.accent, risk: STAGE.risk, caution: '#ffd60a' };
/** Same money format as the composer: whole dollars, true minus sign. */
const usd = (cents: number) => `${cents < 0 ? '−' : ''}${(Math.abs(cents) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}`;

export const chartPieStyles = scopeToStage(`
.scn-pie-chart { position: relative; height: min(40vh, 300px); min-height: 200px; }
.scn-pie-chart :focus, .scn-pie-chart :focus-visible { outline: none; }
/* The plan's centre figure, read as one line under the pie: the number, then its label on the same baseline. Sliding
   digits are a vertical stack, so the label is bottom-anchored and lifted by about the numeral's descent (VD-09 D15). */
.scn-pie-fig { margin: 16px auto 0; width: min(100%, 380px); display: flex; align-items: flex-end; justify-content: center; flex-wrap: wrap; column-gap: .4em; }
.scn-pie-fig b { font-size: ${typeVar('center')}; font-weight: 500; letter-spacing: -0.03em; line-height: 1; color: ${STAGE.text}; }
.scn-pie-fig span { font-size: ${typeVar('support')}; line-height: 1; color: ${STAGE.text2}; margin-bottom: .3em; }
.scn-pie-h { margin: 24px auto 0; width: min(100%, 380px); color: ${STAGE.text3}; font-size: ${typeVar('label')}; }
.scn-pie-h + .scn-pie-legend { margin-top: 8px; }
.scn-pie-legend { list-style: none; margin: 24px auto 0; padding: 0; width: min(100%, 380px); display: grid; gap: 8px; font-size: ${typeVar('support')}; }
.scn-pie-legend li { display: grid; grid-template-columns: 8px 1fr auto; align-items: center; gap: 12px; color: ${STAGE.text2}; }
.scn-pie-legend i { width: 8px; height: 8px; border-radius: 50%; }
.scn-pie-legend em { font-style: normal; color: ${STAGE.text}; }
.scn-pie-legend li.scn-pie-x { grid-template-columns: 8px 1fr; align-items: start; line-height: 1.35; }
.scn-pie-legend li.scn-pie-x i { margin-top: .42em; }
.scn-pie-legend li.scn-pie-x b { color: ${STAGE.text}; font-weight: 600; }
@container scn (max-height: 880px) {
  .scn-pie-chart { height: min(34vh, 240px); min-height: 170px; }
  .scn-pie-fig { margin-top: 12px; }
}
@container scn (max-height: 720px) {
  .scn-pie-chart { height: min(30vh, 190px); min-height: 140px; }
  .scn-pie-fig { margin-top: 12px; }
  .scn-pie-h { margin-top: 16px; }
}
@container scn (max-height: 620px) {
  .scn-pie-chart { height: min(26vh, 160px); min-height: 120px; }
  .scn-pie-fig { margin-top: 8px; }
  .scn-pie-legend { margin-top: 16px; gap: 4px; }
}
`);

export function ChartPie({ v, reduce }: PresentationProps<'proportion-donut'>) {
  // A pie can only draw non-negative parts; every slice still reads in the legend.
  const drawn = v.slices.filter((s) => s.cents > 0);
  return (
    <div data-qa="visual" className="scn-pie">
      <div className="scn-pie-chart" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart accessibilityLayer={false}>
            <Pie data={drawn} dataKey="cents" nameKey="label" innerRadius={0} outerRadius="100%" startAngle={90} endAngle={-270}
              stroke={STAGE.bg} strokeWidth={2} isAnimationActive={!reduce} animationDuration={450} animationEasing="ease-out">
              {drawn.map((s) => <Cell key={s.key} fill={TONE[s.tone]} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <p className="scn-pie-fig"><b><SlidingNumber value={v.center.percent} decimals={1} suffix="%" /></b><span>{v.center.label}</span></p>
      {v.caption && <p className="scn-pie-h">{v.caption}</p>}
      <ul className="scn-pie-legend">
        {v.slices.map((s) => {
          if (!s.explain) return <li key={s.key}><i style={{ background: TONE[s.tone] }} />{s.label}<em>{usd(s.cents)}</em></li>;
          const amount = usd(s.cents);
          const at = s.explain.indexOf(amount);
          return (
            <li key={s.key} className="scn-pie-x"><i style={{ background: TONE[s.tone] }} />
              <span>{at < 0 ? s.explain : <>{s.explain.slice(0, at)}<b>{amount}</b>{s.explain.slice(at + amount.length)}</>}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
