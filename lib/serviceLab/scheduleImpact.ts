/**
 * Schedule what-if (V5 scheduling equivalent, P0, read-only): "what happens if this task moves?"
 * Propagates a change through task and delivery dependencies on the working calendar, across every
 * project connected by those dependencies or by shared crews, and flags conflicts and infeasible
 * options instead of guessing (Addendum V1.1 §2 "My Schedule", MC-46). Never writes a schedule.
 *
 * Times are handled as the task's own wall-clock time + UTC offset, so a Thursday 8 AM shift moved one
 * working day becomes Friday 8 AM in the same offset. Daylight-saving transitions are not applied.
 */
import {
  CALCULATION_VERSION, freezeDeep, makeScenarioId, outcome,
  type MissingInput, type Outcome, type ScenarioResult,
} from './scenario';

export type Weekday = 'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
const WEEKDAYS: readonly Weekday[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const isWeekday = (v: string): v is Weekday => (WEEKDAYS as readonly string[]).includes(v);

export type ScheduleTask = { id: string; projectId: string; crewId: string | null; task: string; start: string; end: string; status?: string; dependsOn: string[] };
export type ScheduleOrder = { id: string; projectId: string; material: string; reportedDelivery: string | null; status: string };
export type ScheduleCrew = { id: string; name: string; skills: string[] };
export type WorkingCalendar = { workingDays: Weekday[]; holidays?: string[] };
export type ScheduleMilestone = { projectId: string; name: string; date: string };

export type ScheduleChange =
  | { kind: 'shift'; taskId: string; workingDays: number }
  | { kind: 'wait_for_dependencies'; taskId: string }
  | { kind: 'reassign'; taskId: string; toCrewId: string };

export type ScheduleInputs = {
  tenantScope: string;
  revision: number;
  asOf: string;
  tasks: ScheduleTask[];
  orders: ScheduleOrder[];
  crews: ScheduleCrew[];
  /** null = no working calendar on file → blocked (dates can't be computed honestly). */
  calendar: WorkingCalendar | null;
  /** Skills each job needs (owner-reviewed); null = unknown → reassignments can't be checked. */
  projectSkills: Record<string, string[]> | null;
  milestones: ScheduleMilestone[];
  projectNames: Record<string, string>;
  change: ScheduleChange;
};

export type TaskMove = {
  taskId: string; projectId: string; task: string; crewId: string | null;
  fromStart: string; fromEnd: string; start: string; end: string;
  /** Working days later (+) or earlier (−) than planned. */
  slipWorkingDays: number;
  reason: 'requested' | 'dependency' | 'reassigned';
};
export type ConflictKind = 'crew_double_booked' | 'starts_before_dependency' | 'skill_mismatch' | 'unassigned';
export type ScheduleConflict = { kind: ConflictKind; taskIds: string[]; projectIds: string[]; existing: boolean; message: string };
export type MilestoneCheck = {
  projectId: string; name: string; date: string;
  lastWorkDayBefore: string | null; lastWorkDayAfter: string | null;
  /** Working days between the last scheduled work day and the milestone (negative = after it). */
  slackBefore: number | null; slackAfter: number | null;
  atRisk: boolean;
};
export type SchedulePreview = { result: ScenarioResult; moves: TaskMove[]; conflicts: ScheduleConflict[]; resolved: ScheduleConflict[]; milestones: MilestoneCheck[] };

// ── wall-clock time ────────────────────────────────────────────────────────────────────────────────
type Local = { day: number; minutes: number; offset: string; offsetMin: number };
type Slot = { start: Local; end: Local };
const DAY_MS = 86_400_000;
const ISO = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseLocal(iso: string): Local | null {
  const m = ISO.exec(iso);
  if (!m) return null;
  const offset = m[7];
  const offsetMin = offset === 'Z' ? 0 : (offset[0] === '-' ? -1 : 1) * (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6)));
  return { day: Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY_MS, minutes: +m[4] * 60 + +m[5], offset, offsetMin };
}
const parseDay = (date: string): number | null => {
  const m = DATE.exec(date);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY_MS : null;
};
const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10);
const formatLocal = (l: Local) => `${dayKey(l.day)}T${pad(Math.floor(l.minutes / 60))}:${pad(l.minutes % 60)}:00${l.offset}`;
const epoch = (l: Local) => l.day * DAY_MS + l.minutes * 60_000 - l.offsetMin * 60_000;
const weekday = (day: number): Weekday => WEEKDAYS[(((day + 4) % 7) + 7) % 7];
/** "Mon Dec 7" — deterministic, locale-free, for plain-English messages. */
export function shortDay(day: number): string {
  const d = new Date(day * DAY_MS);
  return `${weekday(day)} ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
const clock = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h % 12 === 0 ? 12 : h % 12}${m ? `:${pad(m)}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
};
const when = (l: Local) => `${shortDay(l.day)} ${clock(l.minutes)}`;

function calendarOps(cal: WorkingCalendar) {
  const holidays = new Set(cal.holidays ?? []);
  const isWorking = (day: number) => cal.workingDays.includes(weekday(day)) && !holidays.has(dayKey(day));
  /** Move n working days from `day` (n may be negative); a non-working start counts from the next working day. */
  const addWorkingDays = (day: number, n: number) => {
    let d = day;
    const step = n >= 0 ? 1 : -1;
    let left = Math.abs(n);
    if (n === 0) { while (!isWorking(d)) d += 1; return d; }
    while (left > 0) { d += step; if (isWorking(d)) left -= 1; }
    return d;
  };
  /** Signed count of working days in (a, b]. */
  const between = (a: number, b: number) => {
    let n = 0;
    if (b >= a) { for (let d = a + 1; d <= b; d += 1) if (isWorking(d)) n += 1; return n; }
    for (let d = b + 1; d <= a; d += 1) if (isWorking(d)) n -= 1;
    return n;
  };
  return { isWorking, addWorkingDays, between };
}

// ── engine ─────────────────────────────────────────────────────────────────────────────────────────
export function previewScheduleChange(input: ScheduleInputs): SchedulePreview {
  const blockers: string[] = [];
  const missing: MissingInput[] = [];
  const assumptions = [
    'Only tasks already on the schedule are checked; work not yet on the calendar is not placed.',
    'Task lengths and times of day stay the same; a task waiting on something moves to the first working day it can start.',
  ];
  const nameOf = (projectId: string) => input.projectNames[projectId] ?? projectId;
  const tasks = new Map(input.tasks.map((t) => [t.id, t]));
  const orders = new Map(input.orders.map((o) => [o.id, o]));
  const target = tasks.get(input.change.taskId);
  const question = questionFor(input, target);

  const cal = input.calendar;
  if (!cal || cal.workingDays.length === 0) {
    missing.push({ field: 'workingCalendar', why: 'Moving work needs to know which days the crews work.', ask: 'Which days of the week do your crews work?' });
  } else if (!cal.holidays || cal.holidays.length === 0) {
    assumptions.push('No holidays or shutdown days are on file.');
  }
  if (!target) blockers.push(`There is no task ${input.change.taskId} on the schedule.`);

  const slots = new Map<string, Slot>();
  for (const t of input.tasks) {
    const start = parseLocal(t.start);
    const end = parseLocal(t.end);
    if (!start || !end || epoch(end) <= epoch(start)) blockers.push(`${t.task} (${t.id}) has unreadable or reversed times.`);
    else slots.set(t.id, { start, end });
  }
  for (const t of input.tasks) {
    for (const dep of t.dependsOn) {
      if (!tasks.has(dep) && !orders.has(dep)) blockers.push(`${t.task} depends on ${dep}, which is not on file.`);
      const o = orders.get(dep);
      if (o && (o.reportedDelivery === null || !parseLocal(o.reportedDelivery))) {
        missing.push({ field: `orders.${o.id}.reportedDelivery`, why: `${t.task} waits on ${o.material}.`, ask: `When will the ${o.material.toLowerCase()} arrive?` });
      }
    }
  }

  if (!cal || cal.workingDays.length === 0 || blockers.length > 0 || missing.length > 0 || !target) {
    return finish(input, question, { feasible: false, blockers, assumptions, missing, moves: [], conflicts: [], resolved: [], milestones: [] });
  }

  const ops = calendarOps(cal);
  const baseline = new Map([...slots].map(([id, s]) => [id, s]));
  const crewOf = new Map(input.tasks.map((t) => [t.id, t.crewId]));
  const span = (s: Slot) => ops.between(s.start.day, s.end.day);
  const shifted = (s: Slot, n: number): Slot => {
    const startDay = ops.addWorkingDays(s.start.day, n);
    return { start: { ...s.start, day: startDay }, end: { ...s.end, day: ops.addWorkingDays(startDay, span(s)) } };
  };
  /** Latest moment a task's dependencies are ready, given the current (possibly moved) slots. */
  const readyAt = (t: ScheduleTask, current: Map<string, Slot>): { at: number; label: string } | null => {
    let best: { at: number; label: string } | null = null;
    for (const dep of t.dependsOn) {
      const s = current.get(dep);
      const o = orders.get(dep);
      const local = s ? s.end : o?.reportedDelivery ? parseLocal(o.reportedDelivery) : null;
      if (!local) continue;
      const label = s ? `${tasks.get(dep)?.task ?? dep} finishes ${when(local)}` : `the ${o?.material.toLowerCase() ?? dep} arrives ${when(local)}`;
      if (!best || epoch(local) > best.at) best = { at: epoch(local), label };
    }
    return best;
  };
  /** Smallest n ≥ 0 working days so the slot starts at/after `at`. */
  const earliestShift = (s: Slot, at: number) => {
    for (let n = 0; n <= 366; n += 1) if (epoch(shifted(s, n).start) >= at) return n;
    return null;
  };

  const conflictsFor = (current: Map<string, Slot>, crews: Map<string, string | null>, focus: Set<string>): ScheduleConflict[] => {
    const out: ScheduleConflict[] = [];
    for (const t of input.tasks) {
      const s = current.get(t.id);
      const ready = s ? readyAt(t, current) : null;
      if (s && ready && epoch(s.start) < ready.at) {
        out.push({ kind: 'starts_before_dependency', taskIds: [t.id], projectIds: [t.projectId], existing: false, message: `${t.task} (${nameOf(t.projectId)}) is set for ${when(s.start)}, but ${ready.label}.` });
      }
      if (focus.has(t.id) && crews.get(t.id) === null) {
        out.push({ kind: 'unassigned', taskIds: [t.id], projectIds: [t.projectId], existing: false, message: `${t.task} (${nameOf(t.projectId)}) has no crew assigned.` });
      }
    }
    const list = input.tasks.filter((t) => crews.get(t.id));
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i];
        const b = list[j];
        const sa = current.get(a.id);
        const sb = current.get(b.id);
        if (!sa || !sb || crews.get(a.id) !== crews.get(b.id)) continue;
        if (epoch(sa.start) < epoch(sb.end) && epoch(sb.start) < epoch(sa.end)) {
          const crew = input.crews.find((c) => c.id === crews.get(a.id));
          out.push({ kind: 'crew_double_booked', taskIds: [a.id, b.id].sort(), projectIds: [...new Set([a.projectId, b.projectId])].sort(), existing: false,
            message: `${crew?.name ?? crews.get(a.id)} would be on ${a.task} (${nameOf(a.projectId)}) and ${b.task} (${nameOf(b.projectId)}) at the same time on ${shortDay(Math.max(sa.start.day, sb.start.day))}.` });
        }
      }
    }
    return out;
  };
  const key = (c: ScheduleConflict) => `${c.kind}:${c.taskIds.join(',')}`;
  const before = conflictsFor(baseline, crewOf, new Set([target.id]));
  const beforeKeys = new Set(before.map(key));

  // Apply the requested change.
  const current = new Map(baseline);
  const crews = new Map(crewOf);
  const moved = new Map<string, TaskMove['reason']>();
  const change = input.change;
  const extra: ScheduleConflict[] = [];
  const targetSlot = baseline.get(target.id);
  if (!targetSlot) throw new Error('unreachable: target slot validated above');
  if (change.kind === 'shift') {
    if (!Number.isInteger(change.workingDays) || change.workingDays === 0) blockers.push('Move the task by a whole number of working days (not zero).');
    else { current.set(target.id, shifted(targetSlot, change.workingDays)); moved.set(target.id, 'requested'); }
  } else if (change.kind === 'wait_for_dependencies') {
    const ready = readyAt(target, current);
    if (!ready) blockers.push(`${target.task} doesn't wait on anything.`);
    else {
      const n = earliestShift(targetSlot, ready.at);
      if (n === null) blockers.push(`No working day within a year lets ${target.task} start after ${ready.label}.`);
      else if (n > 0) { current.set(target.id, shifted(targetSlot, n)); moved.set(target.id, 'requested'); }
    }
  } else {
    const crew = input.crews.find((c) => c.id === change.toCrewId);
    if (!crew) blockers.push(`There is no crew ${change.toCrewId}.`);
    else if (crew.id === target.crewId) blockers.push(`${crew.name} already has ${target.task}.`);
    else {
      crews.set(target.id, crew.id);
      moved.set(target.id, 'reassigned');
      const needs = input.projectSkills?.[target.projectId] ?? null;
      if (!needs) missing.push({ field: `projectSkills.${target.projectId}`, why: 'Reassigning work needs the skills the job requires.', ask: `What trade skills does ${nameOf(target.projectId)} need?` });
      else if (!needs.some((s) => crew.skills.includes(s))) {
        extra.push({ kind: 'skill_mismatch', taskIds: [target.id], projectIds: [target.projectId], existing: false,
          message: `${crew.name} lists ${crew.skills.join(', ')}; ${nameOf(target.projectId)} needs ${needs.join(', ')}.` });
      }
    }
  }

  // Propagate: dependents are pushed to the first working day they can start (never pulled earlier).
  const queue = [...moved.keys()];
  while (queue.length > 0) {
    const id = queue.shift() as string;
    for (const d of input.tasks.filter((t) => t.dependsOn.includes(id))) {
      const ready = readyAt(d, current);
      const s = current.get(d.id);
      if (!ready || !s || epoch(s.start) >= ready.at) continue;
      const n = earliestShift(s, ready.at);
      if (n === null) { blockers.push(`${d.task} can't be fitted after ${ready.label}.`); continue; }
      current.set(d.id, shifted(s, n));
      if (!moved.has(d.id)) moved.set(d.id, 'dependency');
      queue.push(d.id);
    }
  }

  const focus = new Set([target.id, ...moved.keys()]);
  const after = [...conflictsFor(current, crews, focus), ...extra];
  const afterKeys = new Set(after.map(key));
  // Report what this change causes or leaves standing on the work it touches — not unrelated old issues.
  const conflicts = after.map((c) => ({ ...c, existing: beforeKeys.has(key(c)) }))
    .filter((c) => !c.existing || c.taskIds.some((id) => focus.has(id)));
  const resolved = before.filter((c) => !afterKeys.has(key(c))).map((c) => ({ ...c, existing: true }));

  const moves: TaskMove[] = [...moved].map(([id, reason]) => {
    const t = tasks.get(id) as ScheduleTask;
    const was = baseline.get(id) as Slot;
    const now = current.get(id) as Slot;
    return { taskId: id, projectId: t.projectId, task: t.task, crewId: crews.get(id) ?? null,
      fromStart: formatLocal(was.start), fromEnd: formatLocal(was.end), start: formatLocal(now.start), end: formatLocal(now.end),
      slipWorkingDays: ops.between(was.start.day, now.start.day), reason };
  });

  // Milestones of every project the change touches (moved tasks, new conflicts).
  const touched = new Set([target.projectId, ...moves.map((m) => m.projectId), ...conflicts.filter((c) => !c.existing).flatMap((c) => c.projectIds)]);
  const lastDay = (projectId: string, m: Map<string, Slot>) => {
    const ends = input.tasks.filter((t) => t.projectId === projectId).map((t) => m.get(t.id)?.end.day).filter((d): d is number => d !== undefined);
    return ends.length ? Math.max(...ends) : null;
  };
  const milestones: MilestoneCheck[] = input.milestones.filter((m) => touched.has(m.projectId)).map((m) => {
    const due = parseDay(m.date);
    const b = lastDay(m.projectId, baseline);
    const a = lastDay(m.projectId, current);
    const slack = (d: number | null) => (d === null || due === null ? null : ops.between(d, due));
    const slackAfter = slack(a);
    return { projectId: m.projectId, name: m.name, date: m.date, lastWorkDayBefore: b === null ? null : dayKey(b), lastWorkDayAfter: a === null ? null : dayKey(a),
      slackBefore: slack(b), slackAfter, atRisk: slackAfter !== null && slackAfter < 0 };
  });

  const newConflicts = conflicts.filter((c) => !c.existing);
  const feasible = blockers.length === 0 && newConflicts.length === 0 && conflicts.every((c) => c.kind !== 'starts_before_dependency' || !c.taskIds.includes(target.id));
  return finish(input, question, { feasible, blockers, assumptions, missing, moves, conflicts, resolved, milestones });
}

function questionFor(input: ScheduleInputs, target: ScheduleTask | undefined): string {
  const name = target?.task ?? input.change.taskId;
  const c = input.change;
  if (c.kind === 'shift') return `What happens if ${name} moves ${c.workingDays > 0 ? 'later' : 'earlier'} by ${Math.abs(c.workingDays)} working day${Math.abs(c.workingDays) === 1 ? '' : 's'}?`;
  if (c.kind === 'wait_for_dependencies') return `What happens if ${name} waits until everything it needs is ready?`;
  const crew = input.crews.find((x) => x.id === c.toCrewId);
  return `What happens if ${crew?.name ?? c.toCrewId} takes ${name}?`;
}

type Parts = { feasible: boolean; blockers: string[]; assumptions: string[]; missing: MissingInput[]; moves: TaskMove[]; conflicts: ScheduleConflict[]; resolved: ScheduleConflict[]; milestones: MilestoneCheck[] };

function finish(input: ScheduleInputs, question: string, p: Parts): SchedulePreview {
  const computed = p.blockers.length === 0 && p.missing.length === 0;
  const headline: Outcome[] = [
    outcome('tasks_moved', 'count', computed ? p.moves.length : null),
    outcome('new_conflicts', 'count', computed ? p.conflicts.filter((c) => !c.existing).length : null),
    outcome('resolved_conflicts', 'count', computed ? p.resolved.length : null),
    ...p.milestones.map((m) => outcome(`milestone_slack_working_days_${m.projectId}`, 'days', m.slackAfter)),
  ];
  const sourceIds = [...new Set([input.change.taskId, ...p.moves.map((m) => m.taskId), ...p.conflicts.flatMap((c) => c.taskIds), ...p.moves.map((m) => m.projectId)])];
  const result: ScenarioResult = {
    scenarioId: makeScenarioId('schedule-change', input),
    tenantScope: input.tenantScope,
    baselineRevision: input.revision,
    asOf: input.asOf,
    mode: 'hypothetical',
    question,
    paths: [{
      id: input.change.kind,
      label: question.replace(/^What happens if /, '').replace(/\?$/, ''),
      feasible: p.feasible,
      blockers: [...p.blockers, ...p.conflicts.filter((c) => !c.existing).map((c) => c.message)],
      assumptions: p.assumptions,
      evidenceRefs: [],
      outcomes: [...headline, ...p.moves.map((m) => outcome(`slip_working_days_${m.taskId}`, 'days', m.slipWorkingDays))],
    }],
    outcomes: headline,
    method: 'deterministic: shift on the working calendar, push dependents to the first working day after their latest dependency (tasks and deliveries), then check crew double-booking, skills and milestones',
    seed: null,
    uncertainty: 'conditional',
    missingInputs: p.missing,
    status: !computed ? 'blocked' : p.feasible ? 'complete' : 'blocked',
    provenance: { sourceIds, fixtureRevision: input.revision, computedAt: input.asOf },
    calculationVersion: CALCULATION_VERSION,
  };
  return freezeDeep({ result, moves: p.moves, conflicts: p.conflicts, resolved: p.resolved, milestones: p.milestones });
}

/**
 * Today's milestone slack for one project (no change applied): working days between the project's last
 * scheduled work day and its milestone, on the same working calendar the what-ifs use. null when the calendar,
 * the milestone or any task time is missing (never guessed).
 */
export function baselineMilestone(input: Omit<ScheduleInputs, 'change'>, projectId: string): MilestoneCheck | null {
  const cal = input.calendar;
  const m = input.milestones.find((x) => x.projectId === projectId);
  if (!cal || cal.workingDays.length === 0 || !m) return null;
  const due = parseDay(m.date);
  const days: number[] = [];
  for (const t of input.tasks.filter((x) => x.projectId === projectId)) {
    const end = parseLocal(t.end);
    if (!end) return null;
    days.push(end.day);
  }
  if (due === null || days.length === 0) return null;
  const last = Math.max(...days);
  const slack = calendarOps(cal).between(last, due);
  return { projectId, name: m.name, date: m.date, lastWorkDayBefore: dayKey(last), lastWorkDayAfter: dayKey(last), slackBefore: slack, slackAfter: slack, atRisk: slack < 0 };
}
