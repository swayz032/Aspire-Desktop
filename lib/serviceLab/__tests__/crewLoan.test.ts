import { previewCrewLoan, type CrewLoanInputs } from '../crewLoan';

const base: CrewLoanInputs = {
  workers: 5, dayHours: 8,
  from: { crew: 'Crew C', headcount: 5, loadedRateCents: 4500, skills: ['membrane'], projectName: 'Premier Warehouse', hasWorkThatDay: false },
  to: { projectName: 'Oakwood Commercial Roof', requiredSkills: ['membrane', 'deck'], remainingLaborHours: 352, crewHeadcount: 4 },
  productivityFactor: 0.85, supervisionAvailable: true,
};

describe('previewCrewLoan (one-day loan)', () => {
  it('lending the whole crew on a day it cannot work turns the wait into progress', () => {
    const r = previewCrewLoan(base);
    expect(r).toMatchObject({ feasible: true, waitCostCents: 180_000, waitCostWithLoanCents: 0, progressHours: 34, daysLeftBefore: 11, daysLeftAfter: 9.9 });
  });
  it('never assumes a borrowed worker is fully productive', () => {
    expect(previewCrewLoan({ ...base, productivityFactor: 0.5 }).progressHours).toBe(20);
  });
  it('people who stay are still paid to wait', () => {
    expect(previewCrewLoan({ ...base, workers: 3 }).waitCostWithLoanCents).toBe(2 * 8 * 4500);
  });
  it('fails closed: wrong skills block the loan', () => {
    const r = previewCrewLoan({ ...base, to: { ...base.to, requiredSkills: ['siding'] } });
    expect([r.feasible, r.progressHours]).toEqual([false, null]);
    expect(r.blockers[0]).toMatch(/not siding/);
  });
  it('fails closed: no lead to supervise blocks; unknown lead is asked, not guessed', () => {
    expect(previewCrewLoan({ ...base, supervisionAvailable: false }).feasible).toBe(false);
    const r = previewCrewLoan({ ...base, supervisionAvailable: null });
    expect([r.feasible, r.missing.map((m) => m.field)]).toEqual([false, ['supervisionAvailable']]);
  });
  it('missing planning figures are reported missing (no time figure invented)', () => {
    const r = previewCrewLoan({ ...base, productivityFactor: null, to: { ...base.to, remainingLaborHours: null } });
    expect([r.feasible, r.progressHours, r.daysLeftAfter]).toEqual([false, null, null]);
    expect(r.missing.map((m) => m.field).sort()).toEqual(['productivityFactor', 'to.remainingLaborHours']);
  });
  it('a crew that still has work that day must keep someone on its own job', () => {
    expect(previewCrewLoan({ ...base, from: { ...base.from, hasWorkThatDay: true } }).blockers[0]).toMatch(/someone has to stay/);
    expect(previewCrewLoan({ ...base, workers: 4, from: { ...base.from, hasWorkThatDay: true } }).feasible).toBe(true);
  });
  it('rejects impossible headcounts', () => {
    expect(previewCrewLoan({ ...base, workers: 0 }).feasible).toBe(false);
    expect(previewCrewLoan({ ...base, workers: 6 }).feasible).toBe(false);
  });
});
