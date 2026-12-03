/**
 * Workforce what-if for ONE DAY: "a crew can't work on its own job that day — what if they help on another job instead?"
 * (The permanent move is crewTransfer.ts; this is a loan for a single working day.)
 * Never assumes more people = proportionally faster work: progress = workers × hours × an owner-reviewed productivity
 * factor; time on the receiving job comes from its remaining labor-hours and the crew already there. Fails closed:
 * a skill mismatch or no lead to supervise blocks the loan; missing planning figures are reported missing (with a
 * short question), never guessed. Pure and deterministic.
 */
export type CrewLoanInputs = {
  workers: number;
  dayHours: number;
  from: { crew: string; headcount: number; loadedRateCents: number; skills: readonly string[]; projectName: string;
    /** Does the lending crew still have work it CAN do on its own job that day? (Then it can't lend everyone.) */
    hasWorkThatDay: boolean };
  to: { projectName: string; requiredSkills: readonly string[] | null; remainingLaborHours: number | null;
    /** People already working the receiving job each day. */
    crewHeadcount: number };
  /** Share of a borrowed worker's hours that becomes progress (0–1], owner-reviewed. */
  productivityFactor: number | null;
  supervisionAvailable: boolean | null;
};

export type CrewLoanMissing = { field: string; ask: string };
export type CrewLoanPreview = {
  feasible: boolean;
  blockers: string[];
  missing: CrewLoanMissing[];
  /** Pay for the day that buys no work if they wait (cents). */
  waitCostCents: number;
  /** Of that, what still buys no work with the loan (people who stay). */
  waitCostWithLoanCents: number;
  /** Labor-hours of progress the loan adds on the receiving job. */
  progressHours: number | null;
  /** Working days of work left on the receiving job, before and after (its own crew's pace). */
  daysLeftBefore: number | null;
  daysLeftAfter: number | null;
};

const round1 = (n: number) => Math.round(n * 10) / 10;

export function previewCrewLoan(i: CrewLoanInputs): CrewLoanPreview {
  const blockers: string[] = [];
  const missing: CrewLoanMissing[] = [];
  if (!Number.isInteger(i.workers) || i.workers < 1) blockers.push('Choose at least one whole worker to lend.');
  else if (i.workers > i.from.headcount) blockers.push(`${i.from.crew} has ${i.from.headcount} people, not ${i.workers}.`);
  else if (i.from.hasWorkThatDay && i.workers >= i.from.headcount) blockers.push(`${i.from.crew} still has work on ${i.from.projectName} that day, so someone has to stay.`);
  if (!(i.dayHours > 0)) blockers.push('A working day needs its hours.');
  if (!Number.isInteger(i.from.loadedRateCents) || i.from.loadedRateCents < 0) blockers.push('The crew needs an hourly rate on file.');

  const required = i.to.requiredSkills;
  if (required === null) missing.push({ field: 'to.requiredSkills', ask: `What skills does the work on ${i.to.projectName} need?` });
  else if (!required.some((s) => i.from.skills.includes(s))) blockers.push(`${i.from.crew} works on ${i.from.skills.join(' and ')}, not ${required.join(' and ')}.`);
  if (i.supervisionAvailable === false) blockers.push(`Nobody on ${i.to.projectName} can supervise extra people.`);
  if (i.supervisionAvailable === null) missing.push({ field: 'supervisionAvailable', ask: `Is there a lead on ${i.to.projectName} who can take ${i.workers} more people for the day?` });
  if (i.productivityFactor === null) missing.push({ field: 'productivityFactor', ask: 'How much of a borrowed worker\'s day turns into progress while they learn the site?' });
  else if (!(i.productivityFactor > 0 && i.productivityFactor <= 1)) blockers.push('The productivity figure has to be between 0 and 1.');
  if (i.to.remainingLaborHours === null) missing.push({ field: 'to.remainingLaborHours', ask: `How many hours of work are left on ${i.to.projectName}?` });

  const rate = i.from.loadedRateCents;
  const waitCostCents = i.from.headcount * i.dayHours * rate;
  const waitCostWithLoanCents = Math.max(0, i.from.headcount - Math.max(0, i.workers)) * i.dayHours * rate;
  const ok = blockers.length === 0;
  const progressHours = ok && i.productivityFactor !== null ? round1(i.workers * i.dayHours * i.productivityFactor) : null;
  const pace = i.to.crewHeadcount * i.dayHours;
  const daysLeftBefore = i.to.remainingLaborHours !== null && pace > 0 ? round1(i.to.remainingLaborHours / pace) : null;
  const daysLeftAfter = daysLeftBefore !== null && progressHours !== null && i.to.remainingLaborHours !== null
    ? round1(Math.max(0, i.to.remainingLaborHours - progressHours) / pace) : null;
  return { feasible: ok && missing.length === 0, blockers, missing, waitCostCents, waitCostWithLoanCents, progressHours, daysLeftBefore, daysLeftAfter };
}
