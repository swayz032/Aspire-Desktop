import fixture from '../../../../dev/magic-canvas-demo/demo_world.json';
import type { BusinessWorld } from '../businessWorld';
import { buildAgenda } from '../agenda';
import { findJargon } from '../copy';

const world = fixture as unknown as BusinessWorld;

describe('Operations Agenda — what an expert ops manager raises today (spec §4.1)', () => {
  const agenda = buildAgenda(world);

  it('ranks the demo world: Premier delay, then Southgate with no crew, then the Lakeview flag', () => {
    expect(agenda.allGood).toBe(false);
    expect(agenda.items.map((i) => [i.trigger, i.subjectId])).toEqual([
      ['late_material', 'P-03'], ['unassigned_work', 'P-05'], ['watch_flag', 'P-04'],
    ]);
  });

  it('the late material item carries the engine numbers and a computed recommendation', () => {
    const late = agenda.items[0];
    expect(late.urgentWithin2Days).toBe(true);
    expect(late.moneyAtRiskCents).toBe(180_000);
    expect(late.workersAffected).toBe(5);
    expect(late.facts.what).toBe("The roofing membrane for Premier Warehouse is running two days late. It's now due Friday, Dec 4.");
    expect(late.facts.why).toBe('Crew C has 5 people set to install it on Thursday.');
    expect(late.facts.impact).toBe("If the delay holds, we'll have 5 people getting paid to wait for a day. That's $1,800, which still leaves $28,200 profit, $200 above your minimum.");
    expect(late.recommendation).toEqual({
      action: 'Switch to Gulf Materials',
      reason: "They can get it there Wednesday, before the crew needs it. It costs $230 more but keeps about $1,570 more profit. They haven't confirmed they have it yet, so I'd call them first.",
      confidence: 'unconfirmed',
    });
    expect(late.decision).toEqual({ question: 'Switch to Gulf Materials once they confirm they have it?', recommended: 'Yes' });
    expect(late.scene).toEqual({ intent: 'time_dependency', projectId: 'P-03' });
    expect(late.decisionScene).toEqual({ intent: 'compare_outcomes', projectId: 'P-03' });
    expect(late.evidenceIds).toEqual(['E-07', 'E-08']);
  });

  it('unassigned work recommends a crew whose skills match and who is free that day', () => {
    const open = agenda.items[1];
    expect(open.facts.what).toBe('Southgate Facility Roof starts Monday, Dec 7, and nobody is on it yet.');
    expect(open.recommendation).toEqual({ action: 'Put Crew A on it', reason: "They know shingles and they're free that day.", confidence: 'confirmed' });
    expect(open.decision).toEqual({ question: 'Put Crew A on the Southgate Facility Roof site setup?', recommended: 'Yes' });
    expect(open.urgentWithin2Days).toBe(false);
  });

  it('a watch flag with no recorded reason asks the crew instead of guessing', () => {
    const watch = agenda.items[2];
    expect(watch.facts.why).toBe("They didn't record a reason.");
    expect(watch.recommendation.action).toBe('Ask the Lakeview Exterior Renewal crew lead what is going on');
    expect(watch.decision).toBeUndefined();
  });

  it('ids are stable across calls and change when the facts change', () => {
    expect(buildAgenda(world).items.map((i) => i.id)).toEqual(agenda.items.map((i) => i.id));
    const later = structuredClone(world);
    later.orders.find((o) => o.id === 'O-03')!.reportedDelivery = '2026-12-07T15:00:00-05:00';
    expect(buildAgenda(later).items[0].id).not.toBe(agenda.items[0].id);
  });

  it('profit close to the minimum is raised when nothing else covers that job', () => {
    const tight = structuredClone(world);
    tight.budgets.find((b) => b.projectId === 'P-01')!.profitFloorCents = 1_050_000; // $11,000 profit, $500 of room
    const item = buildAgenda(tight).items.find((i) => i.trigger === 'profit_low')!;
    expect(item.subjectId).toBe('P-01');
    expect(item.facts.why).toBe("There's only $500 of room left.");
    expect(item.scene).toEqual({ intent: 'cost_composition', projectId: 'P-01' });
  });

  it('a missing price means "get the price first", never a switch decision', () => {
    const unpriced = structuredClone(world);
    unpriced.quotes.find((q) => q.id === 'Q-02')!.priceCents = null;
    const late = buildAgenda(unpriced).items.find((i) => i.trigger === 'late_material')!;
    expect(late.recommendation.action).toBe('Get a price from Pine Belt Building Supply');
    expect(late.decision).toBeUndefined();
  });

  it('nothing wrong → all good, with what is on track', () => {
    const calm = structuredClone(world);
    calm.orders.forEach((o) => { o.reportedDelivery = o.plannedDelivery; o.status = 'confirmed'; });
    calm.schedule.forEach((s) => { if (!s.crewId) { s.crewId = 'C-01'; s.status = 'scheduled'; } });
    calm.projects.forEach((p) => { if (p.health === 'watch' || p.health === 'attention') p.health = 'on_track'; });
    calm.delayScenario = null as unknown as BusinessWorld['delayScenario'];
    // Premier's profit is only $2,000 above its minimum (under the 10% cushion) — a calm world has real room.
    calm.budgets.find((b) => b.projectId === 'P-03')!.profitFloorCents = 2_000_000;
    const a = buildAgenda(calm);
    expect(a.allGood).toBe(true);
    expect(a.items).toEqual([]);
    expect(a.onTrack[0]).toBe('Westbrook Roof Renewal is on track. Next up: final inspection on Friday, Dec 4.');
  });

  it('every word is plain English', () => {
    for (const i of agenda.items) {
      const text = [i.subjectName, ...Object.values(i.facts), i.recommendation.action, i.recommendation.reason, i.decision?.question ?? ''].join(' ');
      expect({ id: i.id, jargon: findJargon(text) }).toEqual({ id: i.id, jargon: [] });
    }
  });
});
