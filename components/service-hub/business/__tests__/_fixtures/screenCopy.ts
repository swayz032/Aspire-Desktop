/**
 * Shared by the wording guards: every line a composed screen shows, sorted by what kind of line it is, plus the
 * made-up "odd case" jobs the six demo jobs never show (a one-person crew, a job losing money, …) so every sentence
 * pattern is read once before real data produces it (founder, 2026-12-01: "how do we keep the 9/10").
 */
import fixture from '../../../../../dev/magic-canvas-demo/demo_world.json';
import type { BusinessWorld } from '../../businessWorld';
import type { CompositionPlan } from '@/lib/magicCanvas/composition';
import { usd } from '../../copy';

export const demoWorld = fixture as unknown as BusinessWorld;

export type ScreenLines = { sentences: string[]; titles: string[]; labels: string[] };

/** Every line on one screen: sentences (read), titles (names), labels (tags, legend, dates). */
export function screenLines(plan: CompositionPlan): ScreenLines {
  const v = plan.visual;
  const sentences = [plan.headline.join(' '), plan.hero?.note, plan.context?.text, plan.caveat];
  const titles: string[] = [];
  const labels = [plan.eyebrow];
  if (v.primitive === 'evidence-list') for (const i of v.items) { labels.push(i.tag); titles.push(i.title); sentences.push(i.detail); }
  if (v.primitive === 'compare-pair') for (const o of v.options) { titles.push(o.title); labels.push(o.tag ?? ''); sentences.push(o.detail, o.footnote); }
  if (v.primitive === 'timeline-track') for (const p of v.points) { labels.push(p.date, p.sub); titles.push(p.label); }
  if (v.primitive === 'proportion-donut') { labels.push(v.center.label, v.caption ?? '', ...v.slices.map((s) => s.label)); sentences.push(...v.slices.map((s) => s.explain)); }
  if (v.primitive === 'number-table') labels.push(v.caption, ...v.rows.flatMap((r) => [r.label, r.value]));
  const keep = (xs: Array<string | undefined>) => xs.filter((x): x is string => !!x && x.trim() !== '');
  return { sentences: keep(sentences), titles: keep(titles), labels: keep(labels) };
}

/** A screen as readable text, for the founder-approved list. */
export function describePlan(plan: CompositionPlan): string[] {
  const v = plan.visual;
  const out = [`headline: ${plan.headline.join(' / ')}`];
  if (plan.hero) {
    const fig = plan.hero.kind === 'currency' ? usd(plan.hero.cents)
      : plan.hero.kind === 'count' ? `${plan.hero.value} ${plan.hero.unit}` : `${plan.hero.label}: ${plan.hero.percent ?? '—'}%`;
    out.push(plan.hero.kind === 'currency' && plan.hero.inline ? `  (${usd(Math.abs(plan.hero.cents))} drawn large inside the headline)` : `big number: ${fig}`);
    if (plan.hero.note) out.push(`under it: ${plan.hero.note}`);
  }
  if (plan.crewGlyphs) out.push(`  (${plan.crewGlyphs} ${plan.crewGlyphs === 1 ? 'person icon' : 'person icons'})`);
  if (plan.context) out.push(`line: ${plan.context.text}${plan.context.highlight ? `   [orange: ${plan.context.highlight}]` : ''}`);
  if (plan.caveat) out.push(`small print: ${plan.caveat}`);
  if (v.primitive === 'evidence-list') for (const i of v.items) out.push(`card${i.highlighted ? ' (orange)' : ''}: [${i.tag}] ${i.title}${i.detail ? ` — ${i.detail}` : ''}`);
  if (v.primitive === 'compare-pair') {
    const amount = (x: number) => (v.unit === 'usd_cents' ? usd(x) : `${x} days of work left`);
    for (const o of v.options) out.push(`option${o.selected ? ' (orange)' : ''}: ${o.tag ? `[${o.tag}] ` : ''}${o.title} · ${amount(o.value)} · ${o.detail}${o.footnote ? ` · ${o.footnote}` : ''}`);
  }
  if (v.primitive === 'timeline-track') out.push(`timeline: ${v.points.map((p) => `${p.date} ${p.label} (${p.sub})${p.accent ? '*' : ''}`).join('  →  ')}`);
  if (v.primitive === 'proportion-donut') {
    out.push(`ring: ${v.center.percent}% ${v.center.label} · ${v.caption ?? ''}:`);
    for (const s of v.slices) out.push(`  • ${s.explain ?? `${s.label} ${usd(s.cents)}`}`);
  }
  if (v.primitive === 'number-table' && (v.caption || v.rows.length)) out.push(`table: ${v.caption}${v.rows.map((r) => ` | ${r.label}: ${r.value}`).join('')}`);
  return out;
}

type Mutate = (w: BusinessWorld) => void;
const variant = (mutate: Mutate): BusinessWorld => { const w = structuredClone(demoWorld); mutate(w); return w; };
const budget = (w: BusinessWorld, projectId: string) => w.budgets.find((b) => b.projectId === projectId)!;

/** The odd cases: [name, world, the job(s) it changes]. */
export const EDGE_WORLDS: Array<{ name: string; world: BusinessWorld; projectIds: string[] }> = [
  { name: 'one-person crew on the late job', projectIds: ['P-03'], world: variant((w) => {
    w.crews.find((c) => c.id === 'C-03')!.headcount = 1;
    w.delayScenario!.affectedWorkers = 1;
  }) },
  { name: 'two-person crew', projectIds: ['P-04'], world: variant((w) => { w.crews.find((c) => c.id === 'C-04')!.headcount = 2; }) },
  { name: 'job losing money', projectIds: ['P-01'], world: variant((w) => { budget(w, 'P-01').uncommittedEtcCents = (budget(w, 'P-01').uncommittedEtcCents ?? 0) + 2_600_000; }) },
  { name: 'finished at a loss', projectIds: ['P-06'], world: variant((w) => { budget(w, 'P-06').actualCostCents = 2_500_000; }) },
  { name: '$1.2M contract', projectIds: ['P-02'], world: variant((w) => {
    Object.assign(budget(w, 'P-02'), { contractCents: 120_000_000, actualCostCents: 30_000_000, remainingOpenCommitmentCents: 40_000_000, uncommittedEtcCents: 35_000_000, profitFloorCents: 10_000_000 });
  }) },
  { name: 'two late orders on one job', projectIds: ['P-03'], world: variant((w) => {
    w.orders.push({ id: 'O-04', projectId: 'P-03', supplierId: 'V-03', material: 'Insulation boards', plannedDelivery: '2026-12-03T15:00:00-05:00', reportedDelivery: '2026-12-08T15:00:00-05:00', status: 'delayed', committedPriceCents: 150_000 } as BusinessWorld['orders'][number]);
  }) },
  { name: 'no deadline set', projectIds: ['P-02'], world: variant((w) => { Object.assign(w.projects.find((p) => p.id === 'P-02')!, { nextMilestone: '', nextMilestoneDate: '' }); }) },
  { name: 'two crews on one job', projectIds: ['P-02'], world: variant((w) => {
    w.schedule.push({ id: 'S-07', projectId: 'P-02', crewId: 'C-01', task: 'Roof edge check', start: '2026-12-02T08:00:00-05:00', end: '2026-12-02T12:00:00-05:00', status: 'scheduled', dependsOn: [] } as BusinessWorld['schedule'][number]);
  }) },
  { name: 'quotes without prices', projectIds: ['P-03'], world: variant((w) => { for (const q of w.quotes) q.priceCents = null; }) },
  { name: 'one quote without a price', projectIds: ['P-03'], world: variant((w) => { w.quotes.find((q) => q.id === 'Q-02')!.priceCents = null; }) },
  { name: 'deadline already slipped', projectIds: ['P-01'], world: variant((w) => { w.projects.find((p) => p.id === 'P-01')!.nextMilestoneDate = '2026-11-27'; }) },
  { name: 'order still on its way', projectIds: ['P-04'], world: variant((w) => {
    w.orders.push({ id: 'O-05', projectId: 'P-04', supplierId: 'V-03', material: 'Siding panels', plannedDelivery: '2026-12-08T15:00:00-05:00', reportedDelivery: '2026-12-08T15:00:00-05:00', status: 'ordered', committedPriceCents: 520_000 } as BusinessWorld['orders'][number]);
  }) },
  { name: 'quote research 12 days old', projectIds: ['P-03'], world: variant((w) => { w.evidence.find((e) => e.id === 'E-09')!.asOf = '2026-11-19T08:00:00-05:00'; }) },
];
