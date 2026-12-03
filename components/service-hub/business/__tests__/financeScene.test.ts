import fixture from '../../../../dev/magic-canvas-demo/demo_world.json';
import { financeScene } from '../financeScene';
import type { BusinessWorld } from '../businessWorld';

const world = fixture as unknown as BusinessWorld;
const sum = (s: { cents: number }[]) => s.reduce((n, x) => n + x.cents, 0);

describe('financeScene — Premier Warehouse money, true proportions from the engine', () => {
  it('baseline: slices add up exactly to the $180,000 contract; profit $30,000, 16.7%', () => {
    const s = financeScene(world, 'P-03', 'baseline')!;
    expect(s.contractCents).toBe(18_000_000);
    expect(s.profitCents).toBe(3_000_000);
    expect(s.marginPercent).toBe(16.7);
    expect(sum(s.slices)).toBe(s.contractCents);
    expect(s.proportional).toBe(true);
    expect(s.slices.map((x) => x.kind)).toEqual(['spent', 'committed', 'remaining', 'profit']);
    expect(s.availableSteps).toEqual(['baseline', 'delay', 'switch']);
  });

  it('delay: an idle-crew slice ($1,800) comes out of profit → $28,200, still whole contract', () => {
    const s = financeScene(world, 'P-03', 'delay')!;
    expect(s.slices.find((x) => x.kind === 'idle')?.cents).toBe(180_000);
    expect(s.profitCents).toBe(2_820_000);
    expect(sum(s.slices)).toBe(s.contractCents);
    expect(s.caption).toBe('If the delay holds, five people would be paid to wait for a day.');
    expect(s.note).toBe('This assumes your crew has no other work they could do that day.');
  });

  it('switch: the supplier premium ($230) replaces idle cost → $29,770', () => {
    const s = financeScene(world, 'P-03', 'switch')!;
    expect(s.slices.find((x) => x.kind === 'premium')?.cents).toBe(23_000);
    expect(s.slices.some((x) => x.kind === 'idle')).toBe(false);
    expect(s.profitCents).toBe(2_977_000);
    expect(sum(s.slices)).toBe(s.contractCents);
    expect(s.note).toMatch(/cancel your first order for free/);
  });

  it('jobs without a delay scenario only offer the baseline; unknown jobs return null', () => {
    const s = financeScene(world, 'P-01', 'delay');
    expect(s?.step).toBe('baseline');
    expect(s?.availableSteps).toEqual(['baseline']);
    expect(financeScene(world, 'P-99', 'baseline')).toBeNull();
  });
});
