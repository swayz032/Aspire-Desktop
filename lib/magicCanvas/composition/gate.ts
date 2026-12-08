/**
 * Pre-render quality gate (Visual Direction Kit V1.0 §6, hard checks). Rejects plans that cannot be made safe,
 * SIMPLIFIES plans that are merely cluttered (keep the closest approved recipe), and reports every decision.
 * A plan that fails here is never acknowledged as an applied visual. Pure and deterministic.
 */
import type { CandidatePlan, CompositionIntentKind, CompositionPlan, GateResult, GateViolation, PrimitiveId, VisualBlock } from './types';

/** Intent → eligible primary visuals (kit §4). number-table is the universal readable fallback. */
export const ELIGIBLE: Record<CompositionIntentKind, readonly PrimitiveId[]> = {
  cost_composition: ['proportion-donut', 'number-table'],
  compare_outcomes: ['compare-pair', 'number-table'],
  // A delay story can be told as dates (timeline) or as cause and effect (cause-chain) — same facts, one at a time.
  time_dependency: ['timeline-track', 'cause-chain', 'number-table'],
  evidence: ['evidence-list', 'number-table'],
  workforce_move: ['compare-pair', 'number-table'],
  crew_roster: ['evidence-list', 'number-table'],
  project_history: ['image-compare', 'number-table'],
};

export const LIMITS = {
  headlineLines: 2,
  headlineChars: 44,
  eyebrowChars: 42,
  evidenceItems: 4,
  timelinePoints: 5,
  causeSteps: 5,
  compareOptions: 3,
  crewGlyphs: 12,
  narrowWidth: 760,
} as const;

/** Whole dollars with a true minus sign for losses (matches the Director's copy). */
const usd = (cents: number) => `${cents < 0 ? '−' : ''}${(Math.abs(cents) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}`;

/** VD-02: a proportional chart is only truthful when parts are non-negative and add up exactly to the total. */
function donutIsTruthful(v: Extract<VisualBlock, { primitive: 'proportion-donut' }>): boolean {
  return v.totalCents > 0 && v.slices.length > 0 && v.slices.every((s) => Number.isSafeInteger(s.cents) && s.cents >= 0)
    && v.slices.reduce((n, s) => n + s.cents, 0) === v.totalCents;
}

function toTable(v: VisualBlock, caption: string): VisualBlock {
  // The owner sees what the rows ARE (the donut's own caption), not why the chart engine stepped aside.
  if (v.primitive === 'proportion-donut') return { primitive: 'number-table', caption: v.slices.reduce((n, s) => n + s.cents, 0) === v.totalCents ? (v.caption ?? caption) : '', rows: v.slices.map((s) => ({ label: s.label, value: usd(s.cents) })) };
  if (v.primitive === 'compare-pair') return { primitive: 'number-table', caption: '', rows: v.options.map((o) => ({ label: o.title, value: `${v.unit === 'usd_cents' ? usd(o.value) : `${o.value} working days`} · ${o.detail}` })) };
  return v;
}

export function gatePlan(candidate: CandidatePlan, ctx: { knownIds: ReadonlySet<string>; viewportWidth: number; reducedMotion: boolean }): GateResult {
  const violations: GateViolation[] = [];
  const reject = (code: string, message: string): GateResult => ({ ok: false, plan: null, violations: [...violations, { code, message, fixed: false }] });
  const fix = (code: string, message: string) => violations.push({ code, message, fixed: true });

  // ── Scope: every cited record must exist in the current tenant world (no invented IDs) ──────────────
  for (const id of [candidate.subjectId, ...candidate.refs]) {
    if (!ctx.knownIds.has(id)) return reject('UNKNOWN_REF', `Plan cites ${id}, which is not in the current records.`);
  }
  // ── Copy limits: shorten the plan, never shrink essential text ────────────────────────────────────
  if (candidate.headline.length === 0 || candidate.headline.length > LIMITS.headlineLines) return reject('HEADLINE_LINES', `Headline must be 1–${LIMITS.headlineLines} lines.`);
  const long = candidate.headline.find((l) => l.length > LIMITS.headlineChars);
  if (long) return reject('HEADLINE_LENGTH', `Headline line too long for the stage: "${long}".`);
  if (candidate.eyebrow.length > LIMITS.eyebrowChars) return reject('EYEBROW_LENGTH', 'Eyebrow too long.');
  if (candidate.provenance === 'What-if' && !candidate.caveat) return reject('WHATIF_NEEDS_CAVEAT', 'A what-if must state its conditions.');

  // ── One primary visual, eligible for the intent (VD-05: no bento) ─────────────────────────────────
  const eligible = candidate.visuals.filter((v) => ELIGIBLE[candidate.intent].includes(v.primitive));
  if (eligible.length === 0) return reject('NO_ELIGIBLE_VISUAL', `No approved visual for ${candidate.intent}.`);
  if (candidate.visuals.length > 1) fix('ONE_VISUAL', `Kept 1 of ${candidate.visuals.length} visuals (one primary subject).`);
  if (eligible.length < candidate.visuals.length) fix('INELIGIBLE_VISUAL', 'Dropped visuals not approved for this intent.');
  let visual: VisualBlock = eligible[0];

  // ── One hero number (no duplicate heroes) ──────────────────────────────────────────────────────────
  if (candidate.heroes.length > 1) fix('ONE_HERO', `Kept 1 of ${candidate.heroes.length} hero numbers.`);
  const hero = candidate.heroes[0] ?? null;
  if (hero && hero.kind === 'currency' && !Number.isSafeInteger(hero.cents)) return reject('BAD_AMOUNT', 'Hero amount is not integer cents.');

  // ── Data truth per primitive ──────────────────────────────────────────────────────────────────────
  if (visual.primitive === 'proportion-donut' && !donutIsTruthful(visual)) {
    visual = toTable(visual, 'Amounts don’t form a clean whole, so they’re listed instead of charted.');
    fix('CHART_NOT_TRUTHFUL', 'Parts were negative or did not add up to the total — replaced the chart with a readable table.');
  }
  if (visual.primitive === 'compare-pair') {
    const pair = visual;
    if (pair.options.length < 2 || pair.options.length > LIMITS.compareOptions) return reject('COMPARE_COUNT', 'Compare needs 2–3 options.');
    if (pair.options.some((o) => !Number.isFinite(o.value) || o.value < 0 || o.value > pair.scaleMax || (pair.unit === 'usd_cents' && !Number.isSafeInteger(o.value)))) {
      visual = toTable(pair, 'Outcomes include a loss, so they’re listed instead of drawn on a shared scale.');
      fix('SCALE_NOT_TRUTHFUL', 'An option was negative or beyond the shared scale — replaced the bars with a table.');
    }
  }
  if (visual.primitive === 'timeline-track') {
    if (visual.points.length < 2) return reject('TIMELINE_POINTS', 'A timeline needs at least two dated points.');
    if (visual.points.length > LIMITS.timelinePoints) {
      visual = { ...visual, points: visual.points.slice(0, LIMITS.timelinePoints) };
      fix('TIMELINE_TRIM', `Kept the first ${LIMITS.timelinePoints} points.`);
    }
  }
  if (visual.primitive === 'cause-chain' && (visual.steps.length < 2 || visual.steps.length > LIMITS.causeSteps)) {
    return reject('CAUSE_STEPS', `A cause-and-effect chain needs 2–${LIMITS.causeSteps} steps.`);
  }
  if (visual.primitive === 'image-compare' && (!visual.before.assetId || !visual.after.assetId || visual.before.assetId === visual.after.assetId)) {
    return reject('IMAGE_COMPARE_ASSETS', 'A before/after needs two different images of the same job.');
  }
  if (visual.primitive === 'evidence-list' && visual.items.length > LIMITS.evidenceItems) {
    visual = { ...visual, items: visual.items.slice(0, LIMITS.evidenceItems) };
    fix('EVIDENCE_TRIM', `Kept ${LIMITS.evidenceItems} records; the rest stay available on request.`);
  }

  // ── One accent: at most one highlighted thing in the visual ────────────────────────────────────────
  const onlyFirst = <T,>(items: T[], is: (t: T) => boolean, set: (t: T, on: boolean) => T): [T[], boolean] => {
    let seen = false; let changed = false;
    const out = items.map((t) => { if (!is(t)) return t; if (seen) { changed = true; return set(t, false); } seen = true; return t; });
    return [out, changed];
  };
  if (visual.primitive === 'compare-pair') {
    const [options, changed] = onlyFirst(visual.options, (o) => o.selected, (o, on) => ({ ...o, selected: on }));
    if (changed) { visual = { ...visual, options }; fix('ONE_ACCENT', 'More than one option was highlighted — kept one accent.'); }
  } else if (visual.primitive === 'evidence-list') {
    const [items, changed] = onlyFirst(visual.items, (i) => i.highlighted, (i, on) => ({ ...i, highlighted: on }));
    if (changed) { visual = { ...visual, items }; fix('ONE_ACCENT', 'More than one record was highlighted — kept one accent.'); }
  } else if (visual.primitive === 'timeline-track') {
    const [points, changed] = onlyFirst(visual.points, (p) => p.accent, (p, on) => ({ ...p, accent: on }));
    if (changed) { visual = { ...visual, points }; fix('ONE_ACCENT', 'More than one timeline point was accented — kept one.'); }
  } else if (visual.primitive === 'cause-chain') {
    const [steps, changed] = onlyFirst(visual.steps, (s) => s.accent, (s, on) => ({ ...s, accent: on }));
    if (changed) { visual = { ...visual, steps }; fix('ONE_ACCENT', 'More than one step was accented — kept one.'); }
  } else if (visual.primitive === 'proportion-donut') {
    const [slices, changed] = onlyFirst(visual.slices, (s) => s.tone === 'accent', (s, on) => ({ ...s, tone: on ? ('accent' as const) : ('neutral-1' as const) }));
    if (changed) { visual = { ...visual, slices }; fix('ONE_ACCENT', 'More than one slice used the accent colour — kept one.'); }
  }

  // ── Space: simplify before shrinking ───────────────────────────────────────────────────────────────
  let crewGlyphs = candidate.crewGlyphs;
  if (crewGlyphs !== undefined && (crewGlyphs < 1 || crewGlyphs > LIMITS.crewGlyphs)) { crewGlyphs = undefined; fix('CREW_GLYPHS', 'Crew icons only for 1–12 people; shown as text instead.'); }
  if (ctx.viewportWidth < LIMITS.narrowWidth && visual.primitive === 'timeline-track' && visual.photoAssetId) {
    visual = { ...visual, photoAssetId: undefined };
    fix('NARROW_DROP_PHOTO', 'Narrow screen: dropped the photo to keep the dates readable.');
  }
  // ── Words: a highlight is part of its sentence; an inline hero amount is really in the headline ───────────────
  let context = candidate.context;
  if (context?.highlight && !context.text.includes(context.highlight)) {
    context = { text: context.text };
    fix('CONTEXT_HIGHLIGHT', 'The highlighted words were not in the sentence — showed the sentence plainly.');
  }
  let heroOut = hero;
  const inlineFigure = hero && hero.kind === 'currency' && hero.inline ? usd(Math.abs(hero.cents)) : null;
  if (hero && inlineFigure && !candidate.headline.some((l) => l.includes(inlineFigure))) {
    heroOut = { ...hero, inline: false } as typeof hero;
    fix('HERO_NOT_IN_HEADLINE', 'The amount was not in the headline — showed it on its own line.');
  }
  // ── Motion: one owner; none when reduced motion is on ──────────────────────────────────────────────
  const motion = ctx.reducedMotion ? 'none' : candidate.motion;
  if (ctx.reducedMotion && candidate.motion !== 'none') fix('REDUCED_MOTION', 'Reduced motion: values appear instantly.');

  const { heroes: _h, visuals: _v, context: _c, ...rest } = candidate;
  const plan: CompositionPlan = { ...rest, ...(context ? { context } : {}), hero: heroOut, visual, crewGlyphs, motion };
  return { ok: true, plan, violations };
}
