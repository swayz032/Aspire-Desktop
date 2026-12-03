/**
 * Late-material preview (V5 longLeadPlannerService equivalent, P0). Pure and deterministic.
 * Verified regression (Premier Warehouse, P-03): 5 workers × 8 h × $45 = $1,800 potential idle cost;
 * Q-01 premium $230; conditional avoided cost $1,570; accept delay $28,200; replace with Q-01 $29,770.
 *
 *   • need-by = start of the shift that depends on the order;
 *   • an option arriving after need-by carries the idle cost for EVERY working day the crew waits, from the
 *     need-by day up to the delivery day (founder, 2026-12-01: a later supplier must not look cheaper because
 *     only one day of waiting was counted). Still a MINIMUM when it arrives later than the current order
 *     (later dependent work is not in the records);
 *   • profit = baseline projected profit − price difference vs the committed order − idle cost.
 * Quotes stay unconfirmed until stock, spec and price are verified; nothing orders or contacts anyone.
 */
import { laborCostCents, requireCents, type Cents } from './money';
import { evaluateBudget, type BudgetRecord } from './budget';
import {
  CALCULATION_VERSION, freezeDeep, makeScenarioId, outcome,
  type MissingInput, type ScenarioPath, type ScenarioResult,
} from './scenario';

export type DelayInputs = {
  tenantScope: string;
  revision: number;
  asOf: string;
  project: { id: string; name: string };
  budget: BudgetRecord & { id: string };
  order: { id: string; supplierId: string; supplierName: string; material: string; committedPriceCents: number; reportedDelivery: string; evidenceId?: string };
  shift: { id: string; task: string; start: string };
  /** Crew time idled if the material misses the shift. */
  idle: { workers: number | null; hoursPerWorker: number | null; loadedRateCents: number | null };
  quotes: Array<{ id: string; supplierId: string; supplierName: string; priceCents: number; estimatedDelivery: string; confirmed: boolean; evidenceId?: string }>;
  assumptions: string[];
  /** The business's working days ("Mon"…"Sun"); Monday–Friday when not given. */
  workingDays?: readonly string[];
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DEFAULT_WORKING_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
/** Days since the epoch for an ISO timestamp's LOCAL calendar date (the date written in the string). */
const localDay = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
};

/**
 * Working days a crew waits for a delivery: every working day from the need-by day up to (not including) the
 * delivery day — at least one when the delivery misses the need-by time on the same day; zero when it is on time.
 */
export function idleWorkingDays(needIso: string, arrivesIso: string, workingDays: readonly string[] = DEFAULT_WORKING_DAYS): number {
  if (Date.parse(arrivesIso) <= Date.parse(needIso)) return 0;
  let days = 0;
  for (let d = localDay(needIso); d < localDay(arrivesIso); d += 1) {
    if (workingDays.includes(WEEKDAYS[((d % 7) + 11) % 7])) days += 1;
  }
  return Math.max(1, days);
}

export type DelayOption = {
  id: string;
  kind: 'current' | 'alternative';
  supplierId: string;
  supplierName: string;
  priceCents: Cents;
  priceDeltaCents: Cents;
  arrives: string;
  beforeNeed: boolean;
  /** Working days the crew would wait for this option's delivery. */
  idleDays: number;
  idleCostCents: Cents;
  profitCents: Cents;
  profitIsUpperBound: boolean;
  confirmed: boolean;
};

export type DelayPreview = {
  result: ScenarioResult;
  needBy: string;
  needTask: string;
  baselineProfitCents: Cents;
  idleCostCents: Cents;
  options: DelayOption[];
  bestId: string;
  /** Best alternative's premium and the idle cost it avoids, net (the "$1,570" figure). */
  bestAlternative: { id: string; premiumCents: Cents; netAvoidedCents: Cents } | null;
};

const MISSING_IDLE: MissingInput[] = [
  { field: 'idle.workers', why: 'Idle cost depends on how many people wait for the material.', ask: 'How many workers are scheduled for that shift?' },
  { field: 'idle.hoursPerWorker', why: 'Idle cost depends on how long they would wait.', ask: 'How many hours would the crew lose?' },
  { field: 'idle.loadedRateCents', why: 'Idle cost uses the loaded labor rate.', ask: 'What does an hour of that crew cost you, fully loaded?' },
];

export function previewMaterialDelay(input: DelayInputs): DelayPreview | { result: ScenarioResult } {
  const committed = requireCents(input.order.committedPriceCents, 'order.committedPriceCents');
  const budget = evaluateBudget(input.budget);
  const missing: MissingInput[] = [...budget.missingInputs];
  const { workers, hoursPerWorker, loadedRateCents } = input.idle;
  const idleKnown = workers !== null && hoursPerWorker !== null && loadedRateCents !== null;
  if (!idleKnown) missing.push(...MISSING_IDLE.filter((m) => input.idle[m.field.split('.')[1] as keyof DelayInputs['idle']] === null));

  const scenarioId = makeScenarioId('material-delay', { ...input, asOf: input.asOf });
  const base = {
    scenarioId,
    tenantScope: input.tenantScope,
    baselineRevision: input.revision,
    asOf: input.asOf,
    mode: 'fixture' as const,
    question: `What happens to ${input.project.name} if the ${input.order.material.toLowerCase()} stays late?`,
    method: 'deterministic: idle labor = workers × hours × loaded rate × working days waited; profit = baseline − price delta − idle cost',
    seed: null,
    provenance: { sourceIds: [input.project.id, input.budget.id, input.order.id, input.shift.id, ...input.quotes.map((q) => q.id)], fixtureRevision: input.revision, computedAt: input.asOf },
    calculationVersion: CALCULATION_VERSION,
  };
  if (!idleKnown || budget.projectedProfitCents === null) {
    return { result: freezeDeep({ ...base, paths: [], outcomes: [], uncertainty: 'conditional' as const, missingInputs: missing, status: 'blocked' as const }) };
  }

  const idle = laborCostCents(workers!, hoursPerWorker!, loadedRateCents!).cents;
  const baseline = budget.projectedProfitCents;
  const needBy = Date.parse(input.shift.start);
  const currentArrives = Date.parse(input.order.reportedDelivery);
  const option = (o: Omit<DelayOption, 'priceDeltaCents' | 'beforeNeed' | 'idleDays' | 'idleCostCents' | 'profitCents' | 'profitIsUpperBound'>): DelayOption => {
    requireCents(o.priceCents, `${o.id}.priceCents`);
    const arrives = Date.parse(o.arrives);
    const beforeNeed = arrives <= needBy;
    const priceDeltaCents = o.priceCents - committed;
    const idleDays = beforeNeed ? 0 : idleWorkingDays(input.shift.start, o.arrives, input.workingDays);
    const idleCostCents = idle * idleDays;
    return { ...o, priceDeltaCents, beforeNeed, idleDays, idleCostCents, profitCents: baseline - priceDeltaCents - idleCostCents, profitIsUpperBound: !beforeNeed && arrives > currentArrives };
  };
  const options: DelayOption[] = [
    option({ id: input.order.id, kind: 'current', supplierId: input.order.supplierId, supplierName: input.order.supplierName, priceCents: committed, arrives: input.order.reportedDelivery, confirmed: true }),
    ...input.quotes.map((q) => option({ id: q.id, kind: 'alternative', supplierId: q.supplierId, supplierName: q.supplierName, priceCents: q.priceCents, arrives: q.estimatedDelivery, confirmed: q.confirmed })),
  ];
  // Best = highest profit; ties → not an upper bound, then earliest arrival.
  const best = [...options].sort((a, b) => b.profitCents - a.profitCents || Number(a.profitIsUpperBound) - Number(b.profitIsUpperBound) || Date.parse(a.arrives) - Date.parse(b.arrives))[0];
  const current = options[0];
  const bestAlt = best.kind === 'alternative'
    ? { id: best.id, premiumCents: best.priceDeltaCents, netAvoidedCents: current.idleCostCents - best.idleCostCents - best.priceDeltaCents }
    : null;

  const evidence = (id: string) => {
    const q = input.quotes.find((x) => x.id === id);
    return q?.evidenceId ? [q.evidenceId] : id === input.order.id && input.order.evidenceId ? [input.order.evidenceId] : [];
  };
  const paths: ScenarioPath[] = options.map((o) => ({
    id: o.id,
    label: o.kind === 'current' ? `Keep ${o.supplierName}` : `Switch to ${o.supplierName}`,
    feasible: true,
    blockers: [],
    assumptions: o.kind === 'current' ? [] : [...input.assumptions, ...(o.confirmed ? [] : ['Stock, the right material and the price are not confirmed yet'])],
    evidenceRefs: evidence(o.id),
    outcomes: [
      outcome('project_profit', 'usd_cents', o.profitCents, o.profitIsUpperBound ? 'upper_bound' : 'computed'),
      outcome('price_delta', 'usd_cents', o.priceDeltaCents),
      outcome('idle_cost', 'usd_cents', o.idleCostCents, o.profitIsUpperBound ? 'lower_bound' : 'computed'),
    ],
  }));
  const conditional = options.some((o) => o.kind === 'alternative' && !o.confirmed) || input.assumptions.length > 0;
  const result: ScenarioResult = freezeDeep({
    ...base,
    paths,
    outcomes: [
      outcome('baseline_profit', 'usd_cents', baseline),
      outcome('potential_idle_cost', 'usd_cents', idle),
      ...(bestAlt ? [outcome('net_avoided_cost', 'usd_cents', bestAlt.netAvoidedCents)] : []),
    ],
    uncertainty: conditional ? 'conditional' as const : 'none' as const,
    missingInputs: missing,
    status: conditional ? 'conditional' as const : 'complete' as const,
  });
  return { result, needBy: input.shift.start, needTask: input.shift.task, baselineProfitCents: baseline, idleCostCents: idle, options, bestId: best.id, bestAlternative: bestAlt };
}

export const isDelayPreview = (v: DelayPreview | { result: ScenarioResult }): v is DelayPreview => 'options' in v;
