/**
 * Workforce what-if: "what happens if I move N workers from job A to job B?" (V5 crewPayPlanningService
 * equivalent, P0). Evaluates BOTH projects. Never assumes more people = proportionally faster work:
 * time impact needs remaining labor-hours and an owner-reviewed productivity factor; without them the
 * time outcomes are reported missing (with a short question), not guessed.
 */
import { laborCostCents, requireCents, type Cents } from './money';
import {
  CALCULATION_VERSION, freezeDeep, makeScenarioId, outcome,
  type MissingInput, type Outcome, type ScenarioResult,
} from './scenario';

type Crew = { id: string; name: string; headcount: number; loadedRateCents: number; skills: string[] };
type Shift = { id: string; task: string; start: string; end: string } | null;
type Side = { projectId: string; projectName: string; crew: Crew; shift: Shift; remainingLaborHours?: number | null };

export type CrewTransferInputs = {
  tenantScope: string;
  revision: number;
  asOf: string;
  workers: number;
  from: Side;
  to: Side & { requiredSkills?: string[] | null };
  /** Share of a moved worker's hours that turns into progress on the destination (0–1], owner-reviewed. */
  productivityFactor?: number | null;
  /** Is a qualified lead available to supervise the added workers? */
  supervisionAvailable?: boolean | null;
  hoursPerDay?: number;
};

const hoursBetween = (start: string, end: string) => (Date.parse(end) - Date.parse(start)) / 3_600_000;
const overlapHours = (a: Shift, b: Shift) => {
  if (!a || !b) return 0;
  const s = Math.max(Date.parse(a.start), Date.parse(b.start));
  const e = Math.min(Date.parse(a.end), Date.parse(b.end));
  return Math.max(0, (e - s) / 3_600_000);
};

export function previewCrewTransfer(input: CrewTransferInputs): ScenarioResult {
  const { workers, from, to } = input;
  requireCents(from.crew.loadedRateCents, 'from.crew.loadedRateCents');
  requireCents(to.crew.loadedRateCents, 'to.crew.loadedRateCents');
  const blockers: string[] = [];
  const missing: MissingInput[] = [];
  const assumptions: string[] = [];

  if (!Number.isInteger(workers) || workers < 1) blockers.push('Choose at least one whole worker to move.');
  else if (workers >= from.crew.headcount) blockers.push(`${from.crew.name} has ${from.crew.headcount} workers; moving ${workers} would leave ${from.projectName} with nobody.`);

  const required = to.requiredSkills ?? to.crew.skills;
  if (!to.requiredSkills) assumptions.push(`Skills needed on ${to.projectName} taken from ${to.crew.name}'s listed skills (${to.crew.skills.join(', ')}).`);
  const skillMatch = required.some((s) => from.crew.skills.includes(s));
  if (!skillMatch) blockers.push(`${from.crew.name} works on ${from.crew.skills.join(' and ')}, not ${required.join(' and ')} — so they can't do ${(to.shift?.task ?? 'that work').toLowerCase()}.`);

  if (input.supervisionAvailable === false) blockers.push(`No qualified lead is available to supervise added workers on ${to.projectName}.`);
  if (input.supervisionAvailable == null) missing.push({ field: 'supervisionAvailable', why: 'Added workers need a qualified lead on site.', ask: `Is there a lead on ${to.projectName} who can supervise ${workers} more people?` });

  const hours = to.shift ? hoursBetween(to.shift.start, to.shift.end) : null;
  if (hours === null) missing.push({ field: 'to.shift', why: 'Cost and timing need the destination shift.', ask: `When would they work on ${to.projectName}?` });
  const clash = overlapHours(from.shift, to.shift);

  // Job-costing view: the moved hours leave one job's labor cost and land on the other's.
  const moved: Cents | null = hours !== null && workers >= 1 ? laborCostCents(workers, Math.round(hours * 4) / 4, from.crew.loadedRateCents).cents : null;

  const factor = input.productivityFactor;
  if (factor == null) missing.push({ field: 'productivityFactor', why: 'Extra people rarely speed work up one-for-one.', ask: 'How much would the extra workers really help there — about the same as your crew, or less while they learn the job?' });
  else if (!(factor > 0 && factor <= 1)) blockers.push('Productivity factor must be between 0 and 1.');
  for (const side of [to, from] as const) {
    if (side.remainingLaborHours == null) missing.push({ field: `${side === to ? 'to' : 'from'}.remainingLaborHours`, why: `Time saved or lost needs the labor-hours left on ${side.projectName}.`, ask: `About how many crew-hours of work are left on ${side.projectName}?` });
  }

  // Days = remaining labor-hours ÷ daily crew capacity (non-linear in headcount via the factor).
  const perDay = input.hoursPerDay ?? 8;
  let daysSaved: number | null = null;
  let daysAdded: number | null = null;
  let rampUpCost: Cents | null = null;
  let toDays: { before: number; after: number } | null = null;
  let fromDays: { before: number; after: number } | null = null;
  if (blockers.length === 0 && factor != null && to.remainingLaborHours != null && from.remainingLaborHours != null) {
    const toBase = to.crew.headcount * perDay;
    const toNew = toBase + workers * perDay * factor;
    const r1 = (v: number) => Math.round(v * 10) / 10;
    toDays = { before: r1(to.remainingLaborHours / toBase), after: r1(to.remainingLaborHours / toNew) };
    daysSaved = r1((to.remainingLaborHours / toBase) - (to.remainingLaborHours / toNew));
    const fromBase = from.crew.headcount * perDay;
    const fromNew = (from.crew.headcount - workers) * perDay;
    fromDays = { before: r1(from.remainingLaborHours / fromBase), after: r1(from.remainingLaborHours / fromNew) };
    daysAdded = r1((from.remainingLaborHours / fromNew) - (from.remainingLaborHours / fromBase));
    // Paid-but-unproductive hours while the moved workers learn the site: t × n × h/day × (1 − f) × their rate.
    const unproductiveHours = (to.remainingLaborHours / toNew) * workers * perDay * (1 - factor);
    rampUpCost = Math.round(unproductiveHours * from.crew.loadedRateCents);
  }

  // Days are working days of `hoursPerDay`; calendar dates need the working calendar (not modelled in P0).
  const timeOutcomes: Outcome[] = [
    outcome(`days_saved_${to.projectId}`, 'days', daysSaved),
    outcome(`days_added_${from.projectId}`, 'days', daysAdded),
    outcome(`ramp_up_cost_${to.projectId}`, 'usd_cents', rampUpCost),
    outcome(`working_days_left_${to.projectId}_before`, 'days', toDays?.before ?? null),
    outcome(`working_days_left_${to.projectId}_after`, 'days', toDays?.after ?? null),
    outcome(`working_days_left_${from.projectId}_before`, 'days', fromDays?.before ?? null),
    outcome(`working_days_left_${from.projectId}_after`, 'days', fromDays?.after ?? null),
  ];
  const feasible = blockers.length === 0;
  return freezeDeep({
    scenarioId: makeScenarioId('crew-transfer', input),
    tenantScope: input.tenantScope,
    baselineRevision: input.revision,
    asOf: input.asOf,
    mode: 'hypothetical',
    question: `What happens if ${workers} worker${workers === 1 ? '' : 's'} move from ${from.projectName} to ${to.projectName}?`,
    paths: [{
      id: 'transfer',
      label: `Move ${workers} from ${from.projectName} to ${to.projectName}`,
      feasible,
      blockers,
      assumptions: [...assumptions, ...(clash > 0 ? [`${from.projectName} has work at the same time (${clash} h overlap) — it runs short-handed.`] : [])],
      evidenceRefs: [],
      outcomes: [
        outcome(`labor_cost_moved_to_${to.projectId}`, 'usd_cents', feasible ? moved : null),
        outcome('workers_moved', 'workers', feasible ? workers : null),
        ...timeOutcomes,
      ],
    }],
    outcomes: timeOutcomes,
    method: 'deterministic: capacity = headcount × hours/day (+ moved workers × productivity factor); working days = remaining labor-hours ÷ capacity; ramp-up cost = unproductive moved hours × loaded rate',
    seed: null,
    uncertainty: 'conditional',
    missingInputs: missing,
    status: !feasible ? 'blocked' : missing.length ? 'conditional' : 'complete',
    provenance: { sourceIds: [from.projectId, to.projectId, from.crew.id, to.crew.id, ...(from.shift ? [from.shift.id] : []), ...(to.shift ? [to.shift.id] : [])], fixtureRevision: input.revision, computedAt: input.asOf },
    calculationVersion: CALCULATION_VERSION,
  });
}
