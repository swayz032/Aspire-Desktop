/**
 * Choreography Director — data-driven compositions (Visual Direction Kit V1.0 §3–§4). For ANY registered job it
 * turns an intent into a candidate plan built only from verified engine data, then hands it to the quality gate.
 * Every word comes from the wording module (`../copy`) with data slots — no model-written amounts or sources, no
 * sentence built here — so Tim's scenes and the manual job tabs speak with one voice. Pure.
 */
import { baselineMilestone, crewTransferInputsFromWorld, idleWorkingDays, previewCrewTransfer, scheduleInputsFromWorld } from '@/lib/serviceLab';
import { LIMITS, gatePlan, type CandidatePlan, type GateResult, type PrimitiveId, type SliceTone } from '@/lib/magicCanvas/composition';
import type { BusinessWorld } from '../businessWorld';
import { financeScene, type FinanceStep, type SliceKind } from '../financeScene';
import { compareSupplierOptions } from '../supplierOptions';
import {
  MONEY, PROGRESS, causeCopy, crewShort, dateLabel, daysBetween, ymdIn, historyCopy, lowerFirst, materialName, materialsCopy, moneyCopy,
  moveCopy, plainSupplier, researchCopy, scheduleCopy, wrapHeadline,
} from '../copy';

export type SceneRequest =
  | { intent: 'cost_composition'; projectId: string; scenario?: FinanceStep }
  | { intent: 'compare_outcomes'; projectId: string }
  | { intent: 'time_dependency'; projectId: string }
  | { intent: 'evidence'; projectId: string; evidenceIds?: string[] }
  /** Cross-domain (VD-07): workers move from one job to `projectId` — time AND money effects on both jobs. */
  | { intent: 'workforce_move'; projectId: string; fromProjectId: string; workers: number }
  /** Living Project History: only for a job with a labelled alternate image (future work / another finish). */
  | { intent: 'project_history'; projectId: string };

/** `visual`: the Choreography Director's pick among `visualOptions` (same facts, a different visual). */
export type ComposeContext = { viewportWidth: number; reducedMotion: boolean; visual?: PrimitiveId };

/** The job's labelled alternate image, if it has one. */
const alternateOf = (world: BusinessWorld, projectId: string) => (world.alternateAssets ?? []).find((a) => a.projectId === projectId) ?? null;

/**
 * Visuals that can tell this scene truthfully, primary first (CHOREOGRAPHY: same facts, eligible variants). Today only
 * the delay story has two: its dates (timeline) or its cause and effect (late order → crew waits → wages → profit).
 */
export function visualOptions(world: BusinessWorld, req: SceneRequest): PrimitiveId[] {
  if (req.intent === 'time_dependency' && world.delayScenario?.projectId === req.projectId && delayCost(world, req.projectId)) {
    return ['timeline-track', 'cause-chain'];
  }
  return [];
}

/** Research older than this is labelled with its age (supplier prices and delivery estimates go stale fast). */
const STALE_EVIDENCE_DAYS = 7;
/** The world's "now": the canvas feed's asOf, or the fixture clock. */
export const worldNow = (world: BusinessWorld) => world.asOf ?? (world as { clock?: string }).clock ?? '';
/** A supplier name short enough to sit inside a headline line. */
const fits = (name: string, max = 22) => (name.length <= max ? name : null);
/** The headline with the real name when it wraps onto the stage, otherwise with the fallback words. */
const named = (make: (name: string) => string, name: string, fallback: string) => {
  const lines = wrapHeadline(make(name));
  return lines.every((l) => l.length <= LIMITS.headlineChars) ? lines : wrapHeadline(make(fallback));
};

/** Every ID a plan may cite, from the current world only (no invented references). */
export function knownIdsOf(world: BusinessWorld): Set<string> {
  return new Set<string>([
    ...world.projects.map((p) => p.id), ...world.orders.map((o) => o.id), ...world.quotes.map((q) => q.id),
    ...world.evidence.map((e) => e.id), ...world.schedule.map((s) => s.id), ...world.crews.map((c) => c.id),
    ...world.suppliers.map((v) => v.id),
  ]);
}

/**
 * The wait cost of a delay, exactly as the supplier comparison prices it (workers × hours × the crew's own hourly
 * rate, the scenario's rate only when the crew has none) — so Schedule, Crew, Money and Materials show one figure.
 */
export function delayCost(world: BusinessWorld, projectId: string): { workers: number; hours: number; rateCents: number; days: number; costCents: number; crewName: string | null } | null {
  const d = world.delayScenario && world.delayScenario.projectId === projectId ? world.delayScenario : null;
  if (!d) return null;
  const shift = world.schedule.find((s) => s.id === d.scheduleId);
  // Same crew and rate the Service Lab engine prices with (fromWorld: the scenario's crew first, then the shift's).
  const crew = world.crews.find((c) => c.id === (d.crewId ?? shift?.crewId));
  const rate = crew?.loadedHourlyRatePerWorkerCents ?? d.loadedRateCents ?? null;
  if (rate === null || !d.affectedWorkers || !d.affectedHoursPerWorker) return null;
  // Every working day the crew waits for the order counts (the same rule the supplier comparison uses).
  const order = world.orders.find((o) => o.id === d.orderId);
  const days = shift && order ? Math.max(1, idleWorkingDays(shift.start, order.reportedDelivery, (world as { workforcePlanning?: { workingDays?: string[] } | null }).workforcePlanning?.workingDays)) : 1;
  return { workers: d.affectedWorkers, hours: d.affectedHoursPerWorker, rateCents: rate, days, costCents: d.affectedWorkers * d.affectedHoursPerWorker * rate * days, crewName: crew ? crewShort(crew.name) : null };
}

const TONE: Record<SliceKind, SliceTone> = { spent: 'neutral-1', committed: 'neutral-2', remaining: 'neutral-3', idle: 'risk', premium: 'caution', profit: 'accent' };

export function composeCandidate(world: BusinessWorld, req: SceneRequest, opts: { visual?: PrimitiveId } = {}): CandidatePlan | null {
  const project = world.projects.find((p) => p.id === req.projectId);
  if (!project) return null;
  const demo = (world as { mode?: string }).mode !== 'production';
  const tz = world.timezone;
  const base = { subjectId: project.id, subjectName: project.name, demo } as const;
  const supplierName = (id: string | undefined, fallback?: string) => plainSupplier(fallback ?? world.suppliers.find((v) => v.id === id)?.name ?? 'your supplier');

  if (req.intent === 'cost_composition') {
    const scene = financeScene(world, project.id, req.scenario ?? 'baseline');
    const budget = world.budgets.find((b) => b.projectId === project.id);
    if (!scene || !budget) return null;
    const completed = project.lifecycle === 'completed';
    const whatIf = scene.step !== 'baseline';
    const premium = scene.slices.find((s) => s.kind === 'premium');
    const comparison = compareSupplierOptions(world, project.id);
    const keep = comparison?.options.find((o) => o.kind === 'current') ?? null;
    const best = comparison?.options.find((o) => o.id === comparison.bestId && o.kind === 'alternative') ?? null;
    const other = best ? plainSupplier(best.supplierName) : 'the other supplier';
    const lateOrder = world.orders.find((o) => o.projectId === project.id && o.status === 'delayed');
    const waitCost = delayCost(world, project.id);
    const facts = {
      step: scene.step, completed, profitCents: scene.profitCents, contractCents: scene.contractCents, supplier: other,
      material: lateOrder ? lowerFirst(materialName(lateOrder.material)) : null,
      waitDayIso: world.schedule.find((s) => s.id === world.delayScenario?.scheduleId && s.projectId === project.id)?.start ?? null, tz,
    };
    const slices: Array<{ key: SliceKind; cents: number; tone: SliceTone; label: string; explain?: string }> = scene.slices.map((s) => ({
      key: s.kind, cents: s.cents, tone: TONE[s.kind], explain: moneyCopy.slice(s.kind, s.cents, { step: scene.step, completed, supplier: other, material: facts.material }),
      label: s.kind === 'spent' ? (completed ? MONEY.spent : MONEY.spentSoFar) : s.kind === 'committed' ? MONEY.alreadyOrdered
        : s.kind === 'remaining' ? MONEY.stillToSpend : s.kind === 'idle' ? MONEY.crewWaiting : s.kind === 'profit' ? MONEY.yourProfit
          : moneyCopy.extraFor(other),
    }));
    // A loss is still part of the story: keep it so the gate can refuse a misleading chart and list it.
    if (scene.profitCents <= 0) slices.push({ key: 'profit', label: MONEY.yourProfit, cents: scene.profitCents, tone: 'accent' });
    const floor = moneyCopy.floor({ step: scene.step, completed, profitCents: scene.profitCents, floorCents: scene.floorCents });
    return {
      ...base, intent: 'cost_composition', scene: 'Money', provenance: whatIf ? 'What-if' : 'Current plan',
      eyebrow: moneyCopy.eyebrow(scene.step),
      headline: named((name) => moneyCopy.headline({ ...facts, supplier: name }), facts.supplier, 'the other supplier'),
      heroes: [{
        kind: 'currency', cents: scene.profitCents, inline: scene.profitCents !== 0,
        note: moneyCopy.note({
          ...facts, waitCents: keep?.idleCostCents ?? 0, extraCents: premium?.cents ?? best?.priceDeltaCents ?? 0,
          // The wait's cost is known from the delay itself even when a missing price blocks the comparison.
          idleAfterSwitchCents: best?.idleCostCents ?? 0, waitProfitCents: keep ? keep.profitCents : lateOrder && waitCost ? scene.profitCents - waitCost.costCents : null,
        }),
      }],
      ...(floor ? { context: floor } : {}),
      caveat: [moneyCopy.caveat(facts), ...(scene.step === 'baseline' && !completed
        ? world.orders.filter((o) => o.projectId === project.id && o.status === 'delayed' && o.id !== lateOrder?.id).map((o) => moneyCopy.otherLate(o.material))
        : [])].join(' '),
      visuals: [{ primitive: 'proportion-donut', totalCents: scene.contractCents, caption: moneyCopy.caption(scene.contractCents), center: { percent: scene.marginPercent, label: completed ? MONEY.profitShareDone : MONEY.profitShare }, slices }],
      motion: 'value-roll', refs: [],
    };
  }

  if (req.intent === 'compare_outcomes') {
    const c = compareSupplierOptions(world, project.id);
    const order = world.orders.find((o) => o.projectId === project.id && o.status === 'delayed');
    const unpriced = order ? world.quotes.filter((q) => q.projectId === project.id && q.material === order.material && q.priceCents === null) : [];
    if (!c && order && unpriced.length > 0) {
      // A missing price means profit cannot be compared: show every option's real figures as readable rows instead.
      const options = world.quotes.filter((q) => q.projectId === project.id && q.material === order.material);
      const nameOf = (q: (typeof options)[number]) => supplierName(q.supplierId, q.supplierName);
      return {
        ...base, intent: 'compare_outcomes', scene: 'Your options', provenance: demo ? 'Synthetic research' : 'Reported plan',
        eyebrow: materialsCopy.unpricedEyebrow, headline: wrapHeadline(materialsCopy.unpricedHeadline(unpriced.length)),
        heroes: [],
        caveat: materialsCopy.unpricedCaveat(unpriced.map(nameOf)),
        visuals: [{
          primitive: 'number-table', caption: materialsCopy.unpricedCaption(order.material),
          rows: [
            { label: materialsCopy.yourOrderRow, value: materialsCopy.rowValue(order.committedPriceCents ?? null, 'due', order.reportedDelivery, tz) },
            ...options.map((q) => ({ label: nameOf(q), value: materialsCopy.rowValue(q.priceCents, 'could arrive', q.estimatedDelivery, tz) })),
          ],
        }],
        motion: 'none', refs: [order.id, ...options.map((q) => q.id)],
      };
    }
    const keep = c?.options.find((o) => o.kind === 'current') ?? null;
    const best = c?.options.find((o) => o.id === c.bestId && o.kind === 'alternative') ?? null;
    if (!c || !keep || !best) return null;
    const quote = world.quotes.find((q) => q.id === best.id);
    const net = best.profitCents - keep.profitCents;
    const other = plainSupplier(best.supplierName);
    return {
      ...base, intent: 'compare_outcomes', scene: 'Your options', provenance: 'What-if',
      eyebrow: materialsCopy.compareEyebrow,
      headline: named((name) => materialsCopy.compareHeadline(net, name), other, 'the other supplier'),
      heroes: [],
      // One sentence states the bars' scale for BOTH options (VD-09 D10/N4); the orange segment is the difference.
      context: { text: materialsCopy.compareScale(c.baselineProfitCents) },
      caveat: materialsCopy.compareCaveat,
      visuals: [{
        primitive: 'compare-pair', unit: 'usd_cents', scaleMax: c.baselineProfitCents,
        options: [
          { key: keep.id, title: materialsCopy.waitTitle, ...(net <= 0 ? { tag: materialsCopy.moreProfit } : {}), value: keep.profitCents, detail: materialsCopy.waitDetail(keep.idleCostCents, keep.idleDays), footnote: materialsCopy.waitFootnote(keep.arrives, tz), selected: net <= 0 },
          { key: best.id, title: materialsCopy.switchTitle(other), ...(net > 0 ? { tag: materialsCopy.moreProfit } : {}), value: best.profitCents, detail: materialsCopy.switchDetail(best.priceDeltaCents, best.idleCostCents, best.idleDays, c.material), footnote: materialsCopy.switchFootnote(best.arrives, best.confirmed, tz), selected: net > 0 },
        ],
      }],
      motion: 'morph', refs: [...(order ? [order.id] : []), ...(quote ? [quote.id] : [])],
    };
  }

  if (req.intent === 'workforce_move') {
    const from = world.projects.find((p) => p.id === req.fromProjectId);
    if (!from || from.id === project.id) return null;
    const inputs = crewTransferInputsFromWorld(world, { fromProjectId: from.id, toProjectId: project.id, workers: req.workers });
    if (!inputs) return null;
    const r = previewCrewTransfer(inputs);
    const metric = (name: string) => r.paths[0].outcomes.find((o) => o.metric === name)?.value ?? null;
    const n = req.workers;
    const refs = [from.id, inputs.from.crew.id, inputs.to.crew.id];
    if (!r.paths[0].feasible) {
      // The reason is the answer, and the owner gets a next step: a crew that does have the skills, if one exists.
      const blockers = r.paths[0].blockers;
      const need = inputs.to.requiredSkills ?? [];
      const able = need.length > 0
        ? world.crews.find((c) => c.id !== inputs.from.crew.id && c.id !== inputs.to.crew.id && need.every((s) => c.skills.includes(s)))
        : undefined;
      const ableJob = able ? world.projects.find((p) => p.id === world.schedule.find((s) => s.crewId === able.id)?.projectId) : undefined;
      return {
        ...base, intent: 'workforce_move', scene: 'Crew move', provenance: 'What-if',
        eyebrow: moveCopy.blockedEyebrow, headline: wrapHeadline(moveCopy.blocked),
        heroes: [],
        context: able ? moveCopy.ableCrew(crewShort(able.name), ableJob?.name ?? null, need) : { text: moveCopy.noAbleCrew },
        caveat: moveCopy.blockedCaveat,
        visuals: [{
          primitive: 'number-table', caption: moveCopy.route(from.name, project.name),
          rows: blockers.map((b, i) => ({ label: moveCopy.reason(i, blockers.length), value: world.crews.reduce((t, c) => t.split(c.name).join(crewShort(c.name)), b) })),
        }],
        motion: 'none', refs: [...refs, ...(able ? [able.id] : []), ...(ableJob ? [ableJob.id] : [])],
      };
    }
    const saved = metric(`days_saved_${project.id}`);
    const added = metric(`days_added_${from.id}`);
    const ramp = metric(`ramp_up_cost_${project.id}`);
    const moved = metric(`labor_cost_moved_to_${project.id}`);
    const toBefore = metric(`working_days_left_${project.id}_before`);
    const toAfter = metric(`working_days_left_${project.id}_after`);
    const fromBefore = metric(`working_days_left_${from.id}_before`);
    const fromAfter = metric(`working_days_left_${from.id}_after`);
    if ([saved, added, ramp, toBefore, toAfter, fromBefore, fromAfter].some((v) => v === null)) return null;
    // ONE subject (VD-09 D1): the headline carries the answer with units; the cost is a single supporting line; the two
    // jobs' days-left are the one visual. No hero figure, no glyphs echoing the eyebrow, no bars that read as progress.
    return {
      ...base, intent: 'workforce_move', scene: 'Crew move', provenance: 'What-if',
      eyebrow: moveCopy.eyebrow(n),
      headline: named((name) => moveCopy.headline({ saved: saved as number, added: added as number, from: name }), from.name, from.name.split(' ')[0]),
      heroes: [],
      context: moveCopy.cost(ramp as number, moved),
      // The other job's deadline, when taking its workers would break it (the slip, counted for the owner).
      caveat: moveCopy.caveat,
      visuals: [{
        primitive: 'compare-pair', unit: 'working_days', scaleMax: Math.max(toBefore as number, fromAfter as number, fromBefore as number),
        options: [
          { key: project.id, title: project.name, tag: moveCopy.gets(n), value: toAfter as number, detail: moveCopy.downFrom(toBefore as number), selected: true },
          { key: from.id, title: from.name, tag: moveCopy.gives(n), value: fromAfter as number, detail: moveCopy.upFrom(fromBefore as number), selected: false },
        ],
      }],
      motion: 'morph', refs,
    };
  }

  if (req.intent === 'time_dependency') {
    const d = world.delayScenario && world.delayScenario.projectId === project.id ? world.delayScenario : null;
    const order = d ? world.orders.find((o) => o.id === d.orderId) : undefined;
    const shift = d ? world.schedule.find((s) => s.id === d.scheduleId) : undefined;
    const cost = delayCost(world, project.id);
    if (d && order && shift && cost) {
      const crew = world.crews.find((c) => c.id === shift.crewId);
      const crewName = crew ? crewShort(crew.name) : null;
      const deadline = scheduleCopy.delayDeadline({ sameWork: project.nextMilestone.trim().toLowerCase() === shift.task.trim().toLowerCase(), deadlineIso: project.nextMilestoneDate, arrivesIso: order.reportedDelivery, material: order.material, tz });
      if (opts.visual === 'cause-chain') {
        // Same delay, told as cause and effect. The chain carries the wait cost, so no context line repeats it.
        const before = financeScene(world, project.id, 'baseline');
        const after = financeScene(world, project.id, 'delay');
        const steps = [
          { key: `${order.id}:late`, title: causeCopy.arrives(order.material, order.reportedDelivery, tz), detail: causeCopy.wasDue(order.plannedDelivery, tz), accent: false },
          { key: shift.id, title: causeCopy.blocked(crewName, shift.start, order.material, tz), detail: causeCopy.onSchedule, accent: false },
          { key: `${d.scheduleId}:wait`, title: causeCopy.wait(cost.workers, cost.hours, cost.costCents), detail: causeCopy.waitMaths(cost.workers, cost.hours, cost.days, cost.rateCents), accent: true },
          ...(before && after && after.step === 'delay'
            ? [{ key: `${project.id}:profit`, title: causeCopy.profit(after.profitCents), detail: causeCopy.profitBefore(before.profitCents), accent: false }]
            : []),
        ];
        return {
          ...base, intent: 'time_dependency', scene: 'Schedule', provenance: 'Reported plan',
          eyebrow: scheduleCopy.delayEyebrow,
          headline: wrapHeadline(scheduleCopy.delayHeadline(order.material, shift.start, tz)),
          heroes: [],
          caveat: deadline,
          visuals: [{ primitive: 'cause-chain', caption: causeCopy.caption(order.material), steps }],
          motion: 'morph', refs: [order.id, shift.id],
        };
      }
      const points = [
        { key: `${order.id}:planned`, date: order.plannedDelivery, label: scheduleCopy.wasDue(order.material), sub: scheduleCopy.originalDate, accent: false },
        { key: shift.id, date: shift.start, label: scheduleCopy.workDay(crewName), sub: scheduleCopy.atRisk, accent: true },
        { key: `${order.id}:reported`, date: order.reportedDelivery, label: scheduleCopy.arrives(order.material), sub: scheduleCopy.newDate, accent: false },
      ].sort((a, b) => a.date.localeCompare(b.date)).map((p) => ({ ...p, iso: ymdIn(p.date, tz), date: dateLabel(p.date, tz) }));
      return {
        ...base, intent: 'time_dependency', scene: 'Schedule', provenance: 'Reported plan',
        eyebrow: scheduleCopy.delayEyebrow,
        headline: wrapHeadline(scheduleCopy.delayHeadline(order.material, shift.start, tz)),
        heroes: [],
        crewGlyphs: cost.workers,
        context: scheduleCopy.delayCost({ crew: crewName, workers: cost.workers, hours: cost.hours, days: cost.days, rateCents: cost.rateCents, costCents: cost.costCents }),
        caveat: [
          deadline,
          // Any other late order on this job is named, with what (if anything) waits on it.
          ...world.orders.filter((o) => o.projectId === project.id && o.status === 'delayed' && o.id !== order.id).map((o) => {
            const waits = world.schedule.find((s) => s.dependsOn.includes(o.id));
            return scheduleCopy.otherLate(o.material, waits ? { task: waits.task, startIso: waits.start } : null, tz);
          }),
        ].join(' '),
        visuals: [{ primitive: 'timeline-track', points }],
        motion: 'morph', refs: [order.id, shift.id],
      };
    }
    // No delay story: a truthful schedule scene from today's plan and the deadline's slack.
    const inputs = scheduleInputsFromWorld(world, { kind: 'shift', taskId: world.schedule[0]?.id ?? '', workingDays: 1 });
    const m = baselineMilestone(inputs, project.id);
    const tasks = world.schedule.filter((s) => s.projectId === project.id).sort((a, b) => a.start.localeCompare(b.start));
    if (!m || m.slackBefore === null || tasks.length === 0) return null;
    // The deadline itself is drawn once, even when it is also a task on the schedule.
    const isDeadline = (t: (typeof tasks)[number]) => t.task === m.name && t.start.slice(0, 10) === m.date.slice(0, 10);
    const before = tasks.filter((t) => !isDeadline(t));
    const points = [
      ...before.slice(0, 3).map((t) => ({ key: t.id, at: t.start, label: t.task, sub: world.crews.find((c) => c.id === t.crewId)?.name.split('·')[0].trim() ?? scheduleCopy.noCrewYet, accent: false })),
      { key: `${project.id}:milestone`, at: m.date, label: m.name, sub: scheduleCopy.deadline, accent: true },
    ].sort((a, b) => a.at.slice(0, 10).localeCompare(b.at.slice(0, 10))).map(({ at, ...p }) => ({ ...p, iso: ymdIn(at, tz), date: dateLabel(at, tz) }));
    const late = m.slackBefore < 0;
    const open = tasks.find((t) => !t.crewId);
    const nothingOrdered = project.lifecycle === 'active' && !world.orders.some((o) => o.projectId === project.id);
    return {
      ...base, intent: 'time_dependency', scene: 'Schedule', provenance: 'Reported plan',
      eyebrow: scheduleCopy.eyebrow(late),
      headline: wrapHeadline(open && !late ? scheduleCopy.unassigned(open.task, open.start, tz) : scheduleCopy.headline(m.name, m.date, tz, late)),
      heroes: [],
      ...(open && !late ? {} : {
        context: scheduleCopy.context({
          name: m.name, dateIso: m.date, slack: m.slackBefore, prevTask: before.length ? before[before.length - 1].task : null, nothingOrdered, tz,
          workEndsIso: tasks.map((t) => t.end).sort().pop() ?? null,
          pending: (() => { const o = world.orders.find((x) => x.projectId === project.id && x.status !== 'delivered' && x.status !== 'delayed'); return o ? { material: o.material, arrivesIso: o.reportedDelivery } : null; })(),
        }),
      }),
      visuals: [{ primitive: 'timeline-track', points }],
      motion: 'morph', refs: tasks.slice(0, 3).map((t) => t.id),
    };
  }

  if (req.intent === 'project_history') {
    // Living Project History: today's photo beside a LABELLED illustration, with the crew's reported progress.
    const alt = alternateOf(world, project.id);
    if (!alt || alt.assetId === project.heroAssetId) return null;
    const percent = project.lifecycle === 'upcoming' ? null : project.lifecycle === 'completed' ? 100 : project.progressPercent;
    return {
      ...base, intent: 'project_history', scene: 'Overview', provenance: 'On file',
      eyebrow: historyCopy.eyebrow(alt.view),
      headline: named((name) => historyCopy.headline(name, alt.view), project.name, project.name.split(' ')[0]),
      heroes: [{
        kind: 'progress', percent, label: PROGRESS.label,
        note: project.lifecycle === 'upcoming' ? PROGRESS.noneYet : project.lifecycle === 'completed' ? PROGRESS.final : PROGRESS.fromLatest,
      }],
      visuals: [{
        primitive: 'image-compare', caption: historyCopy.caption(alt.view),
        before: { assetId: project.heroAssetId, label: historyCopy.before(alt.view) },
        after: { assetId: alt.assetId, label: historyCopy.after(alt.view) },
      }],
      motion: 'morph', refs: [],
    };
  }

  // evidence (Tim's supplier research)
  const order = world.orders.find((o) => o.projectId === project.id && o.status === 'delayed') ?? world.orders.find((o) => o.projectId === project.id);
  const quotes = world.quotes.filter((q) => q.projectId === project.id);
  if (!order && quotes.length === 0) return null;
  const evidenceOf = (subjectId: string) => world.evidence.find((e) => e.subjectId === subjectId);
  const confirmed = (q: (typeof quotes)[number]) => q.availability === 'confirmed' && q.specMatch === 'confirmed';
  const earliest = [...quotes].sort((a, b) => a.estimatedDelivery.localeCompare(b.estimatedDelivery))[0];
  const requested = req.evidenceIds?.[0];
  const focusQuote = quotes.find((q) => q.evidenceId === requested || q.id === requested) ?? earliest;
  // Uncertainty stays visible (VD-04): research older than a week is labelled with its age, never shown as current.
  const now = Date.parse(worldNow(world));
  const ageDays = (evidenceId: string | undefined) => {
    const at = world.evidence.find((e) => e.id === evidenceId)?.asOf;
    const days = at && Number.isFinite(now) ? Math.floor((now - Date.parse(at)) / 86_400_000) : null;
    return days !== null && days >= STALE_EVIDENCE_DAYS ? days : null;
  };
  const orderEvidence = order ? evidenceOf(order.id)?.id : undefined;
  const late = order && order.status === 'delayed' ? { arrivesIso: order.reportedDelivery, priceCents: order.committedPriceCents ?? null } : null;
  const nameOf = (q: (typeof quotes)[number]) => supplierName(q.supplierId, q.supplierName);
  const items = [
    ...(order ? [{
      key: orderEvidence ?? order.id, tag: researchCopy.orderTag(ageDays(orderEvidence)),
      title: researchCopy.orderTitle(order.supplierId ? supplierName(order.supplierId) : null),
      detail: quotes.length === 0
        ? (order.committedPriceCents === undefined || order.committedPriceCents === null ? undefined : researchCopy.orderPrice(order.committedPriceCents, order.status === 'delivered'))
        : researchCopy.orderDetail({ plannedIso: order.plannedDelivery, reportedIso: order.reportedDelivery, priceCents: order.committedPriceCents ?? null, delivered: order.status === 'delivered', tz }),
      highlighted: requested === orderEvidence,
    }] : []),
    ...quotes.map((q) => ({
      key: q.evidenceId ?? q.id, tag: materialsCopy.quoteTag(ageDays(q.evidenceId)),
      title: materialsCopy.quoteTitle({ supplier: nameOf(q), priceCents: q.priceCents }),
      detail: materialsCopy.quoteDetail({ supplier: nameOf(q), priceCents: q.priceCents, deliveryIso: q.estimatedDelivery, confirmed: confirmed(q), material: q.material }, late, tz),
      highlighted: q.id === focusQuote?.id && requested !== orderEvidence,
    })),
  ];
  const focusAge = focusQuote ? ageDays(focusQuote.evidenceId) : null;
  const earlier = !!(focusQuote && order && focusQuote.estimatedDelivery < order.reportedDelivery);
  // Demo research is synthetic: the fixture marks it (truth / fixture_* types); the canvas feed may drop `truth`.
  const synthetic = world.evidence.some((e) => items.some((i) => i.key === e.id)
    && ((e as { truth?: string }).truth === 'synthetic' || e.type.startsWith('fixture_') || demo));
  const focusName = focusQuote ? fits(nameOf(focusQuote), 26) : null;
  const orderPrice = order?.committedPriceCents ?? null;
  const cheaperCents = focusQuote && focusQuote.priceCents !== null && orderPrice !== null ? Math.max(0, orderPrice - focusQuote.priceCents) : 0;
  const daysAfter = focusQuote && order ? daysBetween(order.reportedDelivery, focusQuote.estimatedDelivery, tz) : 0;
  const beatBy = focusQuote && order ? daysBetween(focusQuote.estimatedDelivery, order.reportedDelivery, tz) : 0;
  return {
    ...base, intent: 'evidence', scene: 'Evidence', provenance: synthetic ? 'Synthetic research' : 'Reported plan',
    eyebrow: researchCopy.eyebrow,
    // The supplier's real name when the sentence fits the stage; "This supplier" otherwise (never a rejected scene).
    headline: named((name) => researchCopy.headline({
      supplier: focusQuote ? name : null, earlier, confirmed: focusQuote ? confirmed(focusQuote) : false,
      priced: focusQuote ? focusQuote.priceCents !== null : false, cheaperCents, daysAfter, beatBy,
      order: order ? { material: order.material, status: order.status, reportedIso: order.reportedDelivery } : null, tz,
    }), focusQuote ? nameOf(focusQuote) : '', 'This supplier'),
    // The records are the subject: no hero figure that repeats the highlighted card (VD-09 D12, kit 05 "redundant metrics").
    heroes: [],
    ...(quotes.length === 0 ? {} : { caveat: focusQuote && focusAge !== null ? researchCopy.staleCaveat(nameOf(focusQuote), focusAge) : researchCopy.checkCaveat }),
    visuals: [{ primitive: 'evidence-list', items }],
    motion: 'morph', refs: [...items.map((i) => i.key), ...(order ? [order.id] : []), ...quotes.map((q) => q.id)],
  };
}

/** Director entry point: candidate → mandatory quality gate. Never renders an ungated plan. */
export function composeScene(world: BusinessWorld, req: SceneRequest, ctx: ComposeContext): GateResult {
  const candidate = composeCandidate(world, req, { visual: ctx.visual });
  if (!candidate) return { ok: false, plan: null, violations: [{ code: 'NO_DATA', message: `Nothing verified to show for ${req.intent} on ${req.projectId}.`, fixed: false }] };
  return gatePlan(candidate, { knownIds: knownIdsOf(world), ...ctx });
}
