/**
 * My Schedule and My Workforce — the other two Portal One perspectives (Magic Canvas V1.1).
 * The SAME project IDs recompose: schedule as dated tracks with today, dependencies and risk;
 * workforce as crew assignments to jobs (assignments only — no live location). Selecting a row
 * returns to the job in focus. Rows enter with a short stagger; reduced motion shows them at once.
 */
import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { projectStatus, type BusinessProject, type BusinessWorld } from './businessWorld';
import { CREW } from './copy';

const EASE = [0.23, 1, 0.32, 1] as const;
const DAY = 86_400_000;
const dayStart = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const shortDay = (iso: string, tz: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso)
  .toLocaleDateString('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' });

type LensProps = {
  world: BusinessWorld;
  projects: BusinessProject[];
  photos: Record<string, string>;
  onOpen: (projectId: string) => void;
};

function useRowMotion() {
  const reduce = useReducedMotion() ?? false;
  return (i: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 10 },
    animate: { opacity: 1, y: 0 },
    transition: reduce ? { duration: 0.12 } : { duration: 0.36, delay: 0.08 + i * 0.045, ease: EASE },
  });
}


type DayEvent =
  | { kind: 'shift'; id: string; project: BusinessProject; task: string; status: string; crew: string | null; reason: string | null; at: number }
  | { kind: 'delivery'; id: string; project: BusinessProject; material: string; at: number }
  | { kind: 'milestone'; id: string; project: BusinessProject; name: string; at: number };

const SHIFT_WORDS: Record<string, string> = { in_progress: 'Underway', scheduled: 'Scheduled', at_risk: 'At risk', needs_assignment: 'No crew assigned' };
const plainMaterial = (m: string) => {
  const core = m.replace(/^specified\s+/i, '').replace(/\s+package$/i, '');
  return core.charAt(0).toUpperCase() + core.slice(1);
};

/** Every shift, delivery and milestone, each pinned to exactly one day. */
function scheduleEvents(world: BusinessWorld, projects: BusinessProject[]): DayEvent[] {
  const events: DayEvent[] = [];
  for (const p of projects) {
    const shifts = world.schedule.filter((s) => s.projectId === p.id);
    for (const s of shifts) {
      const crew = world.crews.find((c) => c.id === s.crewId);
      const late = world.orders.find((o) => s.dependsOn.includes(o.id) && o.status === 'delayed');
      events.push({
        kind: 'shift', id: s.id, project: p, task: s.task, status: s.status, at: Date.parse(s.start),
        crew: crew ? crew.name.split('·')[0].trim() : null,
        reason: late ? `Materials now arrive ${new Date(late.reportedDelivery).toLocaleDateString('en-US', { timeZone: world.timezone, weekday: 'short' })}` : null,
      });
    }
    for (const o of world.orders.filter((x) => x.projectId === p.id && x.status === 'delayed')) {
      events.push({ kind: 'delivery', id: o.id, project: p, material: plainMaterial(o.material), at: Date.parse(o.reportedDelivery) });
    }
    const ms = Date.parse(`${p.nextMilestoneDate}T12:00:00`);
    const sameDayShift = shifts.some((s) => dayStart(Date.parse(s.start)) === dayStart(ms));
    if (!sameDayShift && p.lifecycle !== 'completed') events.push({ kind: 'milestone', id: `${p.id}-ms`, project: p, name: p.nextMilestone, at: ms });
  }
  return events.sort((x, y) => x.at - y.at);
}

function EventCard({ e, tz, showDate, onOpen }: { e: DayEvent; tz: string; showDate: boolean; onOpen: (id: string) => void }) {
  const date = showDate ? <span className="mcw-date">{shortDay(new Date(e.at).toISOString(), tz)}</span> : null;
  if (e.kind === 'shift') {
    return (
      <button type="button" className="mcw-card" data-kind="shift" data-status={e.status} data-morph-id={e.project.id} onClick={() => onOpen(e.project.id)}
        aria-label={`${e.project.name}: ${e.task}, ${SHIFT_WORDS[e.status] ?? e.status}${e.crew ? `, ${e.crew}` : ''}${e.reason ? `. ${e.reason}` : ''}`}>
        {date}
        <span className="mcw-job">{e.project.name}</span>
        <span className="mcw-task">{e.task}</span>
        <span className="mcw-meta"><i aria-hidden="true" />{SHIFT_WORDS[e.status] ?? e.status}{e.crew ? ` · ${e.crew}` : ''}</span>
        {e.reason && <span className="mcw-reason">{e.reason}</span>}
      </button>
    );
  }
  if (e.kind === 'delivery') {
    return (
      <button type="button" className="mcw-card" data-kind="delivery" onClick={() => onOpen(e.project.id)}
        aria-label={`${e.project.name}: ${e.material} delivery`}>
        {date}
        <span className="mcw-job">{e.project.name}</span>
        <span className="mcw-task"><i className="mcw-dot" aria-hidden="true" />{e.material} delivery</span>
      </button>
    );
  }
  return (
    <button type="button" className="mcw-card" data-kind="milestone" onClick={() => onOpen(e.project.id)}
      aria-label={`${e.project.name}: milestone, ${e.name}`}>
      {date}
      <span className="mcw-job">{e.project.name}</span>
      <span className="mcw-task"><i className="mcw-diamond" aria-hidden="true" />{e.name}</span>
    </button>
  );
}

export function ScheduleLens({ world, projects, onOpen }: LensProps) {
  const row = useRowMotion();
  const tz = world.timezone;
  const today = dayStart(Date.parse(world.asOf));
  const DAYS = 7;
  const end = today + DAYS * DAY;
  const events = scheduleEvents(world, projects);
  const later = events.filter((e) => dayStart(e.at) >= end);
  const shiftCount = events.filter((e) => e.kind === 'shift' && e.at < end).length;
  const columns = Array.from({ length: DAYS }, (_, i) => {
    const t = today + i * DAY;
    const d = new Date(t);
    return {
      t,
      weekday: i === 0 ? 'Today' : d.toLocaleDateString('en-US', { timeZone: tz, weekday: 'short' }),
      date: d.toLocaleDateString('en-US', { timeZone: tz, weekday: i === 0 ? 'short' : undefined, month: 'short', day: 'numeric' }),
      weekend: d.getDay() === 0 || d.getDay() === 6,
      items: events.filter((e) => dayStart(e.at) === t),
    };
  });

  return (
    <section className="mcl mcl-schedule" aria-label="My Schedule">
      <motion.header className="mcl-head" {...row(0)}>
        <h3>Schedule</h3>
        <p><b>{projects.length} jobs · {shiftCount} crew {shiftCount === 1 ? 'shift' : 'shifts'} this week</b> · {shortDay(new Date(today).toISOString(), tz)} – {shortDay(new Date(end - DAY).toISOString(), tz)}</p>
      </motion.header>
      <div className="mcw-board">
        {columns.map((c, i) => (
          <motion.div key={c.t} className="mcw-col" data-today={i === 0} data-weekend={c.weekend} role="group" aria-label={`${c.weekday} ${c.date}`} {...row(i + 1)}>
            <div className="mcw-head"><span>{c.weekday}</span><b>{c.date}</b></div>
            <div className="mcw-items">
              {c.items.length ? c.items.map((e) => <EventCard key={e.id} e={e} tz={tz} showDate={false} onOpen={onOpen} />)
                : <span className="mcw-none">{c.weekend ? 'Weekend' : 'Nothing scheduled'}</span>}
            </div>
          </motion.div>
        ))}
        <motion.div className="mcw-col mcw-later" role="group" aria-label="Later" {...row(DAYS + 1)}>
          <div className="mcw-head"><span>Later</span><b>After {shortDay(new Date(end - DAY).toISOString(), tz).replace(/^\w+, /, '')}</b></div>
          <div className="mcw-items">
            {later.length ? later.map((e) => <EventCard key={e.id} e={e} tz={tz} showDate onOpen={onOpen} />) : <span className="mcw-none">Nothing yet</span>}
          </div>
        </motion.div>
      </div>
      <motion.p className="mcl-legend" {...row(DAYS + 2)}>
        <span><i className="mcl-k-underway" />Underway</span>
        <span><i className="mcl-k-sched" />Scheduled</span>
        <span><i className="mcl-k-risk" />At risk</span>
        <span><i className="mcl-k-needs" />No crew assigned</span>
        <span><i className="mcl-k-mark" />Delivery</span>
        <span><i className="mcl-k-ms" />Milestone</span>
      </motion.p>
    </section>
  );
}

export function WorkforceLens({ world, projects, photos, onOpen }: LensProps) {
  const row = useRowMotion();
  const tz = world.timezone;
  const total = world.crews.reduce((n, c) => n + c.headcount, 0);
  const unstaffed = projects.filter((p) => !world.schedule.some((s) => s.projectId === p.id && s.crewId) && p.lifecycle !== 'completed');
  return (
    <section className="mcl mcl-workforce" aria-label="My Workforce">
      <motion.header className="mcl-head" {...row(0)}>
        <h3>Workforce</h3>
        <p>{CREW.lensSubtitle(total, world.crews.length)}</p>
      </motion.header>
      <div className="mcl-crews">
        {world.crews.map((crew, i) => {
          const shifts = world.schedule.filter((s) => s.crewId === crew.id).sort((a, b) => a.start.localeCompare(b.start));
          const job = projects.find((p) => shifts.some((s) => s.projectId === p.id));
          const next = shifts.find((s) => Date.parse(s.end) >= Date.parse(world.asOf)) ?? shifts[0];
          const status = job ? projectStatus(job) : null;
          return (
            <motion.button key={crew.id} type="button" className="mcl-crew" onClick={() => job && onOpen(job.id)} disabled={!job} {...row(i + 1)}>
              <span className="mcl-crew-top">
                <span className="mcl-crew-name">{crew.name.split('·')[0].trim()}<small>{crew.name.split('·')[1]?.trim()}</small></span>
                <span className="mcl-people" aria-label={`${crew.headcount} ${crew.headcount === 1 ? 'person' : 'people'}`}>
                  {Array.from({ length: crew.headcount }, (_, k) => <i key={k} aria-hidden="true" />)}
                  <b>{crew.headcount}</b>
                </span>
              </span>
              {job && status ? (
                <span className="mcl-job" data-morph-id={job.id}>
                  <span className="mcl-thumb">{photos[job.heroAssetId] ? <img src={photos[job.heroAssetId]} alt="" /> : null}</span>
                  <span className="mcl-job-body">
                    <span className="mcl-job-name">{job.name}</span>
                    <span className="mcl-job-status"><i data-tone={status.tone} aria-hidden="true" />{status.label}</span>
                  </span>
                </span>
              ) : <span className="mcl-free">No job assigned</span>}
              {next && <span className="mcl-next"><span>Next shift</span>{next.task} · {shortDay(next.start, tz)}</span>}
            </motion.button>
          );
        })}
        {unstaffed.map((p, i) => (
          <motion.button key={p.id} type="button" className="mcl-crew mcl-needs" onClick={() => onOpen(p.id)} {...row(world.crews.length + i + 1)}>
            <span className="mcl-crew-top"><span className="mcl-crew-name">No crew assigned<small>{p.name}</small></span></span>
            <span className="mcl-job" data-morph-id={p.id}>
              <span className="mcl-thumb">{photos[p.heroAssetId] ? <img src={photos[p.heroAssetId]} alt="" /> : null}</span>
              <span className="mcl-job-body"><span className="mcl-job-name">{p.currentTask}</span><span className="mcl-job-status">Starts {shortDay(p.nextMilestoneDate, tz)}</span></span>
            </span>
          </motion.button>
        ))}
      </div>
    </section>
  );
}
