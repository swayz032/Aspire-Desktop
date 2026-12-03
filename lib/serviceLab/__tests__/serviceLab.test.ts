import fixture from '../../../dev/test-tim-lab/demo_world.json';
import {
  CALCULATION_VERSION, SERVICE_LAB_DESTINATION, ServiceLabInputError,
  createScenarioHandoff, crewTransferInputsFromWorld, delayInputsFromWorld, evaluateBudget, formatUsd,
  isDelayPreview, isHandoffStale, laborCostCents, marginBasisPoints, previewCrewTransfer, previewMaterialDelay,
  stableHash, type DelayPreview, type WorldLike,
} from '..';

const world = () => structuredClone(fixture) as unknown as WorldLike;
const delay = (w: WorldLike = world()): DelayPreview => {
  const inputs = delayInputsFromWorld(w, 'P-03');
  if (!inputs) throw new Error('P-03 inputs missing');
  const p = previewMaterialDelay(inputs);
  if (!isDelayPreview(p)) throw new Error('P-03 preview blocked');
  return p;
};
const value = (outcomes: { metric: string; value: number | null }[], metric: string) => outcomes.find((o) => o.metric === metric)?.value;

describe('money primitives', () => {
  it('labor cost is exact in cents and reports rounding', () => {
    expect(laborCostCents(5, 8, 4500)).toEqual({ cents: 180000, rounded: false });
    expect(laborCostCents(1, 0.25, 4501)).toEqual({ cents: 1125, rounded: true });
  });
  it('rejects floats, negatives and non-quarter hours', () => {
    expect(() => laborCostCents(5, 8, 45.5)).toThrow(ServiceLabInputError);
    expect(() => laborCostCents(-1, 8, 4500)).toThrow(ServiceLabInputError);
    expect(() => laborCostCents(5, 8.1, 4500)).toThrow(ServiceLabInputError);
  });
  it('margin needs a positive contract', () => {
    expect(marginBasisPoints(3000000, 18000000)).toBe(1667);
    expect(marginBasisPoints(100, 0)).toBeNull();
    expect(marginBasisPoints(100, -5)).toBeNull();
  });
  it('formats dollars', () => {
    expect(formatUsd(2977000)).toBe('$29,770');
    expect(formatUsd(-36000)).toBe('-$360');
    expect(formatUsd(62687)).toBe('$626.87');
  });
});

describe('budget (projectBudgetService / projectMarginService equivalent)', () => {
  const b03 = () => fixture.budgets.find((b) => b.projectId === 'P-03')!;
  it('P-03: EAC = actual + open + ETC; profit, margin and floor headroom', () => {
    const v = evaluateBudget(b03());
    expect(v.status).toBe('complete');
    expect(v.eacCents).toBe(15000000);
    expect(v.projectedProfitCents).toBe(3000000);
    expect(v.marginBasisPoints).toBe(1667);
    expect(v.floorHeadroomCents).toBe(200000);
    expect(v.belowFloor).toBe(false);
    expect(v.discrepancies).toEqual([]);
    // Conservation: components sum to EAC; EAC + profit = contract.
    expect(v.components.actualCents! + v.components.openCommitmentCents! + v.components.uncommittedEtcCents!).toBe(v.eacCents);
    expect(v.eacCents! + v.projectedProfitCents!).toBe(b03().contractCents);
  });
  it('reserve is reported separately and never added to EAC', () => {
    const v = evaluateBudget(b03());
    expect(v.reserve).toEqual({ cents: 200000, includedInEac: false });
    expect(v.eacCents).toBe(15000000);
  });
  it('missing ETC blocks instead of being treated as zero', () => {
    const v = evaluateBudget({ ...b03(), uncommittedEtcCents: null });
    expect(v.status).toBe('blocked');
    expect(v.eacCents).toBeNull();
    expect(v.projectedProfitCents).toBeNull();
    expect(v.missingInputs.map((m) => m.field)).toEqual(['uncommittedEtcCents']);
  });
  it('missing contract keeps EAC but makes profit conditional', () => {
    const v = evaluateBudget({ ...b03(), contractCents: undefined });
    expect(v.status).toBe('conditional');
    expect(v.eacCents).toBe(15000000);
    expect(v.projectedProfitCents).toBeNull();
  });
  it('rejects negative and fractional amounts', () => {
    expect(() => evaluateBudget({ ...b03(), actualCostCents: -1 })).toThrow(ServiceLabInputError);
    expect(() => evaluateBudget({ ...b03(), actualCostCents: 10.5 })).toThrow(ServiceLabInputError);
  });
  it('surfaces a stored EAC that disagrees with its components', () => {
    expect(evaluateBudget({ ...b03(), eacCents: 14999999 }).discrepancies).toHaveLength(1);
  });
  it('hypothetical extra cost never touches the record and flags the floor', () => {
    const record = b03();
    const before = JSON.stringify(record);
    const v = evaluateBudget(record, 250000);
    expect(v.projectedProfitCents).toBe(2750000);
    expect(v.belowFloor).toBe(true);
    expect(v.floorHeadroomCents).toBe(-50000);
    expect(JSON.stringify(record)).toBe(before);
  });
});

describe('material delay (verified P-03 regression)', () => {
  it('reproduces the reviewed fixture arithmetic exactly', () => {
    const p = delay();
    const byId = Object.fromEntries(p.options.map((o) => [o.id, o]));
    expect(p.idleCostCents).toBe(180000); // 5 × 8 h × $45
    expect(byId['O-03'].profitCents).toBe(2820000); // accept delay $28,200
    expect(byId['Q-01'].priceDeltaCents).toBe(23000); // premium $230
    expect(byId['Q-01'].profitCents).toBe(2977000); // replace $29,770
    expect(p.bestAlternative).toEqual({ id: 'Q-01', premiumCents: 23000, netAvoidedCents: 157000 }); // $1,570
    // Pine Belt (Sat, Dec 5) arrives after your own order: the crew waits Thu, Dec 3 AND Fri, Dec 4 — two working
    // days ($3,600), not one. $30,000 + $360 cheaper − $3,600 = $26,760 (founder fix, 2026-12-01).
    expect(byId['Q-02'].idleDays).toBe(2);
    expect(byId['Q-02'].profitCents).toBe(2676000);
    expect(byId['O-03'].idleDays).toBe(1);
    expect(byId['Q-02'].profitIsUpperBound).toBe(true);
    expect(p.bestId).toBe('Q-01');
    const sc = fixture.delayScenario;
    expect([p.idleCostCents, byId['O-03'].profitCents, byId['Q-01'].profitCents]).toEqual([sc.potentialIdleCostCents, sc.delayProfitCents, sc.replacementProfitCents]);
  });
  it('is a conditional result with provenance, never "complete" while quotes are unconfirmed', () => {
    const { result } = delay();
    expect(result.status).toBe('conditional');
    expect(result.calculationVersion).toBe(CALCULATION_VERSION);
    expect(result.provenance.sourceIds).toEqual(expect.arrayContaining(['P-03', 'O-03', 'S-03', 'Q-01', 'Q-02']));
    expect(result.paths.find((p) => p.id === 'Q-01')!.assumptions).toContain('Stock, the right material and the price are not confirmed yet');
    expect(Object.isFrozen(result)).toBe(true);
  });
  it('data mutation (8 → 16 idle hours) recomputes and changes the scenario identity', () => {
    const w = world();
    w.delayScenario!.affectedHoursPerWorker = 16;
    w.revision += 1;
    const p = delay(w);
    expect(p.idleCostCents).toBe(360000); // $3,600
    expect(p.result.scenarioId).not.toBe(delay().result.scenarioId);
    expect(p.result.baselineRevision).toBe(2);
  });
  it('is deterministic and does not mutate its inputs', () => {
    const inputs = delayInputsFromWorld(world(), 'P-03')!;
    const before = JSON.stringify(inputs);
    const a = previewMaterialDelay(inputs);
    const b = previewMaterialDelay(inputs);
    expect(stableHash(a)).toBe(stableHash(b));
    expect(JSON.stringify(inputs)).toBe(before);
  });
  it('blocks (no invented idle cost) when the crew rate is unknown', () => {
    const w = world();
    w.crews = w.crews.map((c) => ({ ...c, loadedHourlyRatePerWorkerCents: undefined }));
    delete w.delayScenario!.loadedRateCents;
    const p = previewMaterialDelay(delayInputsFromWorld(w, 'P-03')!);
    expect(isDelayPreview(p)).toBe(false);
    expect(p.result.status).toBe('blocked');
    expect(p.result.missingInputs.map((m) => m.field)).toContain('idle.loadedRateCents');
  });
  it('returns null for a project with no delayed order', () => {
    expect(delayInputsFromWorld(world(), 'P-01')).toBeNull();
  });
});

describe('crew transfer what-if (both projects, non-linear)', () => {
  const run = (q: Parameters<typeof crewTransferInputsFromWorld>[1], w: WorldLike = world()) => previewCrewTransfer(crewTransferInputsFromWorld(w, q)!);

  it('2 workers Oakwood → Premier: time saved on one, time lost on the other, ramp-up cost', () => {
    const r = run({ fromProjectId: 'P-02', toProjectId: 'P-03', workers: 2 });
    expect(r.status).toBe('complete');
    expect(r.paths[0].feasible).toBe(true);
    expect(value(r.outcomes, 'working_days_left_P-03_before')).toBe(7);
    expect(value(r.outcomes, 'working_days_left_P-03_after')).toBe(5.2); // 280 ÷ (40 + 2×8×0.85)
    expect(value(r.outcomes, 'days_saved_P-03')).toBe(1.8);
    expect(value(r.outcomes, 'working_days_left_P-02_before')).toBe(11);
    expect(value(r.outcomes, 'working_days_left_P-02_after')).toBe(22); // 352 ÷ 16
    expect(value(r.outcomes, 'days_added_P-02')).toBe(11);
    expect(value(r.outcomes, 'ramp_up_cost_P-03')).toBe(62687); // 5.2239 d × 2 × 8 h × 15% × $50
    expect(value(r.paths[0].outcomes, 'labor_cost_moved_to_P-03')).toBe(80000); // 2 × 8 h × $50 for the S-03 shift
  });
  it('more workers do not scale linearly (diminishing days saved per worker)', () => {
    const one = value(run({ fromProjectId: 'P-02', toProjectId: 'P-03', workers: 1 }).outcomes, 'days_saved_P-03')!;
    const two = value(run({ fromProjectId: 'P-02', toProjectId: 'P-03', workers: 2 }).outcomes, 'days_saved_P-03')!;
    expect(two).toBeLessThan(one * 2);
  });
  it('blocks a cross-trade move (shingles crew onto membrane work)', () => {
    const r = run({ fromProjectId: 'P-01', toProjectId: 'P-03', workers: 1 });
    expect(r.status).toBe('blocked');
    expect(r.paths[0].blockers.join(' ')).toMatch(/can't do/);
    expect(value(r.outcomes, 'days_saved_P-03')).toBeNull();
  });
  it('blocks emptying the source crew', () => {
    expect(run({ fromProjectId: 'P-02', toProjectId: 'P-03', workers: 4 }).status).toBe('blocked');
  });
  it('blocks when no lead can supervise', () => {
    expect(run({ fromProjectId: 'P-02', toProjectId: 'P-03', workers: 2, supervisionAvailable: false }).status).toBe('blocked');
  });
  it('without planning estimates the time impact is missing — asked for, not guessed', () => {
    const w = world();
    w.workforcePlanning = null;
    const r = run({ fromProjectId: 'P-02', toProjectId: 'P-03', workers: 2 }, w);
    expect(r.status).toBe('conditional');
    expect(value(r.outcomes, 'days_saved_P-03')).toBeNull();
    expect(r.missingInputs.map((m) => m.field)).toEqual(expect.arrayContaining(['productivityFactor', 'to.remainingLaborHours', 'from.remainingLaborHours', 'supervisionAvailable']));
    expect(r.missingInputs.every((m) => m.ask.length > 0)).toBe(true);
  });
  it('returns null when a side has no crew (unassigned upcoming job)', () => {
    expect(crewTransferInputsFromWorld(world(), { fromProjectId: 'P-05', toProjectId: 'P-03', workers: 1 })).toBeNull();
  });
});

describe('scenario handoff to the dedicated Service Lab (contract only)', () => {
  it('is immutable and carries scenario, revision, evidence, assumptions and the chosen path', () => {
    const { result } = delay();
    const h = createScenarioHandoff(result, 'Q-01');
    expect(Object.isFrozen(h)).toBe(true);
    expect(h.scenarioId).toBe(result.scenarioId);
    expect(h.baselineRevision).toBe(1);
    expect(h.selectedPathId).toBe('Q-01');
    expect(h.evidenceIds.length).toBeGreaterThan(0);
    expect(h.assumptions.length).toBeGreaterThan(0);
    expect(h.resultHash).toBe(stableHash(result));
  });
  it('rejects an unknown path and detects stale revisions', () => {
    const { result } = delay();
    expect(() => createScenarioHandoff(result, 'Q-99')).toThrow();
    expect(isHandoffStale(createScenarioHandoff(result), 2)).toBe(true);
    expect(isHandoffStale(createScenarioHandoff(result), 1)).toBe(false);
  });
  it('reports the destination honestly as unavailable', () => {
    expect(SERVICE_LAB_DESTINATION.available).toBe(false);
  });
});
