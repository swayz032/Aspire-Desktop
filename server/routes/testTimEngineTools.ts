/**
 * Test Tim what-if tools backed by the Service Lab engine (lib/serviceLab) — the same engine the canvas
 * previews use, so Tim and the screen can never disagree and no maths is duplicated. DEV ONLY, read-only:
 * nothing is rescheduled or reassigned. Money comes back as cents AND a ready-to-say `*Usd` string, dates as
 * ready-to-say text, so the voice model never converts numbers itself.
 */
import {
  crewTransferInputsFromWorld, formatUsd, previewCrewTransfer, previewScheduleChange, scheduleInputsFromWorld,
  type ScenarioResult, type ScheduleChange, type WorldLike,
} from '../../lib/serviceLab';

type Params = Record<string, unknown>;
type World = WorldLike & {
  timezone?: string;
  projects: Array<{ id: string; name: string; crewId?: string | null; nextMilestone?: string; nextMilestoneDate?: string }>;
};
export type EngineToolResult = Record<string, unknown>;

const PROJECT_ID = /^P-\d{2}$/;
const fail = (code: string, message: string): EngineToolResult => ({ status: 'error', code, message });
const metric = (r: ScenarioResult, name: string): number | null => r.paths[0]?.outcomes.find((o) => o.metric === name)?.value ?? r.outcomes.find((o) => o.metric === name)?.value ?? null;
const days = (v: number | null) => (v === null ? null : `${v} working day${v === 1 ? '' : 's'}`);

function sayDate(iso: string, tz: string, withTime = false): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  const date = d.toLocaleDateString('en-US', { timeZone: tz, weekday: 'long', month: 'long', day: 'numeric' });
  if (!withTime) return date;
  return `${date} at ${d.toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).replace(':00', '')}`;
}

export function createEngineTools(world: World): Record<'preview_crew_move' | 'preview_schedule_change', (p: Params) => Promise<EngineToolResult>> {
  const tz = world.timezone ?? 'America/New_York';
  const project = (id: unknown) => (typeof id === 'string' && PROJECT_ID.test(id) ? world.projects.find((p) => p.id === id) ?? null : null);

  async function previewCrewMove(params: Params): Promise<EngineToolResult> {
    const from = project(params.from_project_id);
    const to = project(params.to_project_id);
    const workers = Number(params.workers);
    if (!from || !to) return fail('UNKNOWN_PROJECT', 'from_project_id and to_project_id must be demo project IDs (P-01…P-06).');
    if (from.id === to.id) return fail('INVALID_INPUT', 'Choose two different projects.');
    if (!Number.isInteger(workers) || workers < 1 || workers > 10) return fail('INVALID_INPUT', 'workers must be a whole number from 1 to 10.');
    const inputs = crewTransferInputsFromWorld(world, { fromProjectId: from.id, toProjectId: to.id, workers });
    if (!inputs) return fail('MISSING_RECORDS', `No crew or rate on file for ${from.name} or ${to.name}.`);
    const r = previewCrewTransfer(inputs);
    const saved = metric(r, `days_saved_${to.id}`);
    const added = metric(r, `days_added_${from.id}`);
    const ramp = metric(r, `ramp_up_cost_${to.id}`);
    const moved = metric(r, `labor_cost_moved_to_${to.id}`);
    const feasible = r.paths[0].feasible;
    const summary = !feasible
      ? `Moving ${workers} worker${workers === 1 ? '' : 's'} from ${from.name} to ${to.name} is blocked: ${r.paths[0].blockers.join(' ')}`
      : saved !== null && added !== null && ramp !== null
        ? `If ${workers} worker${workers === 1 ? '' : 's'} move from ${from.name} to ${to.name}: ${to.name} finishes about ${days(saved)} sooner, ${from.name} about ${days(added)} later. It costs about ${formatUsd(ramp)} extra while they get up to speed.`
        : `The move is possible, but timing can't be estimated: ${r.missingInputs.map((m) => m.ask).join(' ')}`;
    return {
      status: feasible ? 'ok' : 'blocked',
      scenarioId: r.scenarioId,
      revision: r.baselineRevision,
      summary,
      feasible,
      blockers: r.paths[0].blockers,
      missingInputs: r.missingInputs.map((m) => m.ask),
      daysSooner: { projectId: to.id, project: to.name, workingDays: saved },
      daysLater: { projectId: from.id, project: from.name, workingDays: added },
      rampUpCostCents: ramp,
      rampUpCostUsd: ramp === null ? null : formatUsd(ramp),
      laborCostMovedCents: moved,
      laborCostMovedUsd: moved === null ? null : formatUsd(moved),
      assumptions: r.paths[0].assumptions,
      method: r.method,
      note: 'Just a preview — nobody has been moved. Based on made-up planning numbers in the demo.',
    };
  }

  async function previewSchedule(params: Params): Promise<EngineToolResult> {
    const kind = params.change;
    const p = project(params.project_id);
    const taskId = typeof params.task_id === 'string' && /^S-\d{2}$/.test(params.task_id) ? params.task_id : null;
    if (!p && !taskId) return fail('INVALID_INPUT', 'Give project_id (P-01…P-06) or task_id (S-01…).');
    const tasks = world.schedule.filter((s) => (taskId ? s.id === taskId : s.projectId === p?.id)).sort((a, b) => a.start.localeCompare(b.start));
    const orderIds = new Set(world.orders.map((o) => o.id));
    let target = tasks[0];
    let change: ScheduleChange;
    if (kind === 'wait_for_delivery') {
      target = tasks.find((t) => t.dependsOn.some((d) => orderIds.has(d))) ?? target;
      if (!target) return fail('NO_TASK', 'No scheduled task for that job.');
      change = { kind: 'wait_for_dependencies', taskId: target.id };
    } else if (kind === 'slip') {
      const n = Number(params.working_days ?? 1);
      if (!target) return fail('NO_TASK', 'No scheduled task for that job.');
      if (!Number.isInteger(n) || n === 0 || Math.abs(n) > 20) return fail('INVALID_INPUT', 'working_days must be a whole number between -20 and 20, not 0.');
      change = { kind: 'shift', taskId: target.id, workingDays: n };
    } else if (kind === 'reassign') {
      const crewId = typeof params.crew_id === 'string' && /^C-\d{2}$/.test(params.crew_id) ? params.crew_id : null;
      if (!target || !crewId) return fail('INVALID_INPUT', 'reassign needs a task and crew_id (C-01…).');
      change = { kind: 'reassign', taskId: target.id, toCrewId: crewId };
    } else {
      return fail('INVALID_INPUT', 'change must be wait_for_delivery, slip or reassign.');
    }
    const r = previewScheduleChange(scheduleInputsFromWorld(world, change));
    const name = (id: string) => world.projects.find((x) => x.id === id)?.name ?? id;
    const moves = r.moves.map((m) => ({ task: m.task, project: name(m.projectId), from: sayDate(m.fromStart, tz, true), to: sayDate(m.start, tz, true), workingDaysLater: m.slipWorkingDays, why: m.reason }));
    const milestones = r.milestones.map((m) => ({
      project: name(m.projectId), milestone: m.name, date: sayDate(m.date, tz),
      workingDaysToSpare: m.slackAfter, atRisk: m.atRisk,
      say: m.slackAfter === null ? null : m.atRisk ? `${m.name} would be ${-m.slackAfter} working day${m.slackAfter === -1 ? '' : 's'} late` : `${m.name} keeps ${days(m.slackAfter)} to spare`,
    }));
    const newConflicts = r.conflicts.filter((c) => !c.existing).map((c) => c.message);
    const feasible = r.result.paths[0].feasible;
    const lead = moves[0];
    const summary = !feasible
      ? `That doesn't work: ${[...r.result.paths[0].blockers].join(' ')}`
      : kind === 'wait_for_delivery' && r.resolved.length > 0 && lead
        ? `${lead.task} can't start as planned — ${(r.resolved[0].message.split(', but ')[1] ?? 'it waits on a delivery').replace(/\.$/, '')}. Earliest start is ${lead.to}.${milestones[0]?.say ? ` ${milestones[0].say}.` : ''}`
        : moves.length > 1
          ? `${lead?.task} moves to ${lead?.to}; ${moves.slice(1).map((m) => `${m.task} (${m.project}) follows to ${m.to}`).join('; ')}.${milestones.map((m) => (m.say ? ` ${m.say}.` : '')).join('')}`
          : `${lead?.task ?? 'The task'} moves to ${lead?.to ?? 'the same day'}; nothing else has to move.${milestones.map((m) => (m.say ? ` ${m.say}.` : '')).join('')}`;
    return {
      status: feasible ? 'ok' : 'blocked',
      scenarioId: r.result.scenarioId,
      revision: r.result.baselineRevision,
      summary,
      feasible,
      moves,
      newConflicts,
      resolvedProblems: r.resolved.map((c) => c.message),
      milestones,
      missingInputs: r.result.missingInputs.map((m) => m.ask),
      assumptions: r.result.paths[0].assumptions,
      note: 'Preview only — nothing is rescheduled.',
    };
  }

  return { preview_crew_move: previewCrewMove, preview_schedule_change: previewSchedule };
}
