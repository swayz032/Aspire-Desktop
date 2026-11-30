/**
 * Supplier comparison for a project's late material (Portal One "Project and research story").
 * Pure, deterministic maths over read-model records — integer cents, no invented numbers:
 *   • "need by" = the at-risk shift that depends on the order;
 *   • an option that arrives after "need by" carries the scenario's idle-crew cost (a MINIMUM — a later
 *     arrival could idle the crew longer, which the records don't cover);
 *   • profit = budget projected profit − price difference vs the committed order − idle cost.
 * Quotes stay "unconfirmed" (stock/spec/price); nothing here orders, contacts or approves anything.
 */
import type { BusinessWorld } from './businessWorld';

export type SupplierOption = {
  id: string;
  kind: 'current' | 'alternative';
  supplierId: string;
  supplierName: string;
  priceCents: number;
  priceDeltaCents: number;
  arrives: string;
  beforeNeed: boolean;
  idleCostCents: number;
  profitCents: number;
  /** True when the option arrives even later than the current order: the scenario's idle cost
   *  only covers the current delay, so the real profit could be lower than shown. */
  profitIsUpperBound: boolean;
  confirmed: boolean;
};

export type SupplierComparison = {
  projectId: string;
  material: string;
  needBy: string;
  needTask: string;
  baselineProfitCents: number;
  options: SupplierOption[];
  bestId: string;
  assumptions: string[];
};

export function compareSupplierOptions(world: BusinessWorld, projectId: string): SupplierComparison | null {
  const order = world.orders.find((o) => o.projectId === projectId && o.status === 'delayed');
  const budget = world.budgets.find((b) => b.projectId === projectId);
  if (!order || !budget || order.committedPriceCents === undefined || !order.supplierId) return null;
  const shift = world.schedule.find((s) => s.projectId === projectId && s.dependsOn.includes(order.id));
  if (!shift) return null;
  const scenario = world.delayScenario.projectId === projectId && world.delayScenario.orderId === order.id ? world.delayScenario : null;
  if (!scenario) return null; // idle cost unknown → don't fabricate one

  const needBy = Date.parse(shift.start);
  const idle = scenario.potentialIdleCostCents;
  const base = budget.projectedProfitCents;
  const committed = order.committedPriceCents;
  const supplierName = (id: string) => world.suppliers.find((v) => v.id === id)?.name ?? 'Unknown supplier';

  const currentArrives = Date.parse(order.reportedDelivery);
  const option = (o: Omit<SupplierOption, 'beforeNeed' | 'idleCostCents' | 'profitCents' | 'profitIsUpperBound' | 'priceDeltaCents'>): SupplierOption => {
    const arrives = Date.parse(o.arrives);
    const beforeNeed = arrives <= needBy;
    const priceDeltaCents = o.priceCents - committed;
    const idleCostCents = beforeNeed ? 0 : idle;
    return {
      ...o, priceDeltaCents, beforeNeed, idleCostCents,
      profitCents: base - priceDeltaCents - idleCostCents,
      profitIsUpperBound: !beforeNeed && arrives > currentArrives,
    };
  };

  const options: SupplierOption[] = [
    option({ id: order.id, kind: 'current', supplierId: order.supplierId, supplierName: supplierName(order.supplierId), priceCents: committed, arrives: order.reportedDelivery, confirmed: true }),
    ...world.quotes
      .filter((q) => q.projectId === projectId && q.material === order.material)
      .map((q) => option({ id: q.id, kind: 'alternative', supplierId: q.supplierId, supplierName: q.supplierName, priceCents: q.priceCents, arrives: q.estimatedDelivery, confirmed: q.availability === 'confirmed' && q.specMatch === 'confirmed' })),
  ];
  // Best = highest profit; ties go to the earliest arrival. Upper-bound (late) options never win a tie.
  const best = [...options].sort((a, b) => b.profitCents - a.profitCents || Number(a.profitIsUpperBound) - Number(b.profitIsUpperBound) || Date.parse(a.arrives) - Date.parse(b.arrives))[0];

  return {
    projectId,
    material: order.material,
    needBy: shift.start,
    needTask: shift.task,
    baselineProfitCents: base,
    options,
    bestId: best.id,
    assumptions: scenario.assumptions,
  };
}
