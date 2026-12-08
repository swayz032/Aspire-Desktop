import fixture from '../../../../dev/magic-canvas-demo/demo_world.json';
import { gatePlan, type CandidatePlan, type CompositionPlan } from '@/lib/magicCanvas/composition';
import type { BusinessWorld } from '../businessWorld';
import { composeCandidate, composeScene, knownIdsOf } from '../composition/director';

const world = fixture as unknown as BusinessWorld;
const DESK = { viewportWidth: 1440, reducedMotion: false };
const ok = (r: ReturnType<typeof composeScene>): CompositionPlan => { if (!r.ok) throw new Error(JSON.stringify(r.violations)); return r.plan; };

describe('Director — reference compositions come from data (Visual Direction Kit 01–04)', () => {
  it('01 money: $30,000 hero, 16.7% centre, $2,000 above the $28,000 floor, slices = contract', () => {
    const p = ok(composeScene(world, { intent: 'cost_composition', projectId: 'P-03' }, DESK));
    // One whole sentence with the amount inside it (founder, 2026-12-01: no cut-off sentences), and the known risk.
    expect(p.headline).toEqual(['You should make $30,000 on this job.']);
    expect(p.hero).toEqual({ kind: 'currency', cents: 3_000_000, inline: true, note: "That's what's left of the $180,000 after this job's costs. If the late roofing membrane leaves your crew waiting, that drops to $28,200." });
    expect(p.context).toEqual({ highlight: '$2,000 ahead', text: "The least you wanted to make was $28,000, so you're $2,000 ahead." });
    expect(p.provenance).toBe('Current plan');
    if (p.visual.primitive !== 'proportion-donut') throw new Error('expected donut');
    expect(p.visual.center.percent).toBe(16.7);
    expect(p.visual.slices.map((s) => s.label)).toEqual(['Spent so far', 'Agreed, not paid yet', 'Still to spend', 'Your profit']);
    // Each legend row explains itself, amount inside (founder, 2026-12-01: labels alone "don't tell what's going on").
    expect(p.visual.slices.map((s) => s.explain)).toEqual([
      "You've already spent $49,000 on this job.", "You've agreed to pay $48,000 more but haven't paid it yet.",
      'You expect to spend $53,000 more to finish the job.', 'That leaves you $30,000 — your profit.']);
    expect(p.visual.slices.reduce((n, s) => n + s.cents, 0)).toBe(p.visual.totalCents);
  });

  it('02 compare: "Switching to Gulf Materials would leave you $1,570 better off." — two options on one scale, switch highlighted, what-if with caveat', () => {
    const p = ok(composeScene(world, { intent: 'compare_outcomes', projectId: 'P-03' }, DESK));
    expect(p.headline.join(' ')).toBe('Switching to Gulf Materials would leave you $1,570 better off.');
    expect(p.hero).toBeNull();
    expect(p.provenance).toBe('What-if');
    expect(p.caveat).toMatch(/^Before you switch/);
    if (p.visual.primitive !== 'compare-pair') throw new Error('expected compare');
    expect(p.visual.options.map((o) => [o.value, o.selected])).toEqual([[2_820_000, false], [2_977_000, true]]);
    expect(p.visual.options[1].footnote).toBe('It could arrive Wednesday, Dec 2, if they confirm.');
    expect(p.visual.options.map((o) => o.detail)).toEqual(["You'd pay your crew $1,800 to wait.", "You'd pay $230 more for the roofing membrane."]);
    // The accent is labelled, and the bars' scale is stated once for both options (VD-09 D10/D11/N4).
    expect(p.visual.options.map((o) => o.tag)).toEqual([undefined, 'More profit']);
    expect(p.context).toEqual({ text: "Each bar is the profit you'd make, out of the $30,000 you planned on." });
  });

  it("03 schedule: \"Your late roofing membrane puts Thursday's work at risk.\" — $1,800 with its maths, dated points, one accent", () => {
    const p = ok(composeScene(world, { intent: 'time_dependency', projectId: 'P-03' }, DESK));
    expect(p.headline.join(' ')).toBe('Your delayed roofing membrane puts the work on Thursday, Dec 3 at risk.');
    expect(p.hero).toBeNull();
    expect(p.context).toEqual({ highlight: '$1,800', text: "If Crew C can't work, you still pay $1,800 — that's five people for 8 hours at $45 an hour." });
    expect(p.caveat).toBe('Your deadline for this work is Thursday, Dec 10, six days after the membrane arrives.');
    expect(p.crewGlyphs).toBe(5);
    if (p.visual.primitive !== 'timeline-track') throw new Error('expected timeline');
    expect(p.visual.points.map((x) => [x.date, x.label, x.accent])).toEqual([['Dec 2', 'Membrane was due', false], ['Dec 3', "Crew C's work day", true], ['Dec 4', 'Membrane arrives', false]]);
  });

  it('04 evidence: "Gulf Materials could deliver sooner, but hasn\'t confirmed stock." — three records, E-08 highlighted, synthetic provenance', () => {
    const p = ok(composeScene(world, { intent: 'evidence', projectId: 'P-03' }, DESK));
    expect(p.headline.join(' ')).toBe("Gulf Materials could beat your order by two days, but hasn't confirmed stock.");
    expect(p.hero).toBeNull(); // the records are the subject; no hero repeating the highlighted card (VD-09 D12)
    expect(p.provenance).toBe('Synthetic research');
    if (p.visual.primitive !== 'evidence-list') throw new Error('expected evidence');
    expect(p.visual.items.map((i) => [i.key, i.title, i.highlighted])).toEqual([
      ['E-07', 'Your order from Capital Roofing Supply', false], ['E-08', 'Gulf Materials quoted $4,480', true], ['E-09', 'Pine Belt Building Supply quoted $3,890', false]]);
  });
});

describe('Director — generalises, never a fixed story', () => {
  it('VD-01 the same money primitive works for another job; a non-delay schedule scene works too', () => {
    const p = ok(composeScene(world, { intent: 'cost_composition', projectId: 'P-01' }, DESK));
    if (p.visual.primitive !== 'proportion-donut') throw new Error('expected donut');
    expect(p.visual.totalCents).toBe(4_800_000);
    expect(p.visual.slices.reduce((n, s) => n + s.cents, 0)).toBe(4_800_000);
    const s = ok(composeScene(world, { intent: 'time_dependency', projectId: 'P-01' }, DESK));
    expect(s.headline).toEqual(['Your final inspection is Friday, Dec 4.']);
    // No spare days: no zero-sized number — one plain sentence that says what would move.
    expect(s.hero).toBeNull();
    expect(s.context?.text).toBe("There's no room to spare — if shingle installation runs late, your final inspection moves too.");
  });

  it('VD-02 a loss-making job never gets a fake donut — readable table instead, and the loss is listed', () => {
    const losing = structuredClone(world);
    const b = losing.budgets.find((x) => x.projectId === 'P-04')!;
    (b as { uncommittedEtcCents: number }).uncommittedEtcCents += 3_000_000;
    const r = composeScene(losing, { intent: 'cost_composition', projectId: 'P-04' }, DESK);
    const p = ok(r);
    expect(p.headline).toEqual(['This job is set to lose $23,000.']);
    expect(p.visual.primitive).toBe('number-table');
    expect(r.violations.map((v) => v.code)).toContain('CHART_NOT_TRUTHFUL');
    if (p.visual.primitive !== 'number-table') throw new Error('expected table');
    expect(p.visual.rows.some((row) => row.value.startsWith('−$'))).toBe(true);
  });

  it('VD-05 a bento-style candidate is simplified to one hero, one visual, one accent', () => {
    const c = composeCandidate(world, { intent: 'cost_composition', projectId: 'P-03' }) as CandidatePlan;
    const donut = c.visuals[0];
    if (donut.primitive !== 'proportion-donut') throw new Error('expected donut');
    const bento: CandidatePlan = {
      ...c,
      heroes: [...c.heroes, { kind: 'currency', cents: 3_000_000 }, { kind: 'count', value: 45, unit: '%' }],
      visuals: [{ ...donut, slices: donut.slices.map((s) => ({ ...s, tone: 'accent' as const })) }, { primitive: 'evidence-list', items: [] }, { primitive: 'number-table', caption: 'More figures', rows: [] }],
    };
    const r = gatePlan(bento, { knownIds: knownIdsOf(world), ...DESK });
    if (!r.ok) throw new Error('expected simplified plan');
    expect(r.plan.visual.primitive).toBe('proportion-donut');
    expect(r.plan.hero).toEqual(c.heroes[0]);
    if (r.plan.visual.primitive !== 'proportion-donut') throw new Error('expected donut');
    expect(r.plan.visual.slices.filter((s) => s.tone === 'accent')).toHaveLength(1);
    expect(r.violations.map((v) => v.code)).toEqual(expect.arrayContaining(['ONE_VISUAL', 'INELIGIBLE_VISUAL', 'ONE_HERO', 'ONE_ACCENT']));
  });

  it('rejects invented references and over-long copy instead of rendering them', () => {
    const c = composeCandidate(world, { intent: 'evidence', projectId: 'P-03' }) as CandidatePlan;
    expect(gatePlan({ ...c, refs: [...c.refs, 'Q-99'] }, { knownIds: knownIdsOf(world), ...DESK })).toEqual(expect.objectContaining({ ok: false }));
    expect(gatePlan({ ...c, headline: ['A headline that is far too long to sit on the stage without wrapping'] }, { knownIds: knownIdsOf(world), ...DESK }).ok).toBe(false);
  });

  it('reduced motion and narrow screens simplify instead of shrinking', () => {
    const p = ok(composeScene(world, { intent: 'time_dependency', projectId: 'P-03' }, { viewportWidth: 600, reducedMotion: true }));
    expect(p.motion).toBe('none');
    if (p.visual.primitive !== 'timeline-track') throw new Error('expected timeline');
    expect(p.visual.photoAssetId).toBeUndefined();
  });

  it('an unquoted price is never shown as $0: compare refuses, evidence says so and drops the price hero', () => {
    const unpriced = structuredClone(world);
    (unpriced.quotes.find((q) => q.id === 'Q-02') as { priceCents: number | null }).priceCents = null;
    const cmp = ok(composeScene(unpriced, { intent: 'compare_outcomes', projectId: 'P-03' }, DESK));
    expect(cmp.headline.join(' ')).toBe("You can't compare these yet — one price is missing.");
    if (cmp.visual.primitive !== 'number-table') throw new Error('expected readable rows, not a chart');
    expect(cmp.visual.rows.map((r) => r.value)).toEqual(['$4,250, due Fri, Dec 4', '$4,480, could arrive Wed, Dec 2', 'No price yet, could arrive Sat, Dec 5']);
    expect(cmp.caveat).toMatch(/^Ask .+ for a price/);
    const p = ok(composeScene(unpriced, { intent: 'evidence', projectId: 'P-03', evidenceIds: ['E-09'] }, DESK));
    if (p.visual.primitive !== 'evidence-list') throw new Error('expected evidence');
    expect(p.visual.items.find((i) => i.key === 'E-09')?.title).toBe("Pine Belt Building Supply hasn't given a price");
    expect(JSON.stringify(p)).not.toMatch(/\$0\b/);
    expect(p.hero).toBeNull();
    expect(p.headline.join(' ')).toBe('Pine Belt Building Supply has no price yet and would deliver a day after your order.');
  });

  it('VD-04 stale research keeps its age visible and asks for re-confirmation', () => {
    const stale = structuredClone(world);
    (stale.evidence.find((e) => e.id === 'E-09') as { asOf: string }).asOf = '2026-11-19T08:00:00-05:00'; // 12 days before the clock
    const p = ok(composeScene(stale, { intent: 'evidence', projectId: 'P-03', evidenceIds: ['E-09'] }, DESK));
    if (p.visual.primitive !== 'evidence-list') throw new Error('expected evidence');
    expect(p.visual.items.find((i) => i.key === 'E-09')?.tag).toBe('Quote · 12 days old');
    expect(p.visual.items.find((i) => i.key === 'E-08')?.tag).toBe('Quote');
    expect(p.caveat).toBe("Pine Belt Building Supply's quote is 12 days old. Ask them to confirm it before you choose.");
  });

  it('jobs with nothing to show return a reported refusal, not an empty scene', () => {
    const r = composeScene(world, { intent: 'compare_outcomes', projectId: 'P-01' }, DESK);
    expect(r.ok).toBe(false);
    expect(r.violations[0].code).toBe('NO_DATA');
  });
});

describe('VD-07 cross-domain: workforce + time + money from the same primitives', () => {
  it('2 workers Oakwood → Premier: ONE subject — the headline answer with units, cost as one line, both jobs\' days left', () => {
    const p = ok(composeScene(world, { intent: 'workforce_move', projectId: 'P-03', fromProjectId: 'P-02', workers: 2 }, DESK));
    expect(p.headline.join(' ')).toBe('This job would finish 1.8 working days sooner, and Oakwood 11 working days later.');
    // The other job's own deadline, counted for the owner: 11 working days later breaks Oakwood's Friday, Dec 11.
    // The days are planning estimates of ALL remaining work — never compared with the next deadline (no such claim).
    expect(p.caveat).toBe('This is just a preview, so nobody has been moved. The days are your planning estimates of all the work left on each job. Borrowed workers are usually a bit slower at first.');
    expect(p.hero).toBeNull(); // no competing hero figure (VD-09 D1)
    expect(p.crewGlyphs).toBeUndefined(); // glyphs only echoed the eyebrow
    expect(p.context).toEqual({ highlight: '$627', text: 'This move would cost you about $627 extra while they learn the site, and $800 of their pay would move to this job.' });
    expect(p.provenance).toBe('What-if');
    if (p.visual.primitive !== 'compare-pair') throw new Error('expected compare-pair');
    expect(p.visual.unit).toBe('working_days');
    expect(p.visual.options.map((o) => [o.key, o.value, o.selected, o.tag, o.detail])).toEqual([
      ['P-03', 5.2, true, 'Gets two workers', "That's down from 7 days of work."], ['P-02', 22, false, 'Gives two workers', "That's up from 11 days of work."]]);
    expect(p.visual.scaleMax).toBe(22);
    expect(p.visual.options.every((o) => o.footnote === undefined)).toBe(true);
  });

  it('a move the engine blocks (unqualified crew) gives the reason as a sentence and names a crew that can do it', () => {
    const p = ok(composeScene(world, { intent: 'workforce_move', projectId: 'P-03', fromProjectId: 'P-04', workers: 1 }, DESK));
    expect(p.headline).toEqual(["That move won't work, and here's why."]);
    expect(p.eyebrow).toBe('Crew move · not possible');
    expect(p.visual.primitive).toBe('number-table');
    if (p.visual.primitive !== 'number-table') throw new Error('expected table');
    expect(p.visual.rows[0].label).toBe('Reason');
    expect(p.visual.rows[0].value).toMatch(/can't do/);
    expect(p.visual.rows[0].value).not.toMatch(/·/); // the owner's name for the crew, not the record's
    expect(p.context).toEqual({ highlight: 'Crew B', text: 'Crew B, on Oakwood Commercial Roof, has the membrane skills this job needs.' });
  });
});
