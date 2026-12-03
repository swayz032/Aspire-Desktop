import { readFileSync } from 'fs';
import { join } from 'path';
import { compareSupplierOptions } from '../supplierOptions';
import type { BusinessWorld } from '../businessWorld';

// Build the client read model from the canonical fixture (same shape the dev server sends).
const raw = JSON.parse(readFileSync(join(__dirname, '../../../../dev/magic-canvas-demo/demo_world.json'), 'utf8'));
const world = {
  ...raw,
  asOf: raw.clock,
  quotes: raw.quotes.map((q: Record<string, unknown>) => ({ ...q, supplierName: raw.suppliers.find((v: { id: string }) => v.id === q.supplierId).name })),
  suppliers: raw.suppliers.map((v: { id: string; name: string }) => ({ id: v.id, name: v.name, anchor: { geocodeState: 'unresolved', reason: 'test', schematicXY: [0, 0] } })),
} as unknown as BusinessWorld;

describe('compareSupplierOptions (P-03)', () => {
  const r = compareSupplierOptions(world, 'P-03')!;

  it('anchors the comparison on the at-risk shift that needs the material', () => {
    expect(r.needTask).toBe('Roof membrane installation');
    expect(r.needBy).toBe('2026-12-03T08:00:00-05:00');
    expect(r.baselineProfitCents).toBe(3_000_000);
  });

  it('keeping the late order costs the idle crew: profit $28,200 (fixture delayProfit)', () => {
    const keep = r.options.find((o) => o.kind === 'current')!;
    expect(keep).toMatchObject({ supplierId: 'V-01', beforeNeed: false, idleCostCents: 180_000, profitCents: 2_820_000, priceDeltaCents: 0, profitIsUpperBound: false, confirmed: true });
  });

  it('Gulf Materials arrives before the shift: +$230, profit $29,770 (fixture replacementProfit)', () => {
    const q1 = r.options.find((o) => o.id === 'Q-01')!;
    expect(q1).toMatchObject({ beforeNeed: true, priceDeltaCents: 23_000, idleCostCents: 0, profitCents: 2_977_000, profitIsUpperBound: false, confirmed: false });
  });

  it('Pine Belt is cheaper but arrives even later than the current order: the crew waits two working days, and the profit is an upper bound', () => {
    // Need Thu, Dec 3; Pine Belt delivers Sat, Dec 5 → the crew waits Thu AND Fri (founder fix, 2026-12-01).
    const q2 = r.options.find((o) => o.id === 'Q-02')!;
    expect(q2).toMatchObject({ beforeNeed: false, priceDeltaCents: -36_000, idleDays: 2, idleCostCents: 360_000, profitCents: 2_676_000, profitIsUpperBound: true });
  });

  it('recommends the option with the best profit, and carries the fixture assumptions', () => {
    expect(r.bestId).toBe('Q-01');
    expect(r.assumptions.length).toBeGreaterThan(0);
  });

  it('returns null (no invented comparison) for a project without a late order', () => {
    expect(compareSupplierOptions(world, 'P-01')).toBeNull();
  });
});
