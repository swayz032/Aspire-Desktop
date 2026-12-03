import fixture from '../../../dev/test-tim-lab/demo_world.json';
import {
  previewScheduleChange, scheduleInputsFromWorld,
  type ScheduleChange, type ScheduleInputs, type WorldLike,
} from '..';

const world = fixture as unknown as WorldLike;
const inputs = (change: ScheduleChange): ScheduleInputs => scheduleInputsFromWorld(world, change);
const preview = (change: ScheduleChange) => previewScheduleChange(inputs(change));

describe('schedule what-if (MC-46: dependencies, calendar, conflicts across projects; read-only)', () => {
  it('Premier Warehouse: the membrane install cannot start before the late delivery → earliest is Mon Dec 7', () => {
    const p = preview({ kind: 'wait_for_dependencies', taskId: 'S-03' });
    expect(p.resolved.map((c) => c.kind)).toEqual(['starts_before_dependency']);
    expect(p.resolved[0].message).toBe('Roof membrane installation (Premier Warehouse) is set for Thu Dec 3 8 AM, but the roofing membrane package arrives Fri Dec 4 3 PM.');
    expect(p.moves).toEqual([expect.objectContaining({
      taskId: 'S-03', start: '2026-12-07T08:00:00-05:00', end: '2026-12-07T16:00:00-05:00', slipWorkingDays: 2, reason: 'requested',
    })]);
    expect(p.conflicts).toEqual([]);
    expect(p.milestones).toEqual([expect.objectContaining({ projectId: 'P-03', date: '2026-12-10', slackBefore: 5, slackAfter: 3, atRisk: false })]);
    expect(p.result.paths[0].feasible).toBe(true);
    expect(p.result.status).toBe('complete');
  });

  it('moving it only one day is infeasible: still before the delivery (flagged, not guessed)', () => {
    const p = preview({ kind: 'shift', taskId: 'S-03', workingDays: 1 });
    expect(p.moves[0]).toEqual(expect.objectContaining({ start: '2026-12-04T08:00:00-05:00', slipWorkingDays: 1 }));
    expect(p.conflicts.map((c) => [c.kind, c.existing])).toEqual([['starts_before_dependency', true]]);
    expect(p.result.paths[0].feasible).toBe(false);
    expect(p.result.status).toBe('blocked');
  });

  it('a slip propagates to dependent work and skips the weekend; milestone goes 1 working day late', () => {
    const p = preview({ kind: 'shift', taskId: 'S-01', workingDays: 3 });
    expect(p.moves.map((m) => [m.taskId, m.start, m.slipWorkingDays, m.reason])).toEqual([
      ['S-01', '2026-12-04T08:00:00-05:00', 3, 'requested'],
      ['S-06', '2026-12-07T09:00:00-05:00', 1, 'dependency'],
    ]);
    expect(p.milestones).toEqual([expect.objectContaining({ projectId: 'P-01', slackBefore: 0, slackAfter: -1, atRisk: true })]);
    expect(p.result.outcomes).toEqual(expect.arrayContaining([
      { metric: 'tasks_moved', unit: 'count', value: 2, basis: 'computed' },
      { metric: 'milestone_slack_working_days_P-01', unit: 'days', value: -1, basis: 'computed' },
    ]));
  });

  it('a slip that still fits before its dependents moves nothing else', () => {
    const p = preview({ kind: 'shift', taskId: 'S-01', workingDays: 2 });
    expect(p.moves.map((m) => m.taskId)).toEqual(['S-01']);
    expect(p.milestones[0]).toEqual(expect.objectContaining({ slackAfter: 0, atRisk: false }));
    expect(p.result.paths[0].feasible).toBe(true);
  });

  it('reassigning work shows BOTH projects: double-booking and a skills gap block it', () => {
    const p = preview({ kind: 'reassign', taskId: 'S-02', toCrewId: 'C-04' });
    expect(p.conflicts.map((c) => c.kind).sort()).toEqual(['crew_double_booked', 'skill_mismatch']);
    const clash = p.conflicts.find((c) => c.kind === 'crew_double_booked');
    expect(clash?.projectIds).toEqual(['P-02', 'P-04']);
    expect(clash?.message).toBe('Crew D · Exteriors would be on Deck preparation (Oakwood Commercial Roof) and Trim and siding preparation (Lakeview Exterior Renewal) at the same time on Wed Dec 2.');
    expect(p.milestones.map((m) => m.projectId).sort()).toEqual(['P-02', 'P-04']);
    expect(p.result.paths[0].feasible).toBe(false);
  });

  it('accepting a job: a qualified free crew on the unassigned mobilization resolves the gap', () => {
    const p = preview({ kind: 'reassign', taskId: 'S-05', toCrewId: 'C-01' });
    expect(p.conflicts).toEqual([]);
    expect(p.resolved.map((c) => c.kind)).toEqual(['unassigned']);
    expect(p.result.paths[0].feasible).toBe(true);
  });

  it('holidays on the calendar are skipped', () => {
    const base = inputs({ kind: 'wait_for_dependencies', taskId: 'S-03' });
    const p = previewScheduleChange({ ...base, calendar: { workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], holidays: ['2026-12-07'] } });
    expect(p.moves[0].start).toBe('2026-12-08T08:00:00-05:00');
  });

  it('fails closed: no calendar, unknown delivery date, unknown task → blocked with no invented dates', () => {
    const base = inputs({ kind: 'wait_for_dependencies', taskId: 'S-03' });
    const noCal = previewScheduleChange({ ...base, calendar: null });
    expect(noCal.result.status).toBe('blocked');
    expect(noCal.result.missingInputs.map((m) => m.field)).toEqual(['workingCalendar']);
    expect(noCal.moves).toEqual([]);
    expect(noCal.result.outcomes.every((o) => o.value === null)).toBe(true);

    const noDate = previewScheduleChange({ ...base, orders: base.orders.map((o) => (o.id === 'O-03' ? { ...o, reportedDelivery: null } : o)) });
    expect(noDate.result.missingInputs.map((m) => m.field)).toEqual(['orders.O-03.reportedDelivery']);
    expect(noDate.result.status).toBe('blocked');

    const unknown = preview({ kind: 'shift', taskId: 'S-99', workingDays: 1 });
    expect(unknown.result.paths[0].blockers).toEqual(['There is no task S-99 on the schedule.']);
  });

  it('is deterministic, frozen and never mutates the schedule it reads', () => {
    const before = JSON.stringify(world.schedule);
    const a = preview({ kind: 'shift', taskId: 'S-01', workingDays: 3 });
    const b = preview({ kind: 'shift', taskId: 'S-01', workingDays: 3 });
    expect(a.result.scenarioId).toBe(b.result.scenarioId);
    expect(a.result.scenarioId).not.toBe(preview({ kind: 'shift', taskId: 'S-01', workingDays: 2 }).result.scenarioId);
    expect(Object.isFrozen(a.moves[0])).toBe(true);
    expect(JSON.stringify(world.schedule)).toBe(before);
    expect(a.result.baselineRevision).toBe(world.revision);
  });
});

describe('baselineMilestone (today, no change)', () => {
  it('Premier: last work Thu Dec 3 → 5 working days before the Dec 10 milestone; Westbrook: 0 to spare', () => {
    const { baselineMilestone } = jest.requireActual('..') as typeof import('..');
    const base = scheduleInputsFromWorld(world, { kind: 'shift', taskId: 'S-01', workingDays: 1 });
    expect(baselineMilestone(base, 'P-03')).toEqual(expect.objectContaining({ slackBefore: 5, atRisk: false }));
    expect(baselineMilestone(base, 'P-01')).toEqual(expect.objectContaining({ name: 'Final inspection', slackBefore: 0 }));
    expect(baselineMilestone({ ...base, calendar: null }, 'P-03')).toBeNull();
  });
});
