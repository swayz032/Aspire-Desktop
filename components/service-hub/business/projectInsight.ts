/**
 * One plain-language insight per project, from deterministic rules over the read model
 * (Magic Canvas V1.1 "Guided Intelligence": show the problem, say why — never invent facts).
 * Every sentence is built only from fixture records; when nothing notable is known, it says so plainly. The words come
 * from the wording module (`./copy`).
 */
import { crewCopy, crewShort, overviewCopy, ymdIn } from './copy';

export type ScheduleEntry = { id: string; projectId: string; crewId: string | null; task: string; start: string; end: string; status: string; dependsOn: string[] };
export type CrewRef = { id: string; name: string; headcount: number };
export type OrderRef = { id: string; projectId: string; material: string; plannedDelivery: string; reportedDelivery: string; status: string; supplierId?: string; committedPriceCents?: number };
export type InsightProject = {
  id: string; lifecycle: 'active' | 'upcoming' | 'completed'; health: 'on_track' | 'attention' | 'watch' | 'unknown';
  nextMilestone: string; nextMilestoneDate: string; crewId?: string | null;
};
/** The budget fields the brief needs to tell whether a job that is on schedule is still making its money. */
export type BudgetRef = {
  projectId: string; contractCents?: number | null; actualCostCents?: number | null; remainingOpenCommitmentCents?: number | null;
  uncommittedEtcCents?: number | null; profitFloorCents?: number | null;
};
export type InsightContext = { schedule: ScheduleEntry[]; crews: CrewRef[]; orders: OrderRef[]; timezone: string; budgets?: readonly BudgetRef[] };
export type Insight = { tone: 'risk' | 'watch' | 'good' | 'neutral'; text: string };

export function projectInsight(p: InsightProject, ctx: InsightContext): Insight {
  const tz = ctx.timezone;

  if (p.lifecycle === 'completed') return { tone: 'good', text: overviewCopy.finished(p.nextMilestoneDate, tz) };

  // A delayed order that an at-risk work day depends on is the most important thing to say — in the SAME sentence the
  // Crew tab leads with, so the two never describe it differently.
  const atRisk = ctx.schedule.find((s) => s.projectId === p.id && s.status === 'at_risk');
  if (atRisk) {
    const order = ctx.orders.find((o) => atRisk.dependsOn.includes(o.id) && o.status === 'delayed');
    const crew = ctx.crews.find((c) => c.id === atRisk.crewId);
    if (order) {
      return { tone: 'risk', text: crewCopy.lateHeadline({ material: order.material, arrivesIso: order.reportedDelivery, needIso: atRisk.start, crew: crew ? crewShort(crew.name) : null, tz }) };
    }
    return { tone: 'risk', text: overviewCopy.atRisk(atRisk.task, atRisk.start, tz) };
  }

  const unassigned = ctx.schedule.find((s) => s.projectId === p.id && s.status === 'needs_assignment');
  if (p.lifecycle === 'upcoming') {
    return { tone: 'neutral', text: unassigned ? overviewCopy.startsNoCrew(unassigned.start, tz) : overviewCopy.starts(p.nextMilestoneDate, tz) };
  }

  // The Now/Next rows already carry task + deadline; the insight adds what they don't. Never "on schedule" when the
  // work runs past the deadline, and never a clean bill when the job is losing money (founder, 2026-12-01).
  const work = ctx.schedule.filter((s) => s.projectId === p.id);
  const deadline = p.nextMilestoneDate ? ymdIn(p.nextMilestoneDate, tz) : null;
  const lastEnd = work.map((s) => s.end).sort().pop() ?? null;
  if (deadline !== null && lastEnd !== null && ymdIn(lastEnd, tz) > deadline) {
    return { tone: 'risk', text: overviewCopy.slipped(p.nextMilestoneDate, lastEnd, tz) };
  }
  const delayed = ctx.orders.some((o) => o.projectId === p.id && o.status === 'delayed');
  const crew = ctx.crews.find((c) => c.id === work.find((s) => s.crewId)?.crewId);
  if (p.health === 'watch') return { tone: 'watch', text: overviewCopy.watch(crew ? crewShort(crew.name) : null) };
  if (deadline === null) return { tone: 'neutral', text: overviewCopy.noDeadline };
  const b = ctx.budgets?.find((x) => x.projectId === p.id);
  const parts = b ? [b.contractCents, b.actualCostCents, b.remainingOpenCommitmentCents, b.uncommittedEtcCents] : [];
  const profit = parts.length === 4 && parts.every((v) => typeof v === 'number') ? (parts[0] as number) - (parts[1] as number) - (parts[2] as number) - (parts[3] as number) : null;
  if (profit !== null && profit < 0) return { tone: 'risk', text: overviewCopy.losing(-profit) };
  if (profit !== null && typeof b?.profitFloorCents === 'number' && profit < b.profitFloorCents) return { tone: 'watch', text: overviewCopy.belowMinimum(b.profitFloorCents - profit) };
  if (p.health === 'on_track' && !delayed && !ctx.orders.some((o) => o.projectId === p.id)) return { tone: 'neutral', text: overviewCopy.noMaterials };
  if (p.health === 'on_track' && !delayed) return { tone: 'good', text: overviewCopy.onTrack };
  return { tone: 'neutral', text: overviewCopy.quiet };
}
