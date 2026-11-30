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
    expect(r.text).toBe('The roofing membrane now arrives Fri, Dec 4, 2 days late. Crew C’s Thu, Dec 3 shift is at risk.');
  });

  it('states on-track plainly with the next milestone (P-01)', () => {
    expect(projectInsight(project({}), ctx)).toEqual({ tone: 'good', text: 'On track. No late materials or at-risk shifts reported.' });
  });

  it('says honestly when an upcoming job has no crew yet (P-05)', () => {
    const r = projectInsight(project({ id: 'P-05', lifecycle: 'upcoming', health: 'unknown', nextMilestone: 'Mobilize crew', nextMilestoneDate: '2026-12-07' }), ctx);
    expect(r).toEqual({ tone: 'neutral', text: 'Starts Mon, Dec 7. No crew is assigned yet.' });
  });

  it('does not invent a cause for a watch flag (P-04)', () => {
    const r = projectInsight(project({ id: 'P-04', health: 'watch', nextMilestone: 'Siding installation', nextMilestoneDate: '2026-12-11' }), ctx);
    expect(r.tone).toBe('watch');
    expect(r.text).toBe('Flagged to watch in the latest field report. No cause has been recorded yet.');
  });

  it('reports completion without extra claims', () => {
    expect(projectInsight(project({ id: 'P-06', lifecycle: 'completed', nextMilestoneDate: '2026-11-25' }), ctx)).toEqual({ tone: 'good', text: 'Completed on Nov 25.' });
  });
});
