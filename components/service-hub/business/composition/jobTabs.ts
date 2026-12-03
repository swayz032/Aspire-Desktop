/**
 * Job tabs as full-stage views (founder, 2026-12-01: "only project overview should have image, the other tabs should
 * only be about that tab — no clutter, Framer/Apple/Tesla"). Overview keeps the photo; Crew / Schedule / Materials /
 * Money / Files each become one composed view on the whole stage, rendered by the SAME Scene Composer and passed
 * through the SAME quality gate as Tim's scenes (spec: manual and guided use one premium stage).
 *
 * A tab can have more than one view only when there is a real alternative to look at (Money: today's plan / if you
 * wait / if you switch; Crew: who's on it / if you borrow workers; Materials: orders / wait or switch). Every view is
 * built from records only, and every word comes from `../copy` (the voice rules live there). Pure.
 */
import { crewTransferInputsFromWorld, evaluateBudget, previewCrewTransfer } from '@/lib/serviceLab';
import { gatePlan, type CandidatePlan, type CompositionPlan, type GateResult } from '@/lib/magicCanvas/composition';
import type { BusinessWorld } from '../businessWorld';
import type { ProjectContext } from '../ProjectContexts.web';
import { financeScene, type FinanceStep } from '../financeScene';
import { compareSupplierOptions } from '../supplierOptions';
import {
  crewCopy, crewShort, dayTag, filesCopy, joinAnd, materialsCopy, missingBudget, moneyCopy, overviewCopy,
  plainSupplier, scheduleCopy, wrapHeadline, ymdIn,
} from '../copy';
import { composeScene, delayCost, knownIdsOf, worldNow, type ComposeContext } from './director';

export type JobTab = Exclude<ProjectContext, 'overview'>;
export type TabView = { id: string; label: string; plan: CompositionPlan };

export const TAB_LABEL: Record<JobTab, string> = { crew: 'Crew', schedule: 'Schedule', materials: 'Materials', money: 'Money', files: 'Files' };
const MONEY_VIEW: Record<FinanceStep, string> = { baseline: "Today's plan", delay: 'If you wait', switch: 'If you switch' };

function gated(world: BusinessWorld, c: CandidatePlan, ctx: ComposeContext): CompositionPlan | null {
  const g = gatePlan(c, { knownIds: knownIdsOf(world), ...ctx });
  return g.ok ? g.plan : null;
}
const ok = (g: GateResult) => (g.ok ? g.plan : null);
const isDemo = (world: BusinessWorld) => (world as { mode?: string }).mode !== 'production';

/** A tab with nothing to draw: one whole sentence says so (plus one line of what matters next, if anything). */
function emptyPlan(world: BusinessWorld, projectId: string, tab: JobTab, sentence: string, ctx: ComposeContext, context?: string): CompositionPlan {
  const p = world.projects.find((x) => x.id === projectId);
  const intent = tab === 'money' ? 'cost_composition' : tab === 'schedule' ? 'time_dependency' : tab === 'crew' ? 'crew_roster' : 'evidence';
  const plan = gated(world, {
    intent, subjectId: projectId, subjectName: p?.name ?? projectId, scene: TAB_LABEL[tab], provenance: 'On file',
    demo: isDemo(world), eyebrow: TAB_LABEL[tab], headline: wrapHeadline(sentence), heroes: [],
    ...(context ? { context: { text: context } } : {}),
    visuals: [{ primitive: 'number-table', caption: '', rows: [] }], motion: 'none', refs: [],
  }, ctx);
  if (!plan) throw new Error(`empty ${tab} view failed the gate`);
  return plan;
}

function moneyViews(world: BusinessWorld, projectId: string, ctx: ComposeContext): TabView[] {
  const steps = financeScene(world, projectId, 'baseline')?.availableSteps ?? [];
  const views = steps.flatMap((step) => {
    const plan = ok(composeScene(world, { intent: 'cost_composition', projectId, scenario: step }, ctx));
    return plan ? [{ id: step, label: MONEY_VIEW[step], plan }] : [];
  });
  if (views.length > 0) return views;
  const budget = world.budgets.find((b) => b.projectId === projectId);
  if (!budget) return [{ id: 'none', label: TAB_LABEL.money, plan: emptyPlan(world, projectId, 'money', moneyCopy.noBudget, ctx) }];
  const asks = evaluateBudget(budget).missingInputs.map((m) => m.ask);
  return [{ id: 'none', label: TAB_LABEL.money, plan: emptyPlan(world, projectId, 'money', moneyCopy.incomplete, ctx, missingBudget(asks)) }];
}

function scheduleViews(world: BusinessWorld, projectId: string, ctx: ComposeContext): TabView[] {
  const plan = ok(composeScene(world, { intent: 'time_dependency', projectId }, ctx));
  if (plan) {
    // Founder: only Overview carries the job photo.
    const visual = plan.visual.primitive === 'timeline-track' ? { ...plan.visual, photoAssetId: undefined } : plan.visual;
    return [{ id: 'plan', label: TAB_LABEL.schedule, plan: { ...plan, visual } }];
  }
  const done = world.projects.find((p) => p.id === projectId)?.lifecycle === 'completed';
  const hasWork = world.schedule.some((s) => s.projectId === projectId);
  const p = world.projects.find((x) => x.id === projectId);
  return [{ id: 'none', label: TAB_LABEL.schedule, plan: emptyPlan(world, projectId, 'schedule', done && p ? overviewCopy.finishedSchedule(p.nextMilestoneDate, world.timezone) : hasWork ? scheduleCopy.noDeadline : scheduleCopy.nothing, ctx) }];
}

/**
 * The crew move worth showing: it must help this job more than it hurts the other one, and it never takes people from
 * a job that is already at risk. A bad trade is not an "option" — it would only confuse (founder, 2026-12-01).
 */
function bestBorrow(world: BusinessWorld, projectId: string): { fromProjectId: string; workers: number } | null {
  let best: { fromProjectId: string; workers: number; saved: number } | null = null;
  for (const src of world.projects.filter((p) => p.id !== projectId && p.lifecycle === 'active' && p.health !== 'attention')) {
    for (const workers of [1, 2]) {
      const inputs = crewTransferInputsFromWorld(world, { fromProjectId: src.id, toProjectId: projectId, workers });
      if (!inputs) continue;
      const path = previewCrewTransfer(inputs).paths[0];
      const saved = path.outcomes.find((o) => o.metric === `days_saved_${projectId}`)?.value ?? null;
      const added = path.outcomes.find((o) => o.metric === `days_added_${src.id}`)?.value ?? null;
      if (path.feasible && saved !== null && added !== null && saved > 0 && saved >= added && (!best || saved > best.saved)) best = { fromProjectId: src.id, workers, saved };
    }
  }
  return best && { fromProjectId: best.fromProjectId, workers: best.workers };
}

function crewViews(world: BusinessWorld, projectId: string, ctx: ComposeContext): TabView[] {
  const project = world.projects.find((p) => p.id === projectId);
  if (!project) return [];
  const tz = world.timezone;
  const today = ymdIn(worldNow(world), tz);
  const shifts = world.schedule.filter((s) => s.projectId === projectId).sort((a, b) => a.start.localeCompare(b.start));
  const crewsHere = [...new Set(shifts.map((s) => s.crewId).filter((x): x is string => !!x))]
    .map((id) => world.crews.find((c) => c.id === id)).filter((c): c is BusinessWorld['crews'][number] => !!c);
  const crew = crewsHere[0];
  const gear = world.equipment.filter((e) => e.projectId === projectId);
  if (shifts.length === 0) {
    return [{ id: 'none', label: TAB_LABEL.crew, plan: emptyPlan(world, projectId, 'crew', project.lifecycle === 'completed' ? overviewCopy.finishedCrew(project.nextMilestoneDate, tz) : crewCopy.noCrew, ctx) }];
  }
  const lateFor = (s: (typeof shifts)[number]) => world.orders.find((o) => s.dependsOn.includes(o.id) && o.status === 'delayed');
  const blocked = shifts.find((s) => s.status === 'at_risk' && lateFor(s));
  const open = shifts.find((s) => !s.crewId);
  const crewName = crew ? crewShort(crew.name) : null;

  // Headline: the problem first when there is one; otherwise who is on the job (founder fixes #1/#4, 2026-12-01).
  let headline: string;
  let context: { text: string; highlight?: string } | undefined;
  let saidToday: string | null = null;
  if (blocked && crew) {
    const order = lateFor(blocked)!;
    headline = crewCopy.lateHeadline({ material: order.material, arrivesIso: order.reportedDelivery, needIso: blocked.start, crew: crewName, tz });
    const cost = delayCost(world, projectId);
    if (cost && world.delayScenario?.scheduleId === blocked.id) context = crewCopy.lateCost(cost.workers, cost.costCents, blocked.start, tz);
  } else if (crew && crewName) {
    // "Nothing is holding them up" only when nothing is: on track, no risky or empty day, no deadline the work runs past.
    const deadline = project.nextMilestoneDate ? ymdIn(project.nextMilestoneDate, tz) : null;
    const runsPast = deadline !== null && shifts.some((s) => ymdIn(s.end, tz) > deadline);
    const clear = project.health === 'on_track' && !runsPast && !shifts.some((s) => s.status === 'at_risk' || !s.crewId);
    headline = crewCopy.onJob(crewsHere.map((c) => crewShort(c.name)), clear);
    const now = shifts.find((s) => s.crewId === crew.id && ymdIn(s.start, tz) === today);
    // Today's work is said once (the line), so its card is left out; later days are cards only.
    if (now) { context = { text: crewCopy.today(crew.headcount, now.task) }; saidToday = now.id; }
  } else {
    headline = crewCopy.noCrew;
    context = open ? { text: crewCopy.pickBy(open.task, open.start, tz) } : undefined;
  }

  // Cards: the date and the work; a line under it only when it adds something the headline doesn't say.
  const shiftItems = shifts.filter((s) => s.id !== saidToday).slice(0, 3).map((s) => {
    const after = world.schedule.find((x) => s.dependsOn.includes(x.id));
    const afterCrew = after ? world.crews.find((c) => c.id === after.crewId) : undefined;
    return {
      key: s.id, tag: dayTag(s.start, tz), title: s.task,
      ...(after && !lateFor(s) ? { detail: crewCopy.afterTask(after.task, afterCrew ? crewShort(afterCrew.name) : null) } : {}),
      highlighted: s.status === 'at_risk' || s.status === 'needs_assignment',
    };
  });
  const gearItem = gear.length === 0 ? [] : [{ key: gear[0].id, tag: crewCopy.equipment, title: joinAnd(gear.map((g) => g.name)), highlighted: false }];
  const who = gated(world, {
    intent: 'crew_roster', subjectId: projectId, subjectName: project.name, scene: TAB_LABEL.crew, provenance: 'On file',
    demo: isDemo(world), eyebrow: TAB_LABEL.crew,
    headline: wrapHeadline(headline),
    heroes: [], ...(crew ? { crewGlyphs: crewsHere.reduce((n, c) => n + c.headcount, 0) } : {}), ...(context ? { context } : {}),
    visuals: [{ primitive: 'evidence-list', items: [...shiftItems, ...gearItem] }],
    motion: 'none', refs: [...shifts.map((s) => s.id), ...crewsHere.map((c) => c.id)],
  }, ctx);
  const views: TabView[] = who ? [{ id: 'who', label: "Who's on it", plan: who }] : [];
  const borrow = project.lifecycle === 'active' ? bestBorrow(world, projectId) : null;
  const move = borrow ? ok(composeScene(world, { intent: 'workforce_move', projectId, ...borrow }, ctx)) : null;
  if (move) views.push({ id: 'borrow', label: 'If you borrow workers', plan: move });
  return views.length > 0 ? views : [{ id: 'none', label: TAB_LABEL.crew, plan: emptyPlan(world, projectId, 'crew', crewCopy.noCrew, ctx) }];
}

function materialsViews(world: BusinessWorld, projectId: string, ctx: ComposeContext): TabView[] {
  const project = world.projects.find((p) => p.id === projectId);
  if (!project) return [];
  const tz = world.timezone;
  const orders = world.orders.filter((o) => o.projectId === projectId);
  const quotes = world.quotes.filter((q) => q.projectId === projectId);
  const supplierOf = (id: string | undefined, fallback?: string) => {
    const n = fallback ?? world.suppliers.find((v) => v.id === id)?.name;
    return n ? plainSupplier(n) : null;
  };
  if (orders.length === 0 && quotes.length === 0) {
    const done = project.lifecycle === 'completed';
    const unassigned = world.schedule.filter((s) => s.projectId === projectId && !s.crewId).sort((a, b) => a.start.localeCompare(b.start))[0];
    const next = done ? undefined
      : unassigned ? materialsCopy.needBy(unassigned.task, unassigned.start, tz)
        : project.nextMilestone && project.nextMilestoneDate ? materialsCopy.needBy(project.nextMilestone, project.nextMilestoneDate, tz) : undefined;
    return [{ id: 'none', label: TAB_LABEL.materials, plan: emptyPlan(world, projectId, 'materials', done ? overviewCopy.finishedMaterials(project.nextMilestoneDate, tz) : materialsCopy.none, ctx, next) }];
  }
  const late = orders.find((o) => o.status === 'delayed');
  const lateFacts = late ? { arrivesIso: late.reportedDelivery, priceCents: late.committedPriceCents ?? null } : null;
  const ageOf = (evidenceId: string | undefined) => {
    const at = world.evidence.find((e) => e.id === evidenceId)?.asOf;
    const days = at ? Math.floor((Date.parse(worldNow(world)) - Date.parse(at)) / 86_400_000) : NaN;
    return Number.isFinite(days) && days >= 7 ? days : null;
  };
  const items = [
    ...orders.map((o) => ({
      key: o.id, tag: materialsCopy.orderTag, title: materialsCopy.orderTitle(o.material, supplierOf(o.supplierId)),
      detail: materialsCopy.orderDetail({ plannedIso: o.plannedDelivery, reportedIso: o.reportedDelivery, delivered: o.status === 'delivered', withNewDate: o !== late, tz }),
      highlighted: o.status === 'delayed',
    })),
    ...quotes.map((q) => {
      const supplier = supplierOf(q.supplierId, q.supplierName) ?? 'Another supplier';
      return {
        key: q.id, tag: materialsCopy.quoteTag(ageOf(q.evidenceId)), title: materialsCopy.quoteTitle({ supplier, priceCents: q.priceCents }),
        detail: materialsCopy.quoteDetail({ supplier, priceCents: q.priceCents, deliveryIso: q.estimatedDelivery, confirmed: q.availability === 'confirmed' && q.specMatch === 'confirmed', material: q.material }, lateFacts, tz),
        highlighted: false,
      };
    }),
  ];
  const lateCount = orders.filter((o) => o.status === 'delayed').length;
  const headline = lateCount > 1 ? materialsCopy.lateCount(lateCount) : late ? materialsCopy.lateHeadline(late.material, late.reportedDelivery, tz)
    : orders.length === 0 ? materialsCopy.quotesOnly
      : orders.every((o) => o.status === 'delivered') ? materialsCopy.allHere : materialsCopy.onTheWay;
  const list = gated(world, {
    intent: 'evidence', subjectId: projectId, subjectName: project.name, scene: TAB_LABEL.materials, provenance: 'On file',
    demo: isDemo(world), eyebrow: TAB_LABEL.materials, headline: wrapHeadline(headline), heroes: [],
    ...(quotes.length > 0 ? { caveat: materialsCopy.confirmFirst } : {}),
    visuals: [{ primitive: 'evidence-list', items }],
    motion: 'none', refs: [...orders.map((o) => o.id), ...quotes.map((q) => q.id)],
  }, ctx);
  const views: TabView[] = list ? [{ id: 'orders', label: 'What you ordered', plan: list }] : [];
  const options = late ? ok(composeScene(world, { intent: 'compare_outcomes', projectId }, ctx)) : null;
  if (options) views.push({ id: 'options', label: 'Wait or switch?', plan: options });
  return views.length > 0 ? views : [{ id: 'none', label: TAB_LABEL.materials, plan: emptyPlan(world, projectId, 'materials', materialsCopy.none, ctx) }];
}

function filesViews(world: BusinessWorld, projectId: string, ctx: ComposeContext): TabView[] {
  const project = world.projects.find((p) => p.id === projectId);
  if (!project) return [];
  const tz = world.timezone;
  // Files holds records from outside the crew: supplier updates, quotes (and, later, uploads). The crew's own status note
  // is Overview's "Now" line — repeating it here read as a robot line and contradicted other tabs (review, 2026-12-01).
  const related = new Set([...world.orders.filter((o) => o.projectId === projectId).map((o) => o.id), ...world.quotes.filter((q) => q.projectId === projectId).map((q) => q.id)]);
  const records = world.evidence.filter((e) => related.has(e.subjectId)).sort((a, b) => b.asOf.localeCompare(a.asOf));
  if (records.length === 0) return [{ id: 'none', label: TAB_LABEL.files, plan: emptyPlan(world, projectId, 'files', filesCopy.noUploads, ctx) }];
  const supplierName = (id: string | undefined, fallback?: string) => {
    const n = fallback ?? world.suppliers.find((v) => v.id === id)?.name;
    return n ? plainSupplier(n) : null;
  };
  const late = world.orders.find((o) => o.projectId === projectId && o.status === 'delayed');
  const lateFacts = late ? { arrivesIso: late.reportedDelivery, priceCents: late.committedPriceCents ?? null } : null;
  /** Each record in the same words the Materials tab uses for it, so the two tabs can never disagree. */
  const card = (e: (typeof records)[number]) => {
    const quote = world.quotes.find((q) => q.id === e.subjectId);
    if (quote) {
      const supplier = supplierName(quote.supplierId, quote.supplierName) ?? '';
      return {
        title: filesCopy.quoteFrom(supplier),
        detail: materialsCopy.quoteDetail({ supplier, priceCents: quote.priceCents, deliveryIso: quote.estimatedDelivery, confirmed: quote.availability === 'confirmed' && quote.specMatch === 'confirmed', material: quote.material }, lateFacts, tz),
      };
    }
    const order = world.orders.find((o) => o.id === e.subjectId)!;
    return { title: filesCopy.orderUpdate, detail: filesCopy.moved(supplierName(order.supplierId), order.plannedDelivery, order.reportedDelivery, tz) };
  };
  const plan = gated(world, {
    intent: 'evidence', subjectId: projectId, subjectName: project.name, scene: TAB_LABEL.files, provenance: 'On file',
    demo: isDemo(world), eyebrow: TAB_LABEL.files,
    headline: wrapHeadline(filesCopy.noUploads),
    heroes: [],
    ...(records.length > 4 ? { caveat: filesCopy.latestFour } : {}),
    visuals: [{ primitive: 'evidence-list', items: records.map((e) => ({ key: e.id, tag: dayTag(e.asOf, tz), ...card(e), highlighted: false })) }],
    motion: 'none', refs: records.map((e) => e.id),
  }, ctx);
  return [{ id: 'records', label: TAB_LABEL.files, plan: plan ?? emptyPlan(world, projectId, 'files', filesCopy.noUploads, ctx) }];
}

/** The views of one job tab (at least one). */
export function jobTabViews(world: BusinessWorld, projectId: string, tab: JobTab, ctx: ComposeContext): TabView[] {
  switch (tab) {
    case 'money': return moneyViews(world, projectId, ctx);
    case 'schedule': return scheduleViews(world, projectId, ctx);
    case 'crew': return crewViews(world, projectId, ctx);
    case 'materials': return materialsViews(world, projectId, ctx);
    default: return filesViews(world, projectId, ctx);
  }
}

/** Materials only: the supplier map is a real next step when there are options to compare. */
export const canCompareSuppliers = (world: BusinessWorld, projectId: string) => !!compareSupplierOptions(world, projectId);
