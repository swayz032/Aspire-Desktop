/**
 * Living Financial Intelligence — scene data (Magic Canvas V1.2 W1, guided). Pure: everything comes from the
 * Service Lab engine (evaluateBudget + the material-delay comparison), so the scene, Tim and the Money card can
 * never disagree. Slices are TRUE proportions of the contract; if they don't add up exactly, no chart is drawn.
 */
import { evaluateBudget } from '@/lib/serviceLab';
import type { BusinessWorld } from './businessWorld';
import { compareSupplierOptions } from './supplierOptions';
import { MONEY, countOf, moneyCopy, plainSupplier, switchConditions } from './copy';

export type FinanceStep = 'baseline' | 'delay' | 'switch';
export type SliceKind = 'spent' | 'committed' | 'remaining' | 'idle' | 'premium' | 'profit';
export type Slice = { kind: SliceKind; label: string; cents: number };

export type FinanceScene = {
  projectId: string;
  step: FinanceStep;
  contractCents: number;
  profitCents: number;
  marginPercent: number;
  slices: Slice[];
  /** Slices add up to the contract exactly → safe to draw as proportions. */
  proportional: boolean;
  floorCents: number | null;
  /** Profit above (+) or below (−) the floor. */
  floorHeadroomCents: number | null;
  caption: string;
  /** Conditions the scenario depends on (shown small; never hidden). */
  note: string | null;
  availableSteps: FinanceStep[];
};

const usd = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export function financeScene(world: BusinessWorld, projectId: string, step: FinanceStep): FinanceScene | null {
  const budget = world.budgets.find((b) => b.projectId === projectId);
  if (!budget) return null;
  const v = evaluateBudget(budget);
  const { actualCents, openCommitmentCents, uncommittedEtcCents } = v.components;
  if (v.projectedProfitCents === null || actualCents === null || openCommitmentCents === null || uncommittedEtcCents === null) return null;

  const comparison = compareSupplierOptions(world, projectId);
  const keep = comparison?.options.find((o) => o.kind === 'current') ?? null;
  const best = comparison?.options.find((o) => o.id === comparison.bestId && o.kind === 'alternative') ?? null;
  const availableSteps: FinanceStep[] = ['baseline', ...(keep ? ['delay' as const] : []), ...(best ? ['switch' as const] : [])];
  const effective: FinanceStep = availableSteps.includes(step) ? step : 'baseline';

  const extra: Slice[] = [];
  let profit = v.projectedProfitCents;
  let caption = `${usd(budget.contractCents)} contract · ${usd(v.eacCents ?? 0)} expected total cost`;
  let note: string | null = null;
  const d = world.delayScenario && world.delayScenario.projectId === projectId ? world.delayScenario : null;
  if (effective === 'delay' && keep) {
    extra.push({ kind: 'idle', label: MONEY.crewWaiting, cents: keep.idleCostCents });
    profit = keep.profitCents;
    caption = d ? `If the delay holds, ${countOf(d.affectedWorkers, 'person', 'people')} would be paid to wait for ${d.affectedHoursPerWorker === 8 ? 'a day' : countOf(d.affectedHoursPerWorker, 'hour', 'hours')}.` : 'If the delay holds';
    note = moneyCopy.caveat({ step: 'delay', completed: false, profitCents: profit, contractCents: budget.contractCents, supplier: '', material: null });
  } else if (effective === 'switch' && best) {
    const other = plainSupplier(best.supplierName);
    if (best.priceDeltaCents > 0) extra.push({ kind: 'premium', label: moneyCopy.extraFor(other), cents: best.priceDeltaCents });
    if (best.idleCostCents > 0) extra.push({ kind: 'idle', label: MONEY.crewWaiting, cents: best.idleCostCents });
    profit = best.profitCents;
    caption = `If you switch to ${other}`;
    note = switchConditions(other);
  }

  const all: Slice[] = [
    { kind: 'spent', label: MONEY.spentSoFar, cents: actualCents },
    { kind: 'committed', label: MONEY.alreadyOrdered, cents: openCommitmentCents },
    { kind: 'remaining', label: MONEY.stillToSpend, cents: uncommittedEtcCents },
    ...extra,
    { kind: 'profit', label: MONEY.yourProfit, cents: profit },
  ];
  const slices = all.filter((s) => s.cents > 0);
  const total = slices.reduce((n, s) => n + s.cents, 0);
  const proportional = profit > 0 && total === budget.contractCents;
  const floor = v.floorCents;

  return {
    projectId,
    step: effective,
    contractCents: budget.contractCents,
    profitCents: profit,
    marginPercent: budget.contractCents > 0 ? Math.round((profit / budget.contractCents) * 1000) / 10 : 0,
    slices,
    proportional,
    floorCents: floor,
    floorHeadroomCents: floor === null ? null : profit - floor,
    caption,
    note,
    availableSteps,
  };
}
