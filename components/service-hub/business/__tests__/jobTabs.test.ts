import fixture from '../../../../dev/magic-canvas-demo/demo_world.json';
import type { BusinessWorld } from '../businessWorld';
import { jobTabViews, type JobTab } from '../composition/jobTabs';
import { findJargon } from '../copy';

const world = fixture as unknown as BusinessWorld;
const ctx = { viewportWidth: 1440, reducedMotion: false };
const TABS: JobTab[] = ['crew', 'schedule', 'materials', 'money', 'files'];

const textOf = (plan: ReturnType<typeof jobTabViews>[number]['plan']): string[] => {
  const v = plan.visual;
  const visual = v.primitive === 'evidence-list' ? v.items.flatMap((i) => [i.tag, i.title, i.detail ?? ''])
    : v.primitive === 'number-table' ? [v.caption, ...v.rows.flatMap((r) => [r.label, r.value])]
      : v.primitive === 'timeline-track' ? v.points.flatMap((p) => [p.label, p.sub])
        : v.primitive === 'compare-pair' ? v.options.flatMap((o) => [o.title, o.detail, o.tag ?? '', o.footnote ?? ''])
          : v.primitive === 'proportion-donut' ? v.slices.map((s) => s.label)
            : v.primitive === 'cause-chain' ? v.steps.flatMap((s) => [s.title, s.detail])
              : v.primitive === 'image-compare' ? [v.before.label, v.after.label, v.caption] : [];
  return [plan.eyebrow, ...plan.headline, plan.context?.text ?? '', plan.caveat ?? '', plan.hero?.note ?? '', ...visual];
};

describe('job tabs — each tab is its own full-stage view (founder, 2026-12-01)', () => {
  it('gives every job a gated view on every tab, never an empty screen', () => {
    for (const p of world.projects) {
      for (const tab of TABS) {
        const views = jobTabViews(world, p.id, tab, ctx);
        expect(views.length).toBeGreaterThan(0);
        for (const v of views) expect(v.plan.headline.length).toBeGreaterThan(0);
      }
    }
  });

  it('never puts the job photo on a tab other than Overview', () => {
    for (const p of world.projects) {
      for (const tab of TABS) {
        for (const v of jobTabViews(world, p.id, tab, ctx)) {
          if (v.plan.visual.primitive === 'timeline-track') expect(v.plan.visual.photoAssetId).toBeUndefined();
        }
      }
    }
  });

  it('offers alternatives only where there is one to look at', () => {
    expect(jobTabViews(world, 'P-03', 'money', ctx).map((v) => v.label)).toEqual(["Today's plan", 'If you wait', 'If you switch']);
    expect(jobTabViews(world, 'P-01', 'money', ctx).map((v) => v.label)).toEqual(["Today's plan"]);
    expect(jobTabViews(world, 'P-03', 'materials', ctx).map((v) => v.label)).toEqual(['What you ordered', 'Wait or switch?']);
    expect(jobTabViews(world, 'P-01', 'files', ctx)).toHaveLength(1);
  });

  it('shows who is on the job, their work days and equipment from the records', () => {
    const [who] = jobTabViews(world, 'P-03', 'crew', ctx);
    expect(who.plan.intent).toBe('crew_roster');
    // The problem first, in the same sentence as Overview; the cost it means; then the day and the equipment.
    expect(who.plan.headline.join(' ')).toBe('Your membrane now comes Friday, Dec 4 — a day after Crew C needs it.');
    expect(who.plan.context).toEqual({ highlight: '$1,800', text: "If they can't work Thursday, you still pay all five of them — $1,800." });
    expect(who.plan.crewGlyphs).toBe(5);
    expect(who.plan.caveat).toBeUndefined(); // no robot disclaimer
    const v = who.plan.visual;
    expect(v.primitive === 'evidence-list' && v.items.map((i) => [i.tag, i.title, i.detail])).toEqual([
      ['Thu, Dec 3', 'Roof membrane installation', undefined], ['Equipment', 'Membrane welder and scissor lift rental', undefined]]);
  });

  it('says what a calm crew is doing today, without reading out what they do', () => {
    const [who] = jobTabViews(world, 'P-01', 'crew', ctx);
    expect(who.plan.headline.join(' ')).toBe('Crew A is on this job, and nothing is holding them up.');
    expect(who.plan.context?.text).toBe('All four of them are on shingle installation today.');
  });

  it('says plainly when a job has nobody on it', () => {
    const [view] = jobTabViews(world, 'P-05', 'crew', ctx);
    expect(view.plan.headline).toEqual(["You haven't put a crew on this job yet."]);
    expect(view.plan.context?.text).toBe('Site setup is Monday, Dec 7, so you have until then to pick one.');
  });

  it('leads Materials with the late order', () => {
    const [orders] = jobTabViews(world, 'P-03', 'materials', ctx);
    expect(orders.plan.headline.join(' ')).toBe('Your roofing membrane is running late — it now comes Friday, Dec 4.');
  });

  it('reads in plain English on every tab of every job', () => {
    for (const p of world.projects) {
      for (const tab of TABS) {
        for (const v of jobTabViews(world, p.id, tab, ctx)) {
          for (const line of textOf(v.plan)) expect([line, findJargon(line)]).toEqual([line, []]);
        }
      }
    }
  });
});
