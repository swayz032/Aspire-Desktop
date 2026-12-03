/**
 * Schedule story — what Tim tells on the guided Schedule (founder 2026-12-02: same playbook as Money; "a living canvas
 * like a movie"). Pure: the same world always tells the same story.
 *   week    your crews' next two working weeks, the job in focus in orange
 *   risk    the work that needs a late delivery (bad news → the glitch cut)
 *   ripple  if you wait: what MOVES (computed by the schedule engine) and what it does to your deadline
 *   option  each way out drawn as the week it would give you (the blocks glide between them)
 *   decide  the same decision as the Money story (one decision, one approval path, never inferred)
 *   watch   a job with nothing waiting: the next deadline and its spare days
 * Every date that moves comes from `previewScheduleChange`; every amount comes from the Money story. Nothing invented.
 */
import { previewScheduleChange, type TaskMove } from '@/lib/serviceLab/scheduleImpact';
import { scheduleInputsFromWorld, type WorldLike } from '@/lib/serviceLab/fromWorld';
import type { BusinessWorld } from '../businessWorld';
import { scheduleCopy, scheduleStoryCopy } from '../copy';
import { buildMoneyStory, type MoneyOption, type MoneyStory } from '../money/story';
import samples from '../../../../dev/magic-canvas-demo/schedule_lab_samples.json';

export type SchedChapter = 'week' | 'risk' | 'ripple' | 'option' | 'decide' | 'watch';
export type SchedBeat = { id: string; chapter: SchedChapter; line: string; support?: string; caveat?: string; optionId?: string };

export type Block = { id: string; projectId: string; job: string; task: string; crewId: string; start: string; end: string; focus: boolean; waits: boolean };
export type Lane = { crewId: string; crew: string; people: number; blocks: Block[] };
/** One arrangement of the two weeks (the plan, or the plan as an option would leave it). */
export type Board = { lanes: Lane[] };

export type SchedOption = {
  id: string;
  kind: 'wait' | 'switch';
  supplier: string | null;
  arrivesIso: string;
  board: Board;
  moves: TaskMove[];
  spareAfter: number;
  money: MoneyOption;
};

export type ScheduleStory = {
  projectId: string;
  name: string;
  tz: string;
  demo: boolean;
  /** Working days shown (YYYY-MM-DD), Monday of this week → Friday of next week. */
  days: string[];
  todayYmd: string;
  board: Board;
  deadline: { name: string; ymd: string; spareBefore: number } | null;
  problem: { taskId: string; crewId: string; crew: string; material: string; needIso: string; arrivesIso: string; workers: number } | null;
  ripple: { moves: TaskMove[]; spareAfter: number } | null;
  options: SchedOption[];
  money: MoneyStory | null;
  beats: SchedBeat[];
};

type World = BusinessWorld & WorldLike;

/** The lab's sample work added to the demo schedule (lab only, never on the map/tabs/production). */
export function withScheduleLabSamples<W extends { schedule: unknown[] }>(world: W): W {
  const have = new Set((world.schedule as { id: string }[]).map((s) => s.id));
  const extra = (samples.tasks as { id: string }[]).filter((t) => !have.has(t.id));
  return { ...world, schedule: [...world.schedule, ...extra] };
}

const ymdIn = (iso: string, tz: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: tz });
const addDays = (ymd: string, n: number) => new Date(Date.parse(`${ymd}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const weekdayOf = (ymd: string) => new Date(`${ymd}T12:00:00Z`).getUTCDay();

/** Working days from this week's Monday through next week's Friday (the calendar on file; Mon–Fri if none). */
export function twoWeeks(clockIso: string, tz: string, workingDays: readonly string[] | undefined): string[] {
  const today = ymdIn(clockIso, tz);
  const monday = addDays(today, -((weekdayOf(today) + 6) % 7));
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const work = new Set(workingDays && workingDays.length ? workingDays : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const out: string[] = [];
  for (let i = 0; i < 12; i += 1) { const d = addDays(monday, i); if (work.has(names[weekdayOf(d)])) out.push(d); }
  return out;
}

function boardOf(world: World, projectId: string, moves: readonly TaskMove[] = []): Board {
  const moved = new Map(moves.map((m) => [m.taskId, m]));
  const jobs = new Map(world.projects.map((p) => [p.id, p.name]));
  const orderIds = new Set(world.orders.filter((o) => o.status === 'delayed').map((o) => o.id));
  const lanes: Lane[] = world.crews.map((c) => ({
    crewId: c.id, crew: c.name, people: (c as { headcount?: number }).headcount ?? 0,
    blocks: world.schedule.filter((s) => s.crewId === c.id).map((s) => {
      const m = moved.get(s.id);
      return {
        id: s.id, projectId: s.projectId, job: jobs.get(s.projectId) ?? s.projectId, task: s.task, crewId: c.id,
        start: m?.start ?? s.start, end: m?.end ?? s.end, focus: s.projectId === projectId,
        waits: s.dependsOn.some((d) => orderIds.has(d)),
      };
    }).sort((x, y) => Date.parse(x.start) - Date.parse(y.start)),
  }));
  return { lanes: lanes.filter((l) => l.blocks.length > 0) };
}

const nameOf = (crew: string) => crew.split('·')[0].trim();

export function buildScheduleStory(world0: BusinessWorld, projectId: string): ScheduleStory | null {
  const world = withScheduleLabSamples(world0 as World);
  const project = world.projects.find((p) => p.id === projectId);
  if (!project) return null;
  const tz = world.timezone;
  const clock = world.clock ?? world.asOf;
  // Fail closed: without a clock there is no "this week" to draw.
  if (!clock) return null;
  const days = twoWeeks(clock, tz, world.workforcePlanning?.workingDays);
  const board = boardOf(world, projectId);
  const money = buildMoneyStory(world0, projectId);
  const ds = world.delayScenario?.projectId === projectId ? world.delayScenario : null;

  // Deadline (the next milestone on file) and its spare working days in today's plan.
  const base = previewScheduleChange(scheduleInputsFromWorld(world, { kind: 'shift', taskId: ds?.scheduleId ?? board.lanes.flatMap((l) => l.blocks).find((b) => b.focus)?.id ?? '', workingDays: 0 }));
  const ms = base.milestones.find((m) => m.projectId === projectId) ?? null;
  const deadline = ms ? { name: ms.name, ymd: ms.date.slice(0, 10), spareBefore: ms.slackBefore ?? 0 } : null;

  const beats: SchedBeat[] = [];
  const crewsBooked = board.lanes.length;
  const jobsBooked = new Set(board.lanes.flatMap((l) => l.blocks.map((b) => b.projectId))).size;

  if (!ds) {
    beats.push({ id: 'week', chapter: 'week', line: scheduleStoryCopy.weekLine(crewsBooked, jobsBooked) });
    if (deadline) beats.push({ id: 'watch', chapter: 'watch', line: scheduleStoryCopy.watchLine, support: scheduleStoryCopy.watchSupport(project.name, `${deadline.ymd}T12:00:00`, deadline.spareBefore, tz) });
    return { projectId, name: project.name, tz, demo: true, days, todayYmd: ymdIn(clock, tz), board, deadline, problem: null, ripple: null, options: [], money, beats };
  }

  const task = world.schedule.find((s) => s.id === ds.scheduleId);
  const order = world.orders.find((o) => o.id === ds.orderId);
  const crew = world.crews.find((c) => c.id === ds.crewId);
  if (!task || !order || !crew) return null;
  const problem = { taskId: task.id, crewId: crew.id, crew: nameOf(crew.name), material: order.material, needIso: task.start, arrivesIso: order.reportedDelivery, workers: ds.affectedWorkers };

  // What moves for a given delivery time (the engine decides; the order's date is the only input changed).
  const asIf = (arrivesIso: string) => {
    const w = { ...world, orders: world.orders.map((o) => (o.id === order.id ? { ...o, reportedDelivery: arrivesIso } : o)) };
    const p = previewScheduleChange(scheduleInputsFromWorld(w, { kind: 'wait_for_dependencies', taskId: task.id }));
    const spare = p.milestones.find((m) => m.projectId === projectId)?.slackAfter ?? deadline?.spareBefore ?? 0;
    return { moves: p.moves, board: boardOf(w, projectId, p.moves), spare };
  };
  const waiting = asIf(order.reportedDelivery);
  const ripple = { moves: waiting.moves, spareAfter: waiting.spare };

  const options: SchedOption[] = (money?.options ?? []).map((o) => {
    const r = o.kind === 'wait' ? waiting : asIf(o.arrivesIso);
    return { id: o.id, kind: o.kind, supplier: o.kind === 'switch' ? o.supplier : null, arrivesIso: o.arrivesIso, board: r.board, moves: r.moves, spareAfter: r.spare, money: o };
  });

  const own = (m: TaskMove) => m.taskId === task.id;
  const first = waiting.moves.find(own);
  const next = waiting.moves.find((m) => !own(m) && m.projectId === projectId) ?? null;
  const cost = money?.problem ? scheduleCopy.delayCost({ crew: problem.crew, workers: ds.affectedWorkers, hours: ds.affectedHoursPerWorker, days: 1, rateCents: ds.loadedRateCents ?? 0, costCents: money.problem.costCents }).text : undefined;

  beats.push({ id: 'week', chapter: 'week', line: scheduleStoryCopy.weekLine(crewsBooked, jobsBooked), support: scheduleStoryCopy.weekSupport(problem.crew, project.name, task.start, tz) });
  beats.push({ id: 'risk', chapter: 'risk', line: scheduleStoryCopy.riskLine(problem.crew, order.material, task.start, order.reportedDelivery, tz), support: cost });
  if (first) {
    beats.push({
      id: 'ripple', chapter: 'ripple',
      line: scheduleStoryCopy.rippleLine(task.task, first.start, next ? { task: next.task, toIso: next.start } : null, tz),
      support: deadline ? scheduleStoryCopy.spare(waiting.spare, deadline.spareBefore, `${deadline.ymd}T12:00:00`, tz) : undefined,
    });
  }
  for (const o of options) {
    const moved = o.moves.find(own);
    const line = moved ? scheduleStoryCopy.optionMoves(o.supplier, task.task, moved.start, tz) : scheduleStoryCopy.optionHolds(o.supplier ?? '');
    beats.push({ id: `option:${o.id}`, chapter: 'option', optionId: o.id, line, support: o.money.line });
  }
  const decide = money?.beats.find((b) => b.chapter === 'decide');
  if (decide) beats.push({ id: 'decide', chapter: 'decide', line: decide.line, support: decide.support, caveat: decide.caveat });

  return { projectId, name: project.name, tz, demo: true, days, todayYmd: ymdIn(clock, tz), board, deadline, problem, ripple, options, money, beats };
}
