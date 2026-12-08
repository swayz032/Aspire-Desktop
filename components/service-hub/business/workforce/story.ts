/**
 * Workforce story — what Tim tells on the guided Workforce (founder 2026-12-02: "Tim moves everything").
 *   people  your crews as cards; Tim picks up each one and ends holding the crew this story is about (Drag Cards)
 *   free    the day that crew can't work, beside the crew itself (Image Reveal close-up; no words on the picture)
 *   lend    the move: the crew travels from its job to the job that needs hands (Glass Crews)
 *   ways    the three ways to handle that day, turned one at a time (Works Wheel)
 *   board   where everyone would be that week (the Schedule board, with the loan on it)
 *   decide  lend them or not — an explicit answer only; nothing moves until the people involved confirm
 * Numbers: the day's wait from the Schedule/Money stories; the loan from `previewCrewLoan` (one day, owner-reviewed
 * productivity, fails closed). Pure: the same world always tells the same story.
 */
import { previewCrewLoan, type CrewLoanPreview } from '@/lib/serviceLab/crewLoan';
import type { VisualBlock } from '@/lib/magicCanvas/composition';
import type { BusinessWorld } from '../businessWorld';
import { workforceStoryCopy as W } from '../copy';
import { buildScheduleStory, type Board, type ScheduleStory } from '../schedule/story';
import type { DecisionStatus } from '../money/timSync';

export type WorkChapter = 'people' | 'free' | 'lend' | 'ways' | 'board' | 'decide' | 'watch';
export type WorkBeat = { id: string; chapter: WorkChapter; line: string; support?: string; caveat?: string; inner?: number };

export type WorkforceStory = {
  projectId: string;
  name: string;
  tz: string;
  demo: boolean;
  crews: VisualOfList;
  loan: null | {
    crewId: string; crew: string; people: number; dayIso: string; mondayIso: string | null;
    toProjectId: string; to: string; preview: CrewLoanPreview; pair: VisualOfPair; ways: VisualOfList; board: Board;
  };
  schedule: ScheduleStory | null;
  beats: WorkBeat[];
};
type VisualOfList = Extract<VisualBlock, { primitive: 'evidence-list' }>;
type VisualOfPair = Extract<VisualBlock, { primitive: 'compare-pair' }>;

const short = (crew: string) => crew.split('·')[0].trim();

/** The job that can use a lending crew that day: same trade, a lead on site, the most work left. */
function receiver(world: BusinessWorld, fromProjectId: string, skills: readonly string[]) {
  const plan = world.workforcePlanning?.projects ?? {};
  return Object.entries(plan)
    .filter(([id, p]) => id !== fromProjectId && p.leadAvailable && p.requiredSkills.some((s) => skills.includes(s)))
    .sort((a, b) => b[1].remainingLaborHours - a[1].remainingLaborHours)[0] ?? null;
}

export function buildWorkforceStory(world: BusinessWorld, projectId: string): WorkforceStory | null {
  const project = world.projects.find((p) => p.id === projectId);
  if (!project) return null;
  const tz = world.timezone;
  const sched = buildScheduleStory(world, projectId);
  const jobs = new Map(world.projects.map((p) => [p.id, p.name]));
  const lanes = sched?.board.lanes ?? [];
  const jobOf = (crewId: string) => {
    const b = lanes.find((l) => l.crewId === crewId)?.blocks;
    return b && b.length ? jobs.get(b[0].projectId) ?? b[0].projectId : null;
  };
  const focusCrew = sched?.problem?.crewId ?? lanes.find((l) => l.blocks.some((b) => b.focus))?.crewId ?? null;
  const crewList = world.crews.filter((c) => jobOf(c.id));
  // The crew this story is about goes last, so Tim ends holding it.
  const ordered = [...crewList.filter((c) => c.id !== focusCrew), ...crewList.filter((c) => c.id === focusCrew)];
  const crews: VisualOfList = {
    primitive: 'evidence-list',
    // Heading only: in the pile, the heading is the part every card keeps visible (nothing hidden under the next card).
    items: ordered.map((c) => ({ key: c.id, tag: short(c.name), title: W.crewTitle(c.headcount, jobOf(c.id) ?? ''), highlighted: c.id === focusCrew })),
  };
  const people = crewList.reduce((n, c) => n + c.headcount, 0);
  const beats: WorkBeat[] = [];
  const focus = world.crews.find((c) => c.id === focusCrew);
  beats.push({ id: 'people', chapter: 'people', line: W.peopleLine(crewList.length, people), support: focus ? W.peopleSupport(short(focus.name), project.name) : undefined });

  const problem = sched?.problem ?? null;
  const fromCrew = problem ? world.crews.find((c) => c.id === problem.crewId) : null;
  const rx = fromCrew ? receiver(world, projectId, fromCrew.skills) : null;
  if (!sched || !problem || !fromCrew || !rx || fromCrew.loadedHourlyRatePerWorkerCents === undefined) {
    beats.push({ id: 'watch', chapter: 'watch', line: W.watchLine });
    return { projectId, name: project.name, tz, demo: true, crews, loan: null, schedule: sched, beats };
  }

  const [toId, toPlan] = rx;
  const to = jobs.get(toId) ?? toId;
  const toCrewId = lanes.find((l) => l.blocks.some((b) => b.projectId === toId))?.crewId;
  const toCrew = world.crews.find((c) => c.id === toCrewId);
  const wait = sched.options.find((o) => o.kind === 'wait') ?? null;
  // On the loan day the lending crew has nothing it can do on its own job (its work waits on the late delivery).
  const dayYmd = new Date(problem.needIso).toLocaleDateString('en-CA', { timeZone: tz });
  const stillWorks = (wait?.board.lanes.find((l) => l.crewId === fromCrew.id)?.blocks ?? [])
    .some((b) => new Date(b.start).toLocaleDateString('en-CA', { timeZone: tz }) <= dayYmd && new Date(b.end).toLocaleDateString('en-CA', { timeZone: tz }) >= dayYmd);
  const preview = previewCrewLoan({
    workers: fromCrew.headcount, dayHours: world.workforcePlanning?.hoursPerDay ?? 8,
    from: { crew: short(fromCrew.name), headcount: fromCrew.headcount, loadedRateCents: fromCrew.loadedHourlyRatePerWorkerCents, skills: fromCrew.skills, projectName: project.name, hasWorkThatDay: stillWorks },
    to: { projectName: to, requiredSkills: toPlan.requiredSkills, remainingLaborHours: toPlan.remainingLaborHours, crewHeadcount: toCrew?.headcount ?? 0 },
    productivityFactor: world.workforcePlanning?.addedWorkerProductivity.sameTrade ?? null,
    supervisionAvailable: toPlan.leadAvailable,
  });
  if (!preview.feasible || preview.daysLeftAfter === null || preview.daysLeftBefore === null) {
    beats.push({ id: 'watch', chapter: 'watch', line: W.watchLine });
    return { projectId, name: project.name, tz, demo: true, crews, loan: null, schedule: sched, beats };
  }

  const crew = short(fromCrew.name);
  const fromPlan = world.workforcePlanning?.projects[projectId];
  const fromDays = fromPlan ? Math.round((fromPlan.remainingLaborHours / (fromCrew.headcount * (world.workforcePlanning?.hoursPerDay ?? 8))) * 10) / 10 : 0;
  const pair: VisualOfPair = {
    primitive: 'compare-pair', unit: 'working_days', scaleMax: Math.max(fromDays, preview.daysLeftBefore),
    options: [
      { key: projectId, title: project.name, value: fromDays, detail: W.fromDetail(crew, problem.needIso, tz), selected: false },
      { key: toId, title: to, value: preview.daysLeftAfter, detail: W.toDetail(fromCrew.headcount), tag: W.toTag, selected: true },
    ],
  };
  const switchOpt = sched.options.find((o) => o.kind === 'switch' && o.money.recommended) ?? sched.options.find((o) => o.kind === 'switch') ?? null;
  const ways: VisualOfList = {
    primitive: 'evidence-list',
    items: [
      { key: 'wait', tag: W.optionTag, title: W.optWait.title, detail: W.optWait.detail(preview.waitCostCents), highlighted: false },
      { key: 'lend', tag: W.optionTag, title: W.optLend.title(to), detail: W.optLend.detail(preview.waitCostCents), highlighted: true },
      ...(switchOpt?.supplier ? [{ key: 'switch', tag: W.optionTag, title: W.optSwitch.title(switchOpt.supplier), detail: W.optSwitch.detail(crew, project.name), highlighted: false }] : []),
    ],
  };
  // The week with the loan on it: the plan as waiting leaves it, plus the crew's day on the other job.
  const base = wait?.board ?? sched.board;
  const board: Board = {
    lanes: base.lanes.map((l) => (l.crewId !== fromCrew.id ? l : {
      ...l,
      blocks: [...l.blocks, { id: 'LOAN', projectId: toId, job: to, task: W.loanBlock(to), crewId: l.crewId, start: problem.needIso, end: problem.needIso, focus: false, waits: false }]
        .sort((a, b) => Date.parse(a.start) - Date.parse(b.start)),
    })),
  };
  const monday = wait?.moves.find((m) => m.taskId === problem.taskId)?.start ?? null;

  beats.push({ id: 'free', chapter: 'free', line: W.freeLine(crew, fromCrew.headcount, problem.needIso, tz), support: W.freeSupport(preview.waitCostCents) });
  beats.push({ id: 'lend', chapter: 'lend', line: W.lendLine(fromCrew.headcount, to, problem.needIso, preview.waitCostCents, tz), support: W.lendSupport(to, preview.daysLeftAfter, preview.daysLeftBefore) });
  const lines = [W.waysLine.wait(crew), W.waysLine.lend(to), ...(switchOpt?.supplier ? [W.waysLine.switch(switchOpt.supplier)] : [])];
  lines.forEach((line, k) => beats.push({ id: `ways:${k}`, chapter: 'ways', line, inner: k }));
  if (monday) beats.push({ id: 'board', chapter: 'board', line: W.boardLine(crew, to, monday, tz) });
  beats.push({ id: 'decide', chapter: 'decide', line: W.decideLine(crew, to.split(' ')[0]), caveat: switchOpt?.supplier ? W.decideCaveat(switchOpt.supplier, crew, project.name) : undefined });

  return {
    projectId, name: project.name, tz, demo: true, crews,
    loan: { crewId: fromCrew.id, crew, people: fromCrew.headcount, dayIso: problem.needIso, mondayIso: monday, toProjectId: toId, to, preview, pair, ways, board },
    schedule: sched, beats,
  };
}

// ── The decision (an explicit answer only; never inferred from silence) ───────────────────────────────────────────
export type LoanAnswer = 'approve' | 'reject' | 'defer' | 'reconsider';
export function answerLoan(state: DecisionStatus, answer: LoanAnswer): DecisionStatus {
  if (answer === 'reconsider') return 'pending';
  if (state !== 'pending') return state; // answering twice changes nothing (idempotent)
  return answer === 'approve' ? 'approved' : answer === 'reject' ? 'rejected' : 'deferred';
}
export const loanFollowUp = (story: WorkforceStory): { key: string; label: string }[] =>
  (story.loan ? W.followUp(story.loan.crew, story.loan.to).map((label, i) => ({ key: `step${i}`, label })) : []);
