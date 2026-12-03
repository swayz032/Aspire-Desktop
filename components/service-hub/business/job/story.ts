/**
 * Job profile story — what Tim tells when he opens a job (the front door to Money, Schedule and Workforce).
 *   open      the job's own photo, its name and what it's worth
 *   profile   who is on it and what comes next (the glass profile card — Glassmorphism Portfolio technique)
 *   progress  how far along it is (Radial Progress) and its milestones to the deadline (Growth Story Timeline)
 *   journal   what happened, page by page, from the job's real records (3D Journal Page Carousel); Tim turns the pages
 *   record    the record behind the bad news, lifted out of the folder (Frosted Folder)
 *   needs     the one thing that needs the owner (closing line), then the decision (the Money story's own)
 *   calm      a job with nothing that needs the owner says so
 * Every line comes from a record, the schedule, or the Money story. Pure: the same world tells the same story.
 */
import type { VisualBlock } from '@/lib/magicCanvas/composition';
import type { BusinessWorld } from '../businessWorld';
import type { WorldLike } from '@/lib/serviceLab/fromWorld';
import { jobProfileCopy as J, usd } from '../copy';
import { buildMoneyStory, type MoneyStory } from '../money/story';
import { buildScheduleStory, withScheduleLabSamples, type ScheduleStory } from '../schedule/story';

export type JobChapter = 'open' | 'profile' | 'progress' | 'journal' | 'record' | 'needs' | 'decide' | 'calm';
export type JobBeat = { id: string; chapter: JobChapter; line: string; support?: string; caveat?: string; inner?: number };
type List = Extract<VisualBlock, { primitive: 'evidence-list' }>;
type Track = Extract<VisualBlock, { primitive: 'timeline-track' }>;

export type JobProfileStory = {
  projectId: string;
  name: string;
  kind: string;
  tz: string;
  demo: boolean;
  heroAssetId: string | null;
  progress: number | null;
  card: { crew: string; worth: string; next: string; latest: string };
  milestones: Track;
  journal: List;
  folder: List | null;
  money: MoneyStory | null;
  schedule: ScheduleStory | null;
  beats: JobBeat[];
};

const short = (crew: string) => crew.split('·')[0].trim();
const ymd = (iso: string, tz: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: tz });

export function buildJobProfileStory(world0: BusinessWorld, projectId: string): JobProfileStory | null {
  const world = withScheduleLabSamples(world0 as BusinessWorld & WorldLike);
  const p = world.projects.find((x) => x.id === projectId);
  if (!p) return null;
  const tz = world.timezone;
  const clock = world.clock;
  if (!clock) return null; // fail closed: no "today" to place the job against
  const money = buildMoneyStory(world0, projectId);
  const sched = buildScheduleStory(world0, projectId);
  const crew = world.crews.find((c) => c.id === (p as { crewId?: string }).crewId) ?? null;
  const pct = typeof p.progressPercent === 'number' ? p.progressPercent : null;
  const next = p.nextMilestone ?? null;
  const due = p.nextMilestoneDate ? `${p.nextMilestoneDate}T12:00:00` : null;
  const report = world.evidence.find((e) => e.subjectId === projectId && /field_report/.test(e.type)) ?? null;

  const card = {
    crew: crew ? J.crewRow(short(crew.name), crew.headcount) : '',
    worth: money ? usd(money.contractCents) : '',
    next: next && due ? J.nextRow(next, due, tz) : '',
    latest: report ? `${report.claim.replace(/\.$/, '')}.` : '',
  };

  // Milestones: work started → today → the key day (at risk if a late order holds it) → the deadline.
  const tasks = world.schedule.filter((s) => s.projectId === projectId).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const first = tasks[0] ?? null;
  const key = sched?.problem ? tasks.find((t) => t.id === sched.problem!.taskId) ?? null : null;
  const points: Track['points'] = [];
  if (first && first.id !== key?.id) points.push({ key: 'started', date: J.monthDay(first.start, tz), iso: ymd(first.start, tz), label: J.milestones.started(first.task), sub: first.status === 'in_progress' ? J.milestoneSub.inProgress : J.milestoneSub.done, accent: false });
  if (pct !== null) points.push({ key: 'today', date: J.monthDay(clock, tz), iso: ymd(clock, tz), label: J.milestones.today(pct), sub: J.milestoneSub.today, accent: false });
  if (key) points.push({ key: 'key', date: J.monthDay(key.start, tz), iso: ymd(key.start, tz), label: J.milestones.keyDay(key.task), sub: J.milestoneSub.atRisk, accent: true });
  if (next && due) points.push({ key: 'deadline', date: J.monthDay(due, tz), iso: p.nextMilestoneDate, label: J.milestones.deadline(next), sub: J.milestoneSub.due, accent: false });
  const milestones: Track = { primitive: 'timeline-track', points };

  // The journal: the job's real records, oldest first; the supplier's bad news is the page Tim stops on.
  const order = world.orders.find((o) => o.projectId === projectId && o.status === 'delayed') ?? null;
  const supplierUpdate = order ? world.evidence.find((e) => e.subjectId === order.id) ?? null : null;
  const items: List['items'] = [];
  if (first && first.status === 'in_progress') items.push({ key: `t-${first.id}`, tag: J.pageTag.started, title: J.pages.started(first.task, first.start, tz), highlighted: false });
  if (report) items.push({ key: report.id, tag: J.pageTag.report, title: J.pages.report(report.claim), highlighted: false });
  if (order && supplierUpdate && order.plannedDelivery) {
    items.push({ key: supplierUpdate.id, tag: J.pageTag.supplier, title: J.pages.supplier(J.monthDay(order.plannedDelivery, tz), J.monthDay(order.reportedDelivery, tz)), highlighted: true });
  }
  const journal: List = { primitive: 'evidence-list', items };

  // The folder: the supplier's update and the two quotes it led to (records only, as they were written).
  const quotes = world.quotes.filter((q) => q.projectId === projectId);
  const supplierName = (id: string) => world.suppliers.find((s) => s.id === id)?.name ?? id;
  const folder: List | null = supplierUpdate && order?.plannedDelivery ? {
    primitive: 'evidence-list',
    items: [
      { key: supplierUpdate.id, tag: J.pageTag.supplier, title: J.pages.supplier(J.monthDay(order.plannedDelivery, tz), J.monthDay(order.reportedDelivery, tz)), detail: J.recordSent(supplierUpdate.asOf, tz), highlighted: true },
      ...quotes.map((q) => {
        const ev = world.evidence.find((e) => e.subjectId === q.id);
        return { key: q.id, tag: J.pageTag.quote, title: J.pages.quote(supplierName(q.supplierId), ev?.claim ?? q.availability), highlighted: false };
      }),
    ],
  } : null;

  const beats: JobBeat[] = [];
  const kind = p.type ?? 'job';
  if (money) beats.push({ id: 'open', chapter: 'open', line: J.openLine(p.name, kind, money.contractCents), support: pct !== null ? J.openSupport(pct) : undefined });
  if (crew && next && due) beats.push({ id: 'profile', chapter: 'profile', line: J.profileLine(short(crew.name), crew.headcount, next, due, tz) });
  if (pct !== null && next) beats.push({ id: 'progress', chapter: 'progress', line: J.progressLine(pct, next) });
  items.forEach((it, k) => beats.push({ id: `journal:${k}`, chapter: 'journal', line: it.title, inner: k }));
  if (folder && supplierUpdate && order?.plannedDelivery) beats.push({ id: 'record', chapter: 'record', line: J.recordSay, support: J.recordLine(supplierUpdate.asOf, tz, J.monthDay(order.plannedDelivery, tz), J.monthDay(order.reportedDelivery, tz)) });
  const decide = money?.beats.find((b) => b.chapter === 'decide') ?? null;
  if (decide && order) {
    beats.push({ id: 'needs', chapter: 'needs', line: J.needsLine, support: J.needsSupport(order.material) });
    beats.push({ id: 'decide', chapter: 'decide', line: decide.line, support: decide.support, caveat: decide.caveat });
  } else {
    beats.push({ id: 'calm', chapter: 'calm', line: J.calmLine });
  }
  return { projectId, name: p.name, kind, tz, demo: true, heroAssetId: p.heroAssetId ?? null, progress: pct, card, milestones, journal, folder, money, schedule: sched, beats };
}
