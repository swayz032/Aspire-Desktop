/**
 * Read-model adapter: maps a demo/business world (the canvas world or the Test Tim lab fixture) onto
 * engine inputs. Read-only; returns null when the records needed for a question don't exist.
 */
import type { BudgetRecord } from './budget';
import type { DelayInputs } from './delay';
import type { CrewTransferInputs } from './crewTransfer';
import { isWeekday, type ScheduleChange, type ScheduleInputs } from './scheduleImpact';

type Crew = { id: string; name: string; headcount: number; skills: string[]; loadedHourlyRatePerWorkerCents?: number };
type Shift = { id: string; projectId: string; crewId: string | null; task: string; start: string; end: string; dependsOn: string[] };

export type WorldLike = {
  tenantId?: string;
  revision: number;
  asOf?: string;
  clock?: string;
  projects: Array<{ id: string; name: string; crewId?: string | null; nextMilestone?: string; nextMilestoneDate?: string }>;
  budgets: Array<BudgetRecord & { id?: string; projectId: string }>;
  crews: Crew[];
  schedule: Shift[];
  orders: Array<{ id: string; projectId: string; supplierId?: string; material: string; committedPriceCents?: number; reportedDelivery: string; status: string; evidenceId?: string }>;
  /** priceCents null = not quoted yet. */
  quotes: Array<{ id: string; projectId: string; supplierId: string; supplierName?: string; material: string; priceCents: number | null; estimatedDelivery: string; availability: string; specMatch: string; evidenceId?: string }>;
  suppliers: Array<{ id: string; name: string }>;
  workforcePlanning?: {
    hoursPerDay: number;
    workingDays?: string[];
    holidays?: string[];
    addedWorkerProductivity: { sameTrade: number };
    projects: Record<string, { remainingLaborHours: number; requiredSkills: string[]; leadAvailable: boolean }>;
  } | null;
  delayScenario?: { projectId: string; orderId: string; scheduleId: string; crewId: string; affectedWorkers: number; affectedHoursPerWorker: number; loadedRateCents?: number; assumptions: string[] } | null;
};

const asOfOf = (w: WorldLike) => w.asOf ?? w.clock ?? '';
const tenantOf = (w: WorldLike) => w.tenantId ?? 'local-demo';

export function delayInputsFromWorld(world: WorldLike, projectId: string): DelayInputs | null {
  const project = world.projects.find((p) => p.id === projectId);
  const order = world.orders.find((o) => o.projectId === projectId && o.status === 'delayed');
  const budget = world.budgets.find((b) => b.projectId === projectId);
  if (!project || !order || !budget || order.committedPriceCents === undefined || !order.supplierId) return null;
  const shift = world.schedule.find((s) => s.projectId === projectId && s.dependsOn.includes(order.id));
  if (!shift) return null;
  const sc = world.delayScenario && world.delayScenario.projectId === projectId && world.delayScenario.orderId === order.id ? world.delayScenario : null;
  const crew = world.crews.find((c) => c.id === (sc?.crewId ?? shift.crewId));
  const supplierName = (id: string) => world.suppliers.find((v) => v.id === id)?.name ?? 'Unknown supplier';
  const matching = world.quotes.filter((q) => q.projectId === projectId && q.material === order.material);
  const quotes = matching.filter((q): q is (typeof q) & { priceCents: number } => q.priceCents !== null);
  // An alternative without a price cannot be compared honestly — report nothing rather than treat it as $0.
  if (quotes.length !== matching.length) return null;
  return {
    tenantScope: tenantOf(world),
    revision: world.revision,
    asOf: asOfOf(world),
    project: { id: project.id, name: project.name },
    budget: { ...budget, id: budget.id ?? `budget:${projectId}` },
    order: { id: order.id, supplierId: order.supplierId, supplierName: supplierName(order.supplierId), material: order.material, committedPriceCents: order.committedPriceCents, reportedDelivery: order.reportedDelivery, evidenceId: order.evidenceId },
    shift: { id: shift.id, task: shift.task, start: shift.start },
    // Idle exposure comes from the reviewed delay scenario; the rate from the crew record when present.
    idle: {
      workers: sc?.affectedWorkers ?? null,
      hoursPerWorker: sc?.affectedHoursPerWorker ?? null,
      loadedRateCents: crew?.loadedHourlyRatePerWorkerCents ?? sc?.loadedRateCents ?? null,
    },
    quotes: quotes.map((q) => ({
      id: q.id, supplierId: q.supplierId, supplierName: q.supplierName ?? supplierName(q.supplierId), priceCents: q.priceCents,
      estimatedDelivery: q.estimatedDelivery, confirmed: q.availability === 'confirmed' && q.specMatch === 'confirmed', evidenceId: q.evidenceId,
    })),
    assumptions: sc?.assumptions ?? [],
    workingDays: world.workforcePlanning?.workingDays,
  };
}

export function crewTransferInputsFromWorld(
  world: WorldLike,
  q: { fromProjectId: string; toProjectId: string; workers: number; productivityFactor?: number | null; supervisionAvailable?: boolean | null; remainingLaborHours?: { from?: number | null; to?: number | null } },
): CrewTransferInputs | null {
  const side = (projectId: string) => {
    const project = world.projects.find((p) => p.id === projectId);
    const shift = world.schedule.filter((s) => s.projectId === projectId).sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0] ?? null;
    const crew = world.crews.find((c) => c.id === (project?.crewId ?? shift?.crewId));
    if (!project || !crew || crew.loadedHourlyRatePerWorkerCents === undefined) return null;
    return {
      projectId, projectName: project.name,
      crew: { id: crew.id, name: crew.name, headcount: crew.headcount, loadedRateCents: crew.loadedHourlyRatePerWorkerCents, skills: crew.skills },
      shift: shift ? { id: shift.id, task: shift.task, start: shift.start, end: shift.end } : null,
    };
  };
  const from = side(q.fromProjectId);
  const to = side(q.toProjectId);
  if (!from || !to) return null;
  // Planning estimates (fictional, owner-reviewed) fill anything the question doesn't state explicitly.
  const plan = world.workforcePlanning ?? null;
  const pf = plan?.projects[q.fromProjectId];
  const pt = plan?.projects[q.toProjectId];
  return {
    tenantScope: tenantOf(world), revision: world.revision, asOf: asOfOf(world), workers: q.workers,
    from: { ...from, remainingLaborHours: q.remainingLaborHours?.from ?? pf?.remainingLaborHours ?? null },
    to: { ...to, requiredSkills: pt?.requiredSkills ?? null, remainingLaborHours: q.remainingLaborHours?.to ?? pt?.remainingLaborHours ?? null },
    productivityFactor: q.productivityFactor ?? plan?.addedWorkerProductivity.sameTrade ?? null,
    supervisionAvailable: q.supervisionAvailable ?? pt?.leadAvailable ?? null,
    hoursPerDay: plan?.hoursPerDay,
  };
}

/** Schedule what-if inputs from the read model. The working calendar comes from the planning record;
 *  without one the engine reports it missing rather than assuming a work week. */
export function scheduleInputsFromWorld(world: WorldLike, change: ScheduleChange): ScheduleInputs {
  const plan = world.workforcePlanning ?? null;
  const days = plan?.workingDays ?? null;
  const calendar = days && days.every(isWeekday) ? { workingDays: days.filter(isWeekday), holidays: plan?.holidays ?? [] } : null;
  return {
    tenantScope: tenantOf(world), revision: world.revision, asOf: asOfOf(world),
    tasks: world.schedule.map((s) => ({ id: s.id, projectId: s.projectId, crewId: s.crewId, task: s.task, start: s.start, end: s.end, dependsOn: s.dependsOn })),
    orders: world.orders.map((o) => ({ id: o.id, projectId: o.projectId, material: o.material, reportedDelivery: o.reportedDelivery, status: o.status })),
    crews: world.crews.map((c) => ({ id: c.id, name: c.name, skills: c.skills })),
    calendar,
    projectSkills: plan ? Object.fromEntries(Object.entries(plan.projects).map(([id, p]) => [id, p.requiredSkills])) : null,
    milestones: world.projects.filter((p) => p.nextMilestone && p.nextMilestoneDate).map((p) => ({ projectId: p.id, name: p.nextMilestone as string, date: p.nextMilestoneDate as string })),
    projectNames: Object.fromEntries(world.projects.map((p) => [p.id, p.name])),
    change,
  };
}
