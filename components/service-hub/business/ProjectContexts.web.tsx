/**
 * Project contexts — what the floating remote's Overview / Crew / Schedule / Materials / Money / Files
 * show inside the focused project (Magic Canvas V1.1, MANUAL_PROJECT_EXPERIENCE). Each is a calm,
 * plain-language panel built ONLY from read-model records; absent data is an explicit empty state,
 * never an invented record. Money is integer cents formatted at the edge; estimates are labelled.
 */
import React from 'react';
import type { BusinessProject, BusinessWorld } from './businessWorld';
import type { Insight } from './projectInsight';
import { ShinyButton } from '@/components/ui/ShinyButton.web';
import { compareSupplierOptions } from './supplierOptions';
import {
  crewTransferInputsFromWorld, evaluateBudget, previewCrewTransfer, previewScheduleChange, scheduleInputsFromWorld,
  type ScenarioResult, type ScheduleChange, type SchedulePreview,
} from '@/lib/serviceLab';

export type ProjectContext = 'overview' | 'crew' | 'schedule' | 'materials' | 'money' | 'files';
export const PROJECT_CONTEXTS: { value: ProjectContext; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'crew', label: 'Crew' },
  { value: 'schedule', label: 'Schedule' },
  { value: 'materials', label: 'Materials' },
  { value: 'money', label: 'Money' },
  { value: 'files', label: 'Files' },
];

const usd = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const day = (iso: string, tz: string) => {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' });
};
const crewShort = (name: string) => name.split('·')[0].trim();
const STATUS_WORDS: Record<string, { label: string; tone: string }> = {
  in_progress: { label: 'In progress', tone: 'good' },
  scheduled: { label: 'Scheduled', tone: 'neutral' },
  at_risk: { label: 'At risk', tone: 'risk' },
  needs_assignment: { label: 'No crew yet', tone: 'watch' },
  delayed: { label: 'Delayed', tone: 'risk' },
  delivered: { label: 'Delivered', tone: 'good' },
  assigned: { label: 'Assigned', tone: 'good' },
  reserved: { label: 'Reserved', tone: 'neutral' },
};
const Chip = ({ status }: { status: string }) => {
  const s = STATUS_WORDS[status] ?? { label: status.replace(/_/g, ' '), tone: 'neutral' };
  return <span className="mpc-chip" data-tone={s.tone}>{s.label}</span>;
};
const Empty = ({ children }: { children: React.ReactNode }) => <p className="mpc-empty">{children}</p>;

type PanelProps = { project: BusinessProject; world: BusinessWorld };

function OverviewPanel({ project, insight, tz }: { project: BusinessProject; insight: Insight; tz: string }) {
  return (
    <>
      <p className="mpf-insight" data-tone={insight.tone}><i aria-hidden="true" />{insight.text}</p>
      <dl className="mpf-facts">
        <dt>Now</dt><dd>{project.currentTask}</dd>
        <dt>Next</dt><dd>{project.nextMilestone} · {day(project.nextMilestoneDate, tz)}</dd>
      </dl>
    </>
  );
}

function CrewPanel({ project, world }: PanelProps) {
  const tz = world.timezone;
  const crewId = world.schedule.find((s) => s.projectId === project.id && s.crewId)?.crewId ?? null;
  const crew = world.crews.find((c) => c.id === crewId);
  const shifts = world.schedule.filter((s) => s.projectId === project.id);
  const gear = world.equipment.filter((e) => e.projectId === project.id);
  if (!crew) {
    const open = shifts.find((s) => s.status === 'needs_assignment');
    return (
      <>
        <h3 className="mpc-h">No crew assigned yet</h3>
        {open ? <p className="mpc-p">{open.task} on {day(open.start, tz)} has no crew assigned.</p> : <Empty>No shifts scheduled for this job.</Empty>}
      </>
    );
  }
  return (
    <>
      <h3 className="mpc-h">{crewShort(crew.name)} <span>{crew.headcount} people · {crew.skills.join(', ')}</span></h3>
      <ul className="mpc-rows">
        {shifts.map((s) => (
          <li key={s.id}><span className="mpc-when">{day(s.start, tz)}</span><span className="mpc-what">{s.task}</span><Chip status={s.status} /></li>
        ))}
      </ul>
      {gear.length > 0 && (
        <>
          <p className="mpc-k">Equipment</p>
          <ul className="mpc-rows">
            {gear.map((e) => <li key={e.id}><span className="mpc-what">{e.name}</span><Chip status={e.state} /></li>)}
          </ul>
        </>
      )}
      <CrewWhatIf project={project} world={world} />
      <p className="mpc-note">Crew assignments only — no live location tracking.</p>
    </>
  );
}

const days = (v: number | null) => (v === null ? '—' : `${v} working day${v === 1 ? '' : 's'}`);
const metric = (r: ScenarioResult, name: string) => r.outcomes.find((o) => o.metric === name)?.value ?? null;

/**
 * Read-only workforce what-if (Service Lab engine): borrowing 1–2 workers from another qualified crew.
 * Shows both jobs' tradeoffs; nothing is rescheduled. Hidden when planning estimates are unavailable.
 */
function CrewWhatIf({ project, world }: PanelProps) {
  if (!world.workforcePlanning || project.lifecycle !== 'active') return null;
  const crewOf = (projectId: string) => world.crews.find((c) => c.id === world.schedule.find((s) => s.projectId === projectId && s.crewId)?.crewId);
  const results = world.projects
    .filter((p) => p.id !== project.id && p.lifecycle === 'active')
    .flatMap((src) => [1, 2].map((workers) => {
      const inputs = crewTransferInputsFromWorld(world, { fromProjectId: src.id, toProjectId: project.id, workers });
      return inputs ? { src, workers, r: previewCrewTransfer(inputs) } : null;
    }))
    .filter((x): x is NonNullable<typeof x> => x !== null);
  if (results.length === 0) return null;
  const feasible = results.filter((x) => x.r.paths[0].feasible);
  const unqualified = [...new Set(results
    .filter((x) => x.r.paths[0].blockers.some((b) => /not qualified/.test(b)))
    .map((x) => crewShort(crewOf(x.src.id)?.name ?? x.src.name)))];
  return (
    <div className="mpc-scenario">
      <p className="mpc-k">What if you borrow workers? · preview</p>
      {feasible.length === 0 && <p className="mpc-p">No other active crew lists the skills this job needs.</p>}
      {feasible.map(({ src, workers, r }) => (
        <p key={`${src.id}-${workers}`} className="mpc-p">
          <b>{workers} from {src.name}</b>: here about {days(metric(r, `days_saved_${project.id}`))} sooner · {src.name} about {days(metric(r, `days_added_${src.id}`))} later · ramp-up {usd(metric(r, `ramp_up_cost_${project.id}`) ?? 0)}
        </p>
      ))}
      {unqualified.length > 0 && <p className="mpc-note">{unqualified.join(' and ')} {unqualified.length === 1 ? 'is not' : 'are not'} qualified for this work.</p>}
      <p className="mpc-note">Preview only — nothing is rescheduled. Based on planning estimates: work left, and an 85% pace for borrowed workers while they learn the site.</p>
    </div>
  );
}

function SchedulePanel({ project, world }: PanelProps) {
  const tz = world.timezone;
  const shifts = world.schedule.filter((s) => s.projectId === project.id).sort((a, b) => a.start.localeCompare(b.start));
  if (shifts.length === 0) return <Empty>Nothing scheduled for this job yet.</Empty>;
  return (
    <>
      <ol className="mpc-timeline">
        {shifts.map((s) => {
          const waits = world.orders.filter((o) => s.dependsOn.includes(o.id) && o.status === 'delayed');
          return (
            <li key={s.id} data-tone={STATUS_WORDS[s.status]?.tone ?? 'neutral'}>
              <span className="mpc-when">{day(s.start, tz)}</span>
              <span className="mpc-what">{s.task}</span>
              <Chip status={s.status} />
              {waits.map((o) => <span key={o.id} className="mpc-dep">Waits on {o.material.replace(/^specified\s+/i, '').replace(/\s+package$/i, '')}, now {day(o.reportedDelivery, tz)}</span>)}
            </li>
          );
        })}
      </ol>
      <p className="mpc-note">Next milestone: {project.nextMilestone} · {day(project.nextMilestoneDate, tz)}</p>
      <ScheduleWhatIf project={project} world={world} />
    </>
  );
}

const spare = (n: number | null) => (n === null ? '' : n > 0 ? `${n} working day${n === 1 ? '' : 's'} to spare` : n === 0 ? 'no days to spare' : `${-n} working day${n === -1 ? '' : 's'} late`);

/**
 * Read-only schedule what-if (Service Lab engine, MC-46): what can't start as planned, and what a
 * one-day slip would push — across connected work and crews, on the working calendar. Nothing moves.
 */
function ScheduleWhatIf({ project, world }: PanelProps) {
  const plan = world.workforcePlanning;
  const tasks = world.schedule.filter((s) => s.projectId === project.id).sort((a, b) => a.start.localeCompare(b.start));
  if (!plan || tasks.length === 0) return null;
  const tz = world.timezone;
  const run = (change: ScheduleChange) => previewScheduleChange(scheduleInputsFromWorld(world, change));
  const nameOf = (projectId: string) => world.projects.find((p) => p.id === projectId)?.name ?? projectId;
  const milestone = (p: SchedulePreview) => p.milestones.filter((m) => m.projectId === project.id).map((m) => (
    <p key={m.projectId} className="mpc-p">{m.name} ({day(m.date, tz)}): {m.atRisk ? <b>{spare(m.slackAfter)}</b> : spare(m.slackAfter)}</p>
  ));
  const knockOn = (p: SchedulePreview, skip: string) => [
    ...p.moves.filter((m) => m.taskId !== skip).map((m) => (
      <p key={m.taskId} className="mpc-p">Then {m.task.toLowerCase()} ({nameOf(m.projectId)}) moves to <b>{day(m.start, tz)}</b></p>
    )),
    ...p.conflicts.filter((c) => !c.existing).map((c) => <p key={`${c.kind}-${c.taskIds.join()}`} className="mpc-p">{c.message}</p>),
  ];
  const stuck = tasks.map((t) => ({ t, p: run({ kind: 'wait_for_dependencies', taskId: t.id }) }))
    .filter(({ p }) => p.moves.length > 0 && p.resolved.some((c) => c.kind === 'starts_before_dependency'));
  const first = tasks[0];
  const slip = stuck.length === 0 ? run({ kind: 'shift', taskId: first.id, workingDays: 1 }) : null;
  const slipKnockOn = slip ? knockOn(slip, first.id) : [];
  return (
    <div className="mpc-scenario">
      {stuck.map(({ t, p }) => (
        <React.Fragment key={t.id}>
          <p className="mpc-k">Can't start as planned · preview</p>
          <p className="mpc-p">{p.resolved.find((c) => c.kind === 'starts_before_dependency')?.message}</p>
          <p className="mpc-p">Earliest it can start: <b>{day(p.moves[0].start, tz)}</b></p>
          {knockOn(p, t.id)}
          {milestone(p)}
        </React.Fragment>
      ))}
      {slip && (
        <>
          <p className="mpc-k">If {first.task.toLowerCase()} slips a working day · preview</p>
          {slipKnockOn.length > 0 ? slipKnockOn : <p className="mpc-p">Nothing else has to move.</p>}
          {milestone(slip)}
        </>
      )}
      <p className="mpc-note">Preview only — nothing is rescheduled. Uses your {plan.workingDays.length > 0 ? `${plan.workingDays[0]}–${plan.workingDays[plan.workingDays.length - 1]}` : 'working'} week{plan.holidays && plan.holidays.length > 0 ? '' : '; no holidays on file'}. Only work already on the schedule is checked.</p>
    </div>
  );
}

function MaterialsPanel({ project, world, onCompareSuppliers }: PanelProps & { onCompareSuppliers?: (projectId: string) => void }) {
  const tz = world.timezone;
  const orders = world.orders.filter((o) => o.projectId === project.id);
  const quotes = world.quotes.filter((q) => q.projectId === project.id);
  if (orders.length === 0 && quotes.length === 0) return <Empty>No material orders on file for this job.</Empty>;
  return (
    <>
      {orders.map((o) => (
        <div key={o.id} className="mpc-order">
          <div className="mpc-row-top"><span className="mpc-what">{o.material}</span><Chip status={o.status} /></div>
          <p className="mpc-p">{o.reportedDelivery !== o.plannedDelivery
            ? <>Planned {day(o.plannedDelivery, tz)} → now <b>{day(o.reportedDelivery, tz)}</b></>
            : <>Arrives {day(o.reportedDelivery, tz)}</>}</p>
        </div>
      ))}
      {quotes.length > 0 && (
        <>
          <p className="mpc-k">Alternatives found (unconfirmed)</p>
          <ul className="mpc-quotes">
            {quotes.map((q) => (
              <li key={q.id}>
                <span className="mpc-what">{q.supplierName}</span>
                <span className="mpc-num">{usd(q.priceCents)}</span>
                <span className="mpc-when">Could arrive {day(q.estimatedDelivery, tz)}</span>
              </li>
            ))}
          </ul>
          <p className="mpc-note">Stock, spec and price still need confirming. Nothing has been ordered.</p>
        </>
      )}
      {onCompareSuppliers && compareSupplierOptions(world, project.id) && (
        <div className="mpc-cta">
          <ShinyButton size="sm" sweep={false} label="Compare suppliers on the map" onClick={() => onCompareSuppliers(project.id)} />
        </div>
      )}
    </>
  );
}

function MoneyPanel({ project, world }: PanelProps) {
  const b = world.budgets.find((x) => x.projectId === project.id);
  if (!b) return <Empty>No budget on file for this job.</Empty>;
  // Recomputed by the Service Lab engine from the budget's components — never read from a stored total.
  const v = evaluateBudget(b);
  if (v.eacCents === null || v.projectedProfitCents === null) {
    return <Empty>This job's budget is missing {v.missingInputs.map((m) => m.field).join(', ')} — no forecast shown.</Empty>;
  }
  const margin = v.marginBasisPoints === null ? null : (v.marginBasisPoints / 100).toFixed(1);
  const headroom = v.floorHeadroomCents;
  const floor = v.floorCents;
  const c = compareSupplierOptions(world, project.id);
  const keep = c?.options.find((o) => o.kind === 'current') ?? null;
  const best = c?.options.find((o) => o.id === c.bestId && o.kind === 'alternative') ?? null;
  const d = world.delayScenario.projectId === project.id ? world.delayScenario : null;
  const vsFloor = (profit: number) => (floor === null ? '' : profit - floor >= 0 ? ` — ${usd(profit - floor)} above your floor` : ` — ${usd(floor - profit)} below your floor`);
  return (
    <>
      <dl className="mpc-money">
        <dt>Contract</dt><dd>{usd(b.contractCents)}</dd>
        <dt>Cost forecast</dt><dd>{usd(v.eacCents)}</dd>
        <dt>Projected profit</dt><dd className="mpc-strong">{usd(v.projectedProfitCents)} {margin !== null && <small>{margin}%</small>}</dd>
        {floor !== null && headroom !== null && (
          <><dt>Profit floor</dt><dd>{usd(floor)} <small data-tone={headroom >= 0 ? 'good' : 'risk'}>{headroom >= 0 ? `${usd(headroom)} above` : `${usd(-headroom)} below`}</small></dd></>
        )}
      </dl>
      {c && keep && d && (
        <div className="mpc-scenario">
          <p className="mpc-k">If the delay stands</p>
          <p className="mpc-p">{d.affectedWorkers} people idle {d.affectedHoursPerWorker} hrs: <b>−{usd(keep.idleCostCents)}</b> → profit {usd(keep.profitCents)}{vsFloor(keep.profitCents)}</p>
          {best && (
            <>
              <p className="mpc-k">If you switch supplier</p>
              <p className="mpc-p">+{usd(best.priceDeltaCents)} for {best.supplierName} → profit {usd(best.profitCents)}, about {usd(best.profitCents - keep.profitCents)} better</p>
            </>
          )}
          <p className="mpc-note">Estimate. Holds only if the order can be cancelled free and the alternative is in stock and to spec.</p>
        </div>
      )}
      <p className="mpc-note">Direct project cost; excludes company overhead and tax.</p>
    </>
  );
}

const EVIDENCE_LABEL: Record<string, string> = {
  fixture_field_report: 'Field report',
  fixture_supplier_update: 'Supplier update',
  fixture_quote: 'Quote',
};

function FilesPanel({ project, world }: PanelProps) {
  const tz = world.timezone;
  const related = new Set([project.id, ...world.orders.filter((o) => o.projectId === project.id).map((o) => o.id),
    ...world.quotes.filter((q) => q.projectId === project.id).map((q) => q.id)]);
  const items = world.evidence.filter((e) => related.has(e.subjectId));
  return (
    <>
      {items.length > 0 ? (
        <ul className="mpc-files">
          {items.map((e) => (
            <li key={e.id}>
              <span className="mpc-file-icon" aria-hidden="true" />
              <span className="mpc-file-body"><span className="mpc-what">{EVIDENCE_LABEL[e.type] ?? 'Record'}</span><span className="mpc-p">{e.claim}</span></span>
              <span className="mpc-when">{day(e.asOf, tz)}</span>
            </li>
          ))}
        </ul>
      ) : <Empty>No records for this job yet.</Empty>}
      <p className="mpc-note">No contracts, permits or site photos uploaded for this job yet.</p>
    </>
  );
}

export function ContextPanel({ context, project, world, insight, onCompareSuppliers }: { context: ProjectContext; project: BusinessProject; world: BusinessWorld; insight: Insight; onCompareSuppliers?: (projectId: string) => void }) {
  switch (context) {
    case 'crew': return <CrewPanel project={project} world={world} />;
    case 'schedule': return <SchedulePanel project={project} world={world} />;
    case 'materials': return <MaterialsPanel project={project} world={world} onCompareSuppliers={onCompareSuppliers} />;
    case 'money': return <MoneyPanel project={project} world={world} />;
    case 'files': return <FilesPanel project={project} world={world} />;
    default: return <OverviewPanel project={project} insight={insight} tz={world.timezone} />;
  }
}
