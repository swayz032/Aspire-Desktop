/**
 * Operations Agenda (proactive Tim, spec docs/superpowers/specs/2026-12-01-proactive-tim-design.md §4.1).
 *
 * Pure and deterministic: from the world it ranks what an expert operations manager would raise today, with the
 * thinking already done — engine numbers, a computed recommendation and its reason, the owner's yes/no decision when
 * one is theirs, and the scene that shows it. Same data → same agenda; nothing invented; plain English only (copy.ts).
 * Tim narrates this; he never makes the ranking or the numbers up.
 */
import { evaluateBudget } from '@/lib/serviceLab';
import type { BusinessWorld } from './businessWorld';
import type { SceneRequest } from './composition/director';
import { compareSupplierOptions } from './supplierOptions';
import { delaySentence } from './copy';

export type AgendaTrigger = 'late_material' | 'unassigned_work' | 'crew_conflict' | 'profit_low' | 'watch_flag';

export type AgendaItem = {
  /** Stable while the facts are the same; changes when they change (used for "since we last talked"). */
  id: string;
  trigger: AgendaTrigger;
  subjectId: string;
  subjectName: string;
  facts: { what: string; why: string; impact: string; nextStep: string };
  recommendation: { action: string; reason: string; confidence: 'confirmed' | 'estimated' | 'unconfirmed' };
  /** Only when the choice is the owner's: a yes/no on Tim's recommendation. */
  decision?: { question: string; recommended: string };
  /** What the canvas shows for the problem; null = open the job. */
  scene: SceneRequest | null;
  /** What the canvas shows for the decision (e.g. the options side by side). */
  decisionScene?: SceneRequest;
  evidenceIds: string[];
  urgentWithin2Days: boolean;
  moneyAtRiskCents: number;
  workersAffected: number;
  /** ISO date the item matters on (ranking tie-break). */
  date: string;
};

export type Agenda = { asOf: string; items: AgendaItem[]; allGood: boolean; onTrack: string[] };

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const word = (n: number) => (Number.isInteger(n) && n >= 0 && n < WORDS.length ? WORDS[n] : String(n));
const usd = (cents: number) =>
  `${cents < 0 ? '−' : ''}${(Math.abs(cents) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}`;
const plainSupplier = (name: string) => name.replace(/\s*\(demo\)\s*$/i, '');
const plainMaterial = (m: string) => m.replace(/^specified\s+/i, '').replace(/\s+package$/i, '').toLowerCase();
const crewShort = (name: string) => name.split('·')[0].trim();

const toDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
const weekday = (iso: string, tz: string) => toDate(iso).toLocaleDateString('en-US', { timeZone: tz, weekday: 'long' });
const dayDate = (iso: string, tz: string) => toDate(iso).toLocaleDateString('en-US', { timeZone: tz, weekday: 'long', month: 'short', day: 'numeric' });
const ymd = (iso: string, tz: string) => toDate(iso).toLocaleDateString('en-CA', { timeZone: tz });
const calendarDays = (from: string, to: string, tz: string) =>
  Math.round((Date.parse(`${ymd(to, tz)}T00:00:00Z`) - Date.parse(`${ymd(from, tz)}T00:00:00Z`)) / 86_400_000);

/** Mon–Fri days from `from` (exclusive) to `to` (inclusive). */
function workingDaysBetween(from: string, to: string, tz: string): number {
  const start = Date.parse(`${ymd(from, tz)}T00:00:00Z`);
  const end = Date.parse(`${ymd(to, tz)}T00:00:00Z`);
  let n = 0;
  for (let t = start + 86_400_000; t <= end; t += 86_400_000) {
    const d = new Date(t).getUTCDay();
    if (d !== 0 && d !== 6) n += 1;
  }
  return n;
}

const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }) =>
  Date.parse(a.start) < Date.parse(b.end) && Date.parse(b.start) < Date.parse(a.end);

export function buildAgenda(world: BusinessWorld, opts: { asOf?: string } = {}): Agenda {
  const tz = world.timezone;
  const asOf = opts.asOf ?? world.asOf ?? (world as { clock?: string }).clock ?? new Date().toISOString();
  const projectName = (id: string) => world.projects.find((p) => p.id === id)?.name ?? id;
  const evidenceFor = (subjectId: string) => world.evidence.find((e) => e.subjectId === subjectId)?.id;
  const items: AgendaItem[] = [];
  const urgent = (iso: string) => workingDaysBetween(asOf, iso, tz) <= 2;

  // 1. Late material — the delay, its cost to the crew, and the best way around it (supplier comparison engine).
  for (const order of world.orders.filter((o) => o.status === 'delayed' && o.reportedDelivery > o.plannedDelivery)) {
    const name = projectName(order.projectId);
    const d = world.delayScenario && world.delayScenario.orderId === order.id ? world.delayScenario : null;
    const shift = d ? world.schedule.find((s) => s.id === d.scheduleId) : world.schedule.find((s) => s.projectId === order.projectId && s.dependsOn.includes(order.id));
    const crew = world.crews.find((c) => c.id === (d?.crewId ?? shift?.crewId));
    const lateBy = calendarDays(order.plannedDelivery, order.reportedDelivery, tz);
    const c = compareSupplierOptions(world, order.projectId);
    const keep = c?.options.find((o) => o.kind === 'current') ?? null;
    const best = c?.options.find((o) => o.id === c.bestId && o.kind === 'alternative') ?? null;
    const budget = world.budgets.find((b) => b.projectId === order.projectId);
    const floor = budget ? evaluateBudget(budget).floorCents : null;
    const waitCents = keep?.idleCostCents ?? d?.potentialIdleCostCents ?? 0;
    const workers = d?.affectedWorkers ?? 0;
    const unpriced = world.quotes.find((q) => q.projectId === order.projectId && q.material === order.material && q.priceCents === null);
    const bestQuote = best ? world.quotes.find((q) => q.id === best.id) : undefined;

    let recommendation: AgendaItem['recommendation'];
    let decision: AgendaItem['decision'];
    if (unpriced) {
      const supplier = plainSupplier(world.suppliers.find((v) => v.id === unpriced.supplierId)?.name ?? 'the other supplier');
      recommendation = { action: `Get a price from ${supplier}`, reason: "We can't compare the options until every supplier has given a price.", confidence: 'unconfirmed' };
    } else if (best && keep && best.profitCents > keep.profitCents) {
      const supplier = plainSupplier(best.supplierName);
      const gain = best.profitCents - keep.profitCents;
      const arrives = weekday(best.arrives, tz);
      const confirmNote = best.confirmed ? '' : " They haven't confirmed they have it yet, so I'd call them first.";
      recommendation = {
        action: `Switch to ${supplier}`,
        reason: `They can get it there ${arrives}${best.beforeNeed ? ', before the crew needs it' : ''}. It costs ${usd(best.priceDeltaCents)} more but keeps about ${usd(gain)} more profit.${confirmNote}`,
        confidence: best.confirmed ? 'confirmed' : 'unconfirmed',
      };
      decision = { question: `Switch to ${supplier}${best.confirmed ? '' : ' once they confirm they have it'}?`, recommended: 'Yes' };
    } else {
      recommendation = { action: 'Wait for the current order', reason: 'Switching would cost more than waiting.', confidence: 'estimated' };
    }

    items.push({
      id: `late_material:${order.id}:${ymd(order.reportedDelivery, tz)}`,
      trigger: 'late_material',
      subjectId: order.projectId,
      subjectName: name,
      facts: {
        what: `The ${plainMaterial(order.material)} for ${name} is running ${word(lateBy)} day${lateBy === 1 ? '' : 's'} late. It's now due ${dayDate(order.reportedDelivery, tz)}.`,
        why: shift && crew && workers > 0
          ? `${crewShort(crew.name)} has ${workers} ${workers === 1 ? 'person' : 'people'} set to install it on ${weekday(shift.start, tz)}.`
          : `${name} is waiting on it.`,
        impact: keep && d
          ? delaySentence({ workers, hours: d.affectedHoursPerWorker, waitCents, profitAfterCents: keep.profitCents, minimumCents: floor })
          : 'The work that needs it will have to wait.',
        nextStep: decision ? `${recommendation.action.replace(/^Switch/, 'Confirm stock, then switch')}.` : `${recommendation.action}.`,
      },
      recommendation,
      decision,
      scene: d && d.projectId === order.projectId ? { intent: 'time_dependency', projectId: order.projectId } : { intent: 'compare_outcomes', projectId: order.projectId },
      decisionScene: { intent: 'compare_outcomes', projectId: order.projectId },
      evidenceIds: [evidenceFor(order.id), bestQuote?.evidenceId].filter((x): x is string => !!x),
      urgentWithin2Days: shift ? urgent(shift.start) : urgent(order.reportedDelivery),
      moneyAtRiskCents: waitCents,
      workersAffected: workers,
      date: shift?.start ?? order.reportedDelivery,
    });
  }

  // 2. Work with no crew — recommend a crew whose skills match and who is free that day.
  for (const s of world.schedule.filter((x) => !x.crewId)) {
    const name = projectName(s.projectId);
    const needs = world.workforcePlanning?.projects[s.projectId]?.requiredSkills ?? [];
    const free = world.crews.find((c) => needs.length > 0 && needs.every((k) => c.skills.includes(k))
      && !world.schedule.some((o) => o.crewId === c.id && overlaps(o, s)));
    const task = s.task.toLowerCase();
    items.push({
      id: `unassigned_work:${s.id}:${ymd(s.start, tz)}`,
      trigger: 'unassigned_work',
      subjectId: s.projectId,
      subjectName: name,
      facts: {
        what: `${name} starts ${dayDate(s.start, tz)}, and nobody is on it yet.`,
        why: needs.length ? `The ${task} needs a crew that knows ${needs.join(' and ')}.` : `The ${task} needs a crew.`,
        impact: 'If nobody is booked, the start date slips.',
        nextStep: free ? `Book ${crewShort(free.name)} for ${weekday(s.start, tz)}.` : 'Find a crew or move the start date.',
      },
      recommendation: free
        ? { action: `Put ${crewShort(free.name)} on it`, reason: `They know ${needs.join(' and ')} and they're free that day.`, confidence: 'confirmed' }
        : { action: 'Find another crew or move the start date', reason: 'No crew with the right skills is free that day.', confidence: 'unconfirmed' },
      decision: free ? { question: `Put ${crewShort(free.name)} on the ${name} ${task}?`, recommended: 'Yes' } : undefined,
      scene: { intent: 'time_dependency', projectId: s.projectId },
      evidenceIds: [],
      urgentWithin2Days: urgent(s.start),
      moneyAtRiskCents: 0,
      workersAffected: 0,
      date: s.start,
    });
  }

  // 3. A crew booked on two jobs at once.
  const seen = new Set<string>();
  for (const a of world.schedule) {
    for (const b of world.schedule) {
      if (a.id >= b.id || !a.crewId || a.crewId !== b.crewId || !overlaps(a, b) || seen.has(`${a.id}|${b.id}`)) continue;
      seen.add(`${a.id}|${b.id}`);
      const crew = crewShort(world.crews.find((c) => c.id === a.crewId)?.name ?? 'A crew');
      const [first, second] = [a, b].sort((x, y) => x.start.localeCompare(y.start));
      items.push({
        id: `crew_conflict:${a.id}:${b.id}`,
        trigger: 'crew_conflict',
        subjectId: second.projectId,
        subjectName: projectName(second.projectId),
        facts: {
          what: `${crew} is booked on two jobs at the same time on ${dayDate(a.start, tz)}.`,
          why: `${projectName(first.projectId)} and ${projectName(second.projectId)} both have them that day.`,
          impact: 'One of those jobs will be short a crew.',
          nextStep: `Keep ${crew} on ${projectName(first.projectId)} and find cover for ${projectName(second.projectId)}.`,
        },
        recommendation: { action: `Keep ${crew} on ${projectName(first.projectId)}`, reason: 'It was booked first.', confidence: 'estimated' },
        decision: { question: `Keep ${crew} on ${projectName(first.projectId)} and find cover for ${projectName(second.projectId)}?`, recommended: 'Yes' },
        scene: { intent: 'time_dependency', projectId: second.projectId },
        evidenceIds: [],
        urgentWithin2Days: urgent(a.start),
        moneyAtRiskCents: 0,
        workersAffected: world.crews.find((c) => c.id === a.crewId)?.headcount ?? 0,
        date: a.start,
      });
    }
  }

  // 4. Profit close to the owner's minimum (only when no other item already covers that job).
  for (const b of world.budgets) {
    const p = world.projects.find((x) => x.id === b.projectId);
    if (!p || p.lifecycle === 'completed' || items.some((i) => i.subjectId === p.id)) continue;
    const v = evaluateBudget(b);
    if (v.floorCents === null || v.floorHeadroomCents === null || v.floorHeadroomCents >= v.floorCents * 0.1) continue;
    const room = v.floorHeadroomCents;
    items.push({
      id: `profit_low:${p.id}:${room}`,
      trigger: 'profit_low',
      subjectId: p.id,
      subjectName: p.name,
      facts: {
        what: room >= 0 ? `Profit on ${p.name} is close to your minimum.` : `Profit on ${p.name} is below your minimum.`,
        why: room >= 0 ? `There's only ${usd(room)} of room left.` : `It's ${usd(-room)} under.`,
        impact: 'Any extra cost on this job comes straight out of that.',
        nextStep: 'Keep a close eye on what is still to spend.',
      },
      recommendation: { action: `Watch the remaining costs on ${p.name}`, reason: 'A small surprise would push it under your minimum.', confidence: 'estimated' },
      scene: { intent: 'cost_composition', projectId: p.id },
      evidenceIds: [],
      urgentWithin2Days: false,
      moneyAtRiskCents: Math.max(0, -room),
      workersAffected: 0,
      date: p.nextMilestoneDate,
    });
  }

  // 5. A job flagged in the crew's last update with no reason — ask, don't guess.
  for (const p of world.projects.filter((x) => x.health === 'watch' && x.lifecycle === 'active')) {
    if (items.some((i) => i.subjectId === p.id)) continue;
    items.push({
      id: `watch_flag:${p.id}`,
      trigger: 'watch_flag',
      subjectId: p.id,
      subjectName: p.name,
      facts: {
        what: `The crew flagged ${p.name} to keep an eye on.`,
        why: "They didn't record a reason.",
        impact: `The next key date is ${p.nextMilestone.toLowerCase()} on ${dayDate(p.nextMilestoneDate, tz)}.`,
        nextStep: 'Ask the crew lead what is behind it.',
      },
      recommendation: { action: `Ask the ${p.name} crew lead what is going on`, reason: "It's better to hear it now than on the day of the work.", confidence: 'unconfirmed' },
      scene: null,
      evidenceIds: world.evidence.filter((e) => e.subjectId === p.id).map((e) => e.id),
      urgentWithin2Days: urgent(p.nextMilestoneDate),
      moneyAtRiskCents: 0,
      workersAffected: 0,
      date: p.nextMilestoneDate,
    });
  }

  // Lexicographic ranking (spec): urgent first, then money at risk, then people affected, then the earliest date.
  items.sort((a, b) => Number(b.urgentWithin2Days) - Number(a.urgentWithin2Days)
    || b.moneyAtRiskCents - a.moneyAtRiskCents
    || b.workersAffected - a.workersAffected
    || a.date.localeCompare(b.date));

  const onTrack = world.projects
    .filter((p) => p.lifecycle === 'active' && p.health === 'on_track' && !items.some((i) => i.subjectId === p.id))
    .map((p) => `${p.name} is on track. Next up: ${p.nextMilestone.toLowerCase()} on ${dayDate(p.nextMilestoneDate, tz)}.`);

  return { asOf, items, allGood: items.length === 0, onTrack };
}
