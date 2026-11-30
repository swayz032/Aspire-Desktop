/**
 * One plain-language insight per project, from deterministic rules over the read model
 * (Magic Canvas V1.1 "Guided Intelligence": show the problem, say why — never invent facts).
 * Every sentence is built only from fixture records; when nothing notable is known, it says so plainly.
 */

export type ScheduleEntry = { id: string; projectId: string; crewId: string | null; task: string; start: string; end: string; status: string; dependsOn: string[] };
export type CrewRef = { id: string; name: string; headcount: number };
export type OrderRef = { id: string; projectId: string; material: string; plannedDelivery: string; reportedDelivery: string; status: string; supplierId?: string; committedPriceCents?: number };
export type InsightProject = {
  id: string; lifecycle: 'active' | 'upcoming' | 'completed'; health: 'on_track' | 'attention' | 'watch' | 'unknown';
  nextMilestone: string; nextMilestoneDate: string; crewId?: string | null;
};
export type InsightContext = { schedule: ScheduleEntry[]; crews: CrewRef[]; orders: OrderRef[]; timezone: string };
export type Insight = { tone: 'risk' | 'watch' | 'good' | 'neutral'; text: string };

const DAY_MS = 86_400_000;

function day(iso: string, tz: string, withWeekday = true): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { timeZone: tz, ...(withWeekday ? { weekday: 'short' } : {}), month: 'short', day: 'numeric' });
}

/** "Crew C · Warehouse" → "Crew C" (the team name an owner says out loud). */
const crewShort = (name: string) => name.split('·')[0].trim();

/** "Specified roofing membrane package" → "The roofing membrane". */
function materialPhrase(material: string): string {
  const core = material.replace(/^specified\s+/i, '').replace(/\s+package$/i, '').trim();
  return `The ${core.charAt(0).toLowerCase()}${core.slice(1)}`;
}

export function projectInsight(p: InsightProject, ctx: InsightContext): Insight {
  const tz = ctx.timezone;

  if (p.lifecycle === 'completed') return { tone: 'good', text: `Completed on ${day(p.nextMilestoneDate, tz, false)}.` };

  // A delayed order that an at-risk shift depends on is the most important thing to say.
  const atRisk = ctx.schedule.find((s) => s.projectId === p.id && s.status === 'at_risk');
  if (atRisk) {
    const order = ctx.orders.find((o) => atRisk.dependsOn.includes(o.id) && o.status === 'delayed');
    const crew = ctx.crews.find((c) => c.id === atRisk.crewId);
    if (order) {
      const late = Math.round((Date.parse(order.reportedDelivery) - Date.parse(order.plannedDelivery)) / DAY_MS);
      const lateText = late > 0 ? `, ${late} ${late === 1 ? 'day' : 'days'} late` : '';
      const who = crew ? `${crewShort(crew.name)}’s ${day(atRisk.start, tz)} shift` : `The ${day(atRisk.start, tz)} shift`;
      return { tone: 'risk', text: `${materialPhrase(order.material)} now arrives ${day(order.reportedDelivery, tz)}${lateText}. ${who} is at risk.` };
    }
    return { tone: 'risk', text: `The ${day(atRisk.start, tz)} ${atRisk.task.toLowerCase()} shift is at risk.` };
  }

  const unassigned = ctx.schedule.find((s) => s.projectId === p.id && s.status === 'needs_assignment');
  if (p.lifecycle === 'upcoming') {
    return { tone: 'neutral', text: unassigned
      ? `Starts ${day(unassigned.start, tz)}. No crew is assigned yet.`
      : `Starts ${day(p.nextMilestoneDate, tz)}.` };
  }

  // The Now/Next rows already carry task + milestone; the insight adds what they don't.
  const delayed = ctx.orders.some((o) => o.projectId === p.id && o.status === 'delayed');
  if (p.health === 'watch') {
    return { tone: 'watch', text: 'Flagged to watch in the latest field report. No cause has been recorded yet.' };
  }
  if (p.health === 'on_track' && !delayed) {
    return { tone: 'good', text: 'On track. No late materials or at-risk shifts reported.' };
  }
  return { tone: 'neutral', text: 'No recent field report for this job.' };
}
