/**
 * Money story — the narrative engine behind every Money direction (Magic Canvas, founder brief 2026-12-02 "Money scene
 * creative overhaul"). Pure. It reads ONE job's verified money and decides what story the data can honestly tell:
 *   - the job's SITUATION (ahead, healthy, tight, below target, cost pressure, at risk, losing, finished…),
 *   - the money PIECES with how sure each number is (actual / committed / estimate / projection),
 *   - the PROBLEM, only when a real late order makes a crew wait (cause → schedule → wages → profit),
 *   - the OPTIONS, only priced ones from the supplier comparison, each one's money adding up to the contract,
 *   - the RECOMMENDATION, only when an option really beats waiting,
 *   - the BEATS Tim (or the owner) walks through. No job is forced through all of them.
 * Every amount comes from the Service Lab engine (financeScene / compareSupplierOptions / delayCost) and every sentence
 * from the wording module, so the story, the Money tab and Tim can never disagree. Nothing is invented: a story the
 * data can't support returns null (fail closed) and the regular Money scene tells it.
 */
import type { BusinessWorld } from '../businessWorld';
import { financeScene } from '../financeScene';
import { compareSupplierOptions } from '../supplierOptions';
import { delayCost } from '../composition/director';
import {
  MONEY, crewCopy, lowerFirst, materialName, materialsCopy, moneyCopy, moneyStoryCopy, plainSupplier, scheduleCopy, usd,
} from '../copy';
import type { CostCategory, WithMoneySamples } from './labSamples';

export type PieceKind = 'spent' | 'committed' | 'remaining' | 'profit';
/** How sure a number is: already paid, agreed, estimated, or what's left (a projection). */
export type Basis = 'actual' | 'committed' | 'estimate' | 'projection';

export type MoneyPiece = { kind: PieceKind; cents: number; basis: Basis; label: string; sentence: string; about: string };

export type Situation =
  | 'ahead' // well above the least the owner wanted
  | 'healthy'
  | 'tight' // above the minimum, with little room
  | 'below-target' // making money, but less than the owner wanted
  | 'cost-pressure' // a real problem costs money; still above the minimum
  | 'at-risk' // a real problem would push profit under the minimum
  | 'losing'
  | 'finished'
  | 'finished-loss';

export type Evidence = { id: string; claim: string; asOf: string };

export type MoneyProblem = {
  orderId: string;
  material: string;
  supplier: string;
  plannedIso: string;
  arrivesIso: string;
  needIso: string;
  needTask: string;
  crew: string | null;
  workers: number;
  hours: number;
  days: number;
  rateCents: number;
  costCents: number;
  profitAfterCents: number;
  headline: string;
  costLine: { text: string; highlight: string };
  evidence: Evidence | null;
};

/** One way forward, with its money split so it still adds up to the contract (hypothetical — "what if"). */
export type MoneyOption = {
  id: string;
  kind: 'wait' | 'switch';
  supplier: string;
  title: string;
  line: string;
  detail: string;
  footnote: string;
  arrivesIso: string;
  beforeNeed: boolean;
  confirmed: boolean;
  idleDays: number;
  idleCents: number;
  priceDeltaCents: number;
  profitCents: number;
  floorLine: string | null;
  belowFloor: boolean;
  recommended: boolean;
  /** spent + committed(+price change) + remaining + crew waiting + profit = contract. */
  split: { spent: number; committed: number; remaining: number; idle: number; profit: number };
  evidence: Evidence | null;
};

export type BeatId = 'job' | 'split' | 'profit' | 'problem' | `option:${string}` | 'decide' | 'drift' | 'control' | 'recover' | 'watch' | `answer:${string}`;
export type BeatChapter = 'job' | 'split' | 'profit' | 'problem' | 'option' | 'decide' | 'drift' | 'control' | 'recover' | 'watch' | 'answer';
export type Beat = { id: BeatId; chapter: BeatChapter; line: string; support?: string; caveat?: string; optionId?: string; category?: CostCategory };

/** What each kind of cost is, with its line items (sample data in the lab). */
export type MoneyCategory = { category: CostCategory; title: string; word: string; actualCents: number; committedCents: number; remainingCents: number; totalCents: number; lines: { label: string; cents: number }[] };
/** How the expected profit moved since the contract was signed, and why (recorded drivers only). */
export type MoneyDrift = { signedAsOf: string; signedProfitCents: number; currentProfitCents: number; drivers: { label: string; category: CostCategory; deltaCents: number; evidence: Evidence | null }[] };
/** Ways back for a losing job — each with who has to agree. Outcomes are computed, never typed. */
export type MoneyRecovery = {
  options: { id: string; title: string; detail: string; deltaCents: number; needs: 'customer' | 'supplier' | 'you'; evidence: Evidence | null }[];
  profitIfAllCents: number;
  profitWithoutCustomerCents: number;
};
/** The one decision the story ends on (switch supplier, or start a recovery step). Never executed by the canvas. */
export type MoneyDecision = {
  kind: 'switch' | 'recover';
  optionId: string;
  title: string;
  gainCents: number;
  line: string;
  unconfirmed: string | null;
  evidence: Evidence | null;
  caveat: string | null;
  primary: string;
  secondary: string;
};

export type MoneyStory = {
  projectId: string;
  name: string;
  trade: string;
  lifecycle: string;
  completed: boolean;
  progressPercent: number | null;
  photoAssetId: string | null;
  demo: boolean;
  tz: string;
  asOf: string | null;
  contractCents: number;
  costCents: number;
  profitCents: number;
  floorCents: number | null;
  /** Profit above (+) or below (−) the minimum. */
  headroomCents: number | null;
  marginPercent: number;
  pieces: MoneyPiece[];
  situation: Situation;
  problem: MoneyProblem | null;
  options: MoneyOption[];
  recommendation: { optionId: string; gainCents: number; line: string; caveat: string; action: string } | null;
  categories: MoneyCategory[];
  drift: MoneyDrift | null;
  recovery: MoneyRecovery | null;
  decision: MoneyDecision | null;
  /** Answers to "where did the money for X go?" — focus beats the owner (or Tim) can open at any time. */
  answers: Partial<Record<CostCategory, Beat>>;
  beats: Beat[];
  /** Every amount the story may show (cents) — the gate checks rendered amounts against it. */
  amounts: number[];
};

const BASIS: Record<PieceKind, Basis> = { spent: 'actual', committed: 'committed', remaining: 'estimate', profit: 'projection' };

export function classify(p: { profitCents: number; floorCents: number | null; completed: boolean; problemProfitCents: number | null }): Situation {
  if (p.completed) return p.profitCents < 0 ? 'finished-loss' : 'finished';
  if (p.profitCents <= 0) return 'losing';
  if (p.problemProfitCents !== null) {
    if (p.floorCents !== null && p.problemProfitCents < p.floorCents) return 'at-risk';
    return 'cost-pressure';
  }
  if (p.floorCents === null) return 'healthy';
  if (p.profitCents < p.floorCents) return 'below-target';
  const room = (p.profitCents - p.floorCents) / Math.max(1, p.floorCents);
  if (room < 0.25) return 'tight';
  if (room >= 0.5) return 'ahead';
  return 'healthy';
}

const evidenceOf = (world: BusinessWorld, id: string | undefined | null): Evidence | null => {
  const e = id ? world.evidence.find((x) => x.id === id) : undefined;
  return e && (e as { claim?: string }).claim ? { id: e.id, claim: (e as { claim: string }).claim, asOf: (e as { asOf?: string }).asOf ?? '' } : null;
};

export function buildMoneyStory(world: BusinessWorld, projectId: string): MoneyStory | null {
  const project = world.projects.find((p) => p.id === projectId);
  const base = project ? financeScene(world, projectId, 'baseline') : null;
  const budget = world.budgets.find((b) => b.projectId === projectId);
  if (!project || !base || !budget || base.contractCents <= 0) return null;
  const completed = project.lifecycle === 'completed';
  const tz = world.timezone;
  // A losing job's slices don't add up as proportions (profit isn't a slice): rebuild the cost pieces from the budget.
  const costPieces = base.slices.filter((s) => s.kind === 'spent' || s.kind === 'committed' || s.kind === 'remaining');
  const costCents = costPieces.reduce((n, s) => n + s.cents, 0);
  if (costCents + base.profitCents !== base.contractCents) return null; // the money must add up, or there's no story to draw
  const slicePeople = { step: 'baseline' as const, completed, supplier: '', material: null };
  const pieces: MoneyPiece[] = [
    ...costPieces.map((s) => ({
      kind: s.kind as PieceKind, cents: s.cents, basis: BASIS[s.kind as PieceKind],
      label: s.kind === 'spent' ? (completed ? MONEY.spent : MONEY.spentSoFar) : s.kind === 'committed' ? MONEY.alreadyOrdered : MONEY.stillToSpend,
      sentence: moneyCopy.slice(s.kind, s.cents, slicePeople), about: moneyStoryCopy.basis[s.kind as Exclude<PieceKind, 'profit'>],
    })),
    ...(base.profitCents > 0 ? [{
      kind: 'profit' as const, cents: base.profitCents, basis: 'projection' as const, label: MONEY.yourProfit,
      sentence: moneyCopy.slice('profit', base.profitCents, slicePeople), about: moneyStoryCopy.basis.profit,
    }] : []),
  ];

  // The problem: a real late order that makes a priced crew wait. Never for a finished job.
  const comparison = !completed ? compareSupplierOptions(world, projectId) : null;
  const lateOrder = !completed ? world.orders.find((o) => o.projectId === projectId && o.status === 'delayed') ?? null : null;
  const wait = lateOrder ? delayCost(world, projectId) : null;
  const keep = comparison?.options.find((o) => o.kind === 'current') ?? null;
  const shift = world.schedule.find((s) => s.id === world.delayScenario?.scheduleId && s.projectId === projectId) ?? null;
  let problem: MoneyProblem | null = null;
  if (lateOrder && wait && keep && shift && keep.profitCents < base.profitCents) {
    const supplier = plainSupplier(world.suppliers.find((v) => v.id === lateOrder.supplierId)?.name ?? 'your supplier');
    problem = {
      orderId: lateOrder.id, material: lateOrder.material, supplier,
      plannedIso: (lateOrder as { plannedDelivery?: string }).plannedDelivery ?? lateOrder.reportedDelivery, arrivesIso: lateOrder.reportedDelivery,
      needIso: shift.start, needTask: shift.task, crew: wait.crewName, workers: wait.workers, hours: wait.hours, days: wait.days,
      rateCents: wait.rateCents, costCents: keep.idleCostCents, profitAfterCents: keep.profitCents,
      headline: crewCopy.lateHeadline({ material: lateOrder.material, arrivesIso: lateOrder.reportedDelivery, needIso: shift.start, crew: wait.crewName, tz }),
      costLine: scheduleCopy.delayCost({ crew: wait.crewName, workers: wait.workers, hours: wait.hours, days: keep.idleDays || wait.days, rateCents: wait.rateCents, costCents: keep.idleCostCents }),
      evidence: evidenceOf(world, (lateOrder as { evidenceId?: string }).evidenceId),
    };
  }

  // Options: only when there's a problem to solve and every option is priced. Each one's money must add up.
  const options: MoneyOption[] = [];
  if (problem && comparison) {
    const spent = pieces.find((p) => p.kind === 'spent')?.cents ?? 0;
    const committed = pieces.find((p) => p.kind === 'committed')?.cents ?? 0;
    const remaining = pieces.find((p) => p.kind === 'remaining')?.cents ?? 0;
    const material = lowerFirst(materialName(problem.material));
    const ordered = [...comparison.options].sort((a, b) => (a.kind === 'current' ? -1 : b.kind === 'current' ? 1 : b.profitCents - a.profitCents));
    for (const o of ordered) {
      const split = { spent, committed: committed + o.priceDeltaCents, remaining, idle: o.idleCostCents, profit: o.profitCents };
      if (split.spent + split.committed + split.remaining + split.idle + split.profit !== base.contractCents) continue; // not drawable truthfully
      const supplier = plainSupplier(o.supplierName);
      const step = o.kind === 'current' ? 'delay' as const : 'switch' as const;
      const floor = moneyCopy.floor({ step, completed, profitCents: o.profitCents, floorCents: base.floorCents });
      const quote = o.kind === 'alternative' ? world.quotes.find((q) => q.id === o.id) : null;
      options.push({
        id: o.id, kind: o.kind === 'current' ? 'wait' : 'switch', supplier,
        title: o.kind === 'current' ? materialsCopy.waitTitle : materialsCopy.switchTitle(supplier),
        line: moneyCopy.headline({ step, completed, profitCents: o.profitCents, contractCents: base.contractCents, supplier, material }),
        detail: o.kind === 'current' ? materialsCopy.waitDetail(o.idleCostCents, o.idleDays) : materialsCopy.switchDetail(o.priceDeltaCents, o.idleCostCents, o.idleDays, problem.material),
        footnote: o.kind === 'current' ? materialsCopy.waitFootnote(o.arrives, tz) : materialsCopy.switchFootnote(o.arrives, o.confirmed, tz),
        arrivesIso: o.arrives, beforeNeed: o.beforeNeed, confirmed: o.confirmed, idleDays: o.idleDays, idleCents: o.idleCostCents,
        priceDeltaCents: o.priceDeltaCents, profitCents: o.profitCents, floorLine: floor?.text ?? null,
        belowFloor: base.floorCents !== null && o.profitCents < base.floorCents, recommended: false, split,
        evidence: o.kind === 'current' ? problem.evidence : evidenceOf(world, (quote as { evidenceId?: string } | null | undefined)?.evidenceId),
      });
    }
    if (options.length < 2 || options[0].kind !== 'wait') options.length = 0;
  }
  const waitOpt = options.find((o) => o.kind === 'wait') ?? null;
  const best = options.filter((o) => o.kind === 'switch').sort((a, b) => b.profitCents - a.profitCents)[0] ?? null;
  const recommendation = waitOpt && best && best.profitCents > waitOpt.profitCents ? {
    optionId: best.id, gainCents: best.profitCents - waitOpt.profitCents,
    line: materialsCopy.compareHeadline(best.profitCents - waitOpt.profitCents, best.supplier),
    caveat: materialsCopy.compareCaveat, action: moneyStoryCopy.checkWith(best.supplier),
  } : null;
  if (recommendation) options.forEach((o) => { o.recommended = o.id === recommendation.optionId; });

  const situation = classify({ profitCents: base.profitCents, floorCents: base.floorCents, completed, problemProfitCents: problem?.profitAfterCents ?? null });
  const facts = { completed, contractCents: base.contractCents, supplier: best?.supplier ?? '', material: null };
  const floor = moneyCopy.floor({ step: 'baseline', completed, profitCents: base.profitCents, floorCents: base.floorCents });

  // ── Sample-data extras (lab): categories, drift since signing, recovery. Absent in production data → absent here.
  const extra = (world as WithMoneySamples).moneySamples?.[projectId];
  const categories: MoneyCategory[] = (extra?.costLines ?? []).map((c) => ({
    category: c.category, title: moneyStoryCopy.categoryTitle[c.category], word: moneyStoryCopy.category[c.category],
    actualCents: c.actualCents, committedCents: c.committedCents, remainingCents: c.remainingCents,
    totalCents: c.actualCents + c.committedCents + c.remainingCents, lines: [...c.lines].sort((a, b) => b.cents - a.cents),
  }));
  // Categories must add up to the budget's own pieces, or they are not shown (fail closed).
  const sumOf = (k: 'actualCents' | 'committedCents' | 'remainingCents') => categories.reduce((n, c) => n + c[k], 0);
  const piece = (k: PieceKind) => pieces.find((p) => p.kind === k)?.cents ?? 0;
  const categoriesOk = categories.length > 0 && sumOf('actualCents') === piece('spent') && sumOf('committedCents') === piece('committed') && sumOf('remainingCents') === piece('remaining');
  const cats = categoriesOk ? categories : [];
  const signed = extra?.history?.find((h) => h.event === 'signed') ?? null;
  const drift: MoneyDrift | null = signed ? {
    signedAsOf: signed.asOf, signedProfitCents: base.contractCents - signed.eacCents, currentProfitCents: base.profitCents,
    drivers: (extra?.history ?? []).flatMap((h) => h.drivers ?? []).map((d) => ({ label: d.reason, category: d.category, deltaCents: d.deltaCents, evidence: evidenceOf(world, d.evidenceId) })),
  } : null;
  const driftOk = !!drift && drift.signedProfitCents - drift.drivers.reduce((n, d) => n + d.deltaCents, 0) === drift.currentProfitCents;
  const recoverySamples = !completed && base.profitCents <= 0 ? extra?.recovery ?? [] : [];
  const recovery: MoneyRecovery | null = recoverySamples.length ? {
    options: recoverySamples.map((r) => ({ id: r.id, title: r.title, detail: r.detail, deltaCents: r.deltaCents, needs: r.needs, evidence: evidenceOf(world, r.evidenceId) })),
    profitIfAllCents: base.profitCents + recoverySamples.reduce((n, r) => n + r.deltaCents, 0),
    profitWithoutCustomerCents: base.profitCents + recoverySamples.filter((r) => r.needs !== 'customer').reduce((n, r) => n + r.deltaCents, 0),
  } : null;
  const bestRecovery = recovery ? [...recovery.options].sort((a, b) => b.deltaCents - a.deltaCents)[0] : null;
  const recOpt = recommendation ? options.find((o) => o.id === recommendation.optionId) ?? null : null;
  const decision: MoneyDecision | null = recommendation && recOpt ? {
    kind: 'switch', optionId: recOpt.id, title: recOpt.title, gainCents: recommendation.gainCents, line: recommendation.line,
    unconfirmed: recOpt.confirmed ? null : moneyStoryCopy.notConfirmed(recOpt.supplier), evidence: recOpt.evidence, caveat: recommendation.caveat,
    primary: recommendation.action, secondary: moneyStoryCopy.keepOrder,
  } : bestRecovery && bestRecovery.needs === 'customer' ? {
    kind: 'recover', optionId: bestRecovery.id, title: bestRecovery.title, gainCents: bestRecovery.deltaCents,
    line: moneyStoryCopy.recoverDecideLine(base.profitCents + bestRecovery.deltaCents), unconfirmed: moneyStoryCopy.customerNotAgreed,
    evidence: bestRecovery.evidence, caveat: null, primary: moneyStoryCopy.draftChangeOrder, secondary: moneyStoryCopy.notNow,
  } : null;

  const losing = base.profitCents <= 0 && !completed;
  const remainingCents = piece('remaining');
  const topRemaining = [...cats].sort((a, b) => b.remainingCents - a.remainingCents)[0] ?? null;
  const beats: Beat[] = [
    { id: 'job', chapter: 'job', line: moneyStoryCopy.worth({ contractCents: base.contractCents, profitCents: base.profitCents, completed }), support: moneyStoryCopy.progress({ lifecycle: project.lifecycle, percent: project.lifecycle === 'upcoming' ? null : project.progressPercent ?? null }) },
  ];
  if (losing) {
    // A losing job has a different story: how it got here, what can't change, what still can, and the ways back.
    if (drift && driftOk && drift.drivers.length) {
      beats.push({ id: 'drift', chapter: 'drift', line: moneyStoryCopy.driftLine(drift.signedProfitCents), support: moneyStoryCopy.driftSupport(drift.drivers.length, drift.drivers.reduce((n, d) => n + d.deltaCents, 0)) });
    }
    beats.push({ id: 'control', chapter: 'control', line: moneyStoryCopy.controlLine(piece('spent') + piece('committed')), support: moneyStoryCopy.controlSupport(remainingCents) });
    if (recovery) {
      beats.push({
        id: 'recover', chapter: 'recover', line: moneyStoryCopy.recoverLine(recovery.options.length, recovery.profitIfAllCents),
        support: recovery.options.some((o) => o.needs === 'customer') ? moneyStoryCopy.recoverWithout(recovery.profitWithoutCustomerCents) : undefined,
        caveat: base.floorCents !== null && recovery.profitIfAllCents < base.floorCents ? moneyStoryCopy.recoverFloor(base.floorCents) : undefined,
      });
    }
  } else {
    beats.push(
      {
        id: 'split', chapter: 'split', line: moneyStoryCopy.costs({ costCents, contractCents: base.contractCents, completed }),
        support: base.profitCents > 0 ? moneyCopy.slice('profit', base.profitCents, slicePeople) : moneyCopy.note({ ...facts, step: 'baseline', profitCents: base.profitCents, waitCents: 0, extraCents: 0, idleAfterSwitchCents: 0, waitProfitCents: null }),
      },
      {
        id: 'profit', chapter: 'profit', line: moneyCopy.headline({ ...facts, step: 'baseline', profitCents: base.profitCents }),
        ...(floor ? { support: problem ? `${floor.text} ${moneyStoryCopy.atRisk(lowerFirst(materialName(problem.material)), problem.costCents)}` : floor.text } : {}),
        caveat: moneyCopy.caveat({ ...facts, step: 'baseline', profitCents: base.profitCents }),
      },
    );
    if (problem) {
      beats.push({
        id: 'problem', chapter: 'problem', line: problem.headline, support: problem.costLine.text,
        caveat: moneyCopy.caveat({ ...facts, step: 'delay', profitCents: problem.profitAfterCents, waitDayIso: problem.needIso, tz }),
      });
    }
    for (const o of options) beats.push({ id: `option:${o.id}`, chapter: 'option', optionId: o.id, line: o.line, support: o.detail, caveat: o.floorLine ?? undefined });
    if (!problem && !completed && topRemaining && remainingCents > 0) {
      beats.push({
        id: 'watch', chapter: 'watch', line: moneyStoryCopy.watch(remainingCents, topRemaining.word, topRemaining.remainingCents), support: moneyStoryCopy.watchSupport,
        ...(drift && driftOk && drift.signedProfitCents !== drift.currentProfitCents ? { caveat: moneyStoryCopy.signedDiff(drift.currentProfitCents - drift.signedProfitCents) } : {}),
      });
    }
  }
  if (decision && !completed) beats.push({ id: 'decide', chapter: 'decide', line: decision.line, ...(decision.caveat ? { support: decision.caveat } : {}) });
  const answers: Partial<Record<CostCategory, Beat>> = Object.fromEntries(cats.filter((c) => c.totalCents > 0).map((c) => [c.category, {
    id: `answer:${c.category}` as BeatId, chapter: 'answer' as const, category: c.category,
    line: moneyStoryCopy.answerLine(c.word, c.actualCents, c.committedCents),
    ...(c.lines[0] ? { support: moneyStoryCopy.answerTop(c.lines[0].label, c.lines[0].cents) } : {}),
    caveat: moneyStoryCopy.answerLeft(c.word, c.remainingCents),
  }]));

  const amounts = new Set<number>([
    base.contractCents, costCents, base.profitCents, Math.abs(base.profitCents), ...pieces.map((p) => p.cents),
    ...(base.floorCents !== null ? [base.floorCents, Math.abs(base.profitCents - base.floorCents)] : []),
  ]);
  if (problem) [problem.costCents, problem.profitAfterCents, problem.rateCents, problem.rateCents * problem.hours, Math.abs(problem.profitAfterCents - (base.floorCents ?? 0))].forEach((n) => amounts.add(n));
  for (const o of options) {
    [o.profitCents, o.idleCents, Math.abs(o.priceDeltaCents), o.split.committed, ...(base.floorCents !== null ? [Math.abs(o.profitCents - base.floorCents)] : [])].forEach((n) => amounts.add(n));
  }
  if (recommendation) amounts.add(recommendation.gainCents);
  for (const c of cats) [c.actualCents, c.committedCents, c.remainingCents, c.totalCents, ...c.lines.map((l) => l.cents)].forEach((n) => amounts.add(n));
  amounts.add(piece('spent') + piece('committed'));
  if (drift && driftOk) {
    [drift.signedProfitCents, Math.abs(drift.signedProfitCents), Math.abs(drift.currentProfitCents), Math.abs(drift.currentProfitCents - drift.signedProfitCents),
      drift.drivers.reduce((n, d) => n + d.deltaCents, 0), ...drift.drivers.map((d) => Math.abs(d.deltaCents))].forEach((n) => amounts.add(n));
    if (base.floorCents !== null) amounts.add(Math.abs(drift.signedProfitCents - base.floorCents));
  }
  if (recovery) {
    [Math.abs(recovery.profitIfAllCents), Math.abs(recovery.profitWithoutCustomerCents), ...recovery.options.map((o) => o.deltaCents)].forEach((n) => amounts.add(n));
    let run = base.profitCents;
    for (const o of [...recovery.options].sort((a, b) => a.deltaCents - b.deltaCents)) { run += o.deltaCents; amounts.add(Math.abs(run)); }
  }
  if (decision) { amounts.add(decision.gainCents); if (decision.kind === 'recover') amounts.add(Math.abs(base.profitCents + decision.gainCents)); }

  return {
    projectId, name: project.name, trade: (project as { type?: string }).type ?? '', lifecycle: project.lifecycle, completed,
    progressPercent: project.lifecycle === 'upcoming' ? null : project.progressPercent ?? null,
    photoAssetId: (project as { heroAssetId?: string }).heroAssetId ?? null, demo: (world as { mode?: string }).mode !== 'production', tz,
    asOf: (budget as { asOf?: string }).asOf ?? null,
    contractCents: base.contractCents, costCents, profitCents: base.profitCents, floorCents: base.floorCents,
    headroomCents: base.floorCents === null ? null : base.profitCents - base.floorCents, marginPercent: base.marginPercent,
    pieces, situation, problem, options, recommendation, categories: cats, drift: drift && driftOk ? drift : null, recovery, decision, answers,
    beats, amounts: [...amounts].sort((a, b) => a - b),
  };
}

/** Plain, sortable words for the lab (never shown to owners). */
export const SITUATION_LABEL: Record<Situation, string> = {
  ahead: 'Well ahead', healthy: 'Healthy', tight: 'Close to the minimum', 'below-target': 'Below the minimum',
  'cost-pressure': 'Unexpected cost', 'at-risk': 'At risk', losing: 'Losing money', finished: 'Finished', 'finished-loss': 'Finished at a loss',
};

/** The story's money in dollars-and-cents order, for the gate and tests. */
export const usdOf = (cents: number) => usd(cents);
