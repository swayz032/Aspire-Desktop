import { projectInsight, type InsightContext, type InsightProject } from '../projectInsight';

// Mirrors the Capital Ridge Construction fixture (dev/magic-canvas-demo/demo_world.json).
const ctx: InsightContext = {
  timezone: 'America/New_York',
  crews: [
    { id: 'C-01', name: 'Crew A · Roofing', headcount: 4 },
    { id: 'C-03', name: 'Crew C · Warehouse', headcount: 5 },
  ],
  orders: [
    { id: 'O-03', projectId: 'P-03', material: 'Specified roofing membrane package', plannedDelivery: '2026-12-02T15:00:00-05:00', reportedDelivery: '2026-12-04T15:00:00-05:00', status: 'delayed' },
    { id: 'O-01', projectId: 'P-01', material: 'Shingles', plannedDelivery: '2026-11-28T10:00:00-05:00', reportedDelivery: '2026-11-28T10:00:00-05:00', status: 'delivered' },
  ],
  schedule: [
    { id: 'S-01', projectId: 'P-01', crewId: 'C-01', task: 'Shingle installation', start: '2026-12-01T08:00:00-05:00', end: '2026-12-01T16:00:00-05:00', status: 'in_progress', dependsOn: [] },
    { id: 'S-03', projectId: 'P-03', crewId: 'C-03', task: 'Roof membrane installation', start: '2026-12-03T08:00:00-05:00', end: '2026-12-03T16:00:00-05:00', status: 'at_risk', dependsOn: ['O-03'] },
    { id: 'S-05', projectId: 'P-05', crewId: null, task: 'Mobilization', start: '2026-12-07T08:00:00-05:00', end: '2026-12-07T12:00:00-05:00', status: 'needs_assignment', dependsOn: [] },
  ],
};
const project = (over: Partial<InsightProject>): InsightProject => ({
  id: 'P-01', lifecycle: 'active', health: 'on_track', nextMilestone: 'Final inspection', nextMilestoneDate: '2026-12-04', ...over,
});

describe('projectInsight', () => {
  it('connects a delayed order to the at-risk crew shift (P-03)', () => {
    const r = projectInsight(project({ id: 'P-03', health: 'attention', nextMilestone: 'Roof membrane installation', nextMilestoneDate: '2026-12-10' }), ctx);
    expect(r.tone).toBe('risk');
    expect(r.text).toBe('Your membrane now comes Friday, Dec 4 — a day after Crew C needs it.');
  });

  it('states on-track plainly with the next milestone (P-01)', () => {
    expect(projectInsight(project({}), ctx)).toEqual({ tone: 'good', text: 'This job is on schedule, and none of your materials are late.' });
  });

  it('says honestly when an upcoming job has no crew yet (P-05)', () => {
    const r = projectInsight(project({ id: 'P-05', lifecycle: 'upcoming', health: 'unknown', nextMilestone: 'Mobilize crew', nextMilestoneDate: '2026-12-07' }), ctx);
    expect(r).toEqual({ tone: 'neutral', text: "This job starts Monday, Dec 7, and you haven't put a crew on it yet." });
  });

  it('does not invent a cause for a watch flag (P-04)', () => {
    const r = projectInsight(project({ id: 'P-04', health: 'watch', nextMilestone: 'Siding installation', nextMilestoneDate: '2026-12-11' }), ctx);
    expect(r.tone).toBe('watch');
    expect(r.text).toBe("Your crew flagged this job to keep an eye on but didn't say why, so ask them.");
  });

  it('reports completion without extra claims', () => {
    expect(projectInsight(project({ id: 'P-06', lifecycle: 'completed', nextMilestoneDate: '2026-11-25' }), ctx)).toEqual({ tone: 'good', text: 'You finished this job on Wednesday, Nov 25.' });
  });

  it('never says "on schedule" when the work runs past the deadline', () => {
    expect(projectInsight(project({ nextMilestoneDate: '2026-11-27' }), ctx)).toEqual({ tone: 'risk', text: 'Your Friday, Nov 27 deadline has slipped — the work now runs to Tuesday, Dec 1.' });
  });

  it('never gives a clean bill to a job that is losing money or falling short', () => {
    const money = (etc: number) => ({ ...ctx, budgets: [{ projectId: 'P-01', contractCents: 4_800_000, actualCostCents: 1_800_000, remainingOpenCommitmentCents: 1_000_000, uncommittedEtcCents: etc, profitFloorCents: 600_000 }] });
    expect(projectInsight(project({}), money(3_500_000))).toEqual({ tone: 'risk', text: "This job is on schedule, but it's set to lose $15,000." });
    expect(projectInsight(project({}), money(1_700_000))).toEqual({ tone: 'watch', text: "This job is on schedule, but it's set to make $3,000 less than the least you wanted." });
    expect(projectInsight(project({}), money(900_000)).tone).toBe('good');
  });
});
