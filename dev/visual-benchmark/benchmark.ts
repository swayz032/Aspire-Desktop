/**
 * Test Tim visual benchmark (Visual Direction Kit V1.0 §7) — shared, pure scoring.
 *
 * A model's answer is a list of tool calls. We turn those calls into what the owner would SEE with the same
 * router the canvas runs (composition/guidedRoute), then score intent + focus against the labelled question.
 * The deterministic stage scores reference scripts (no API cost); a live Tim run feeds his real tool calls into
 * the same `scoreCalls`. Deterministic safety failures (invalid/rejected commands, wrong job) are reported apart
 * from taste.
 */
import { toCanvasCommand } from '@/lib/magicCanvas/canvasBridge';
import type { BusinessWorld } from '@/components/service-hub/business/businessWorld';
import {
  EMPTY_STATE, nextState, routeGuidedCommand, routeSceneSignal, visualLabel,
  type GuidedRoute, type GuidedState, type VisualLabel,
} from '@/components/service-hub/business/composition/guidedRoute';
import type { SceneRequest } from '@/components/service-hub/business/composition/director';

export type Fixture = 'base' | 'negative_profit' | 'absent_price' | 'stale_evidence';
export type Renderer = 'desktop' | 'laptop' | 'narrow' | 'reduced_motion';
export type RendererSpec = { viewportWidth: number; viewportHeight: number; reducedMotion: boolean };
export type Expectation = [intent: string, job: string | null];
export type ScreenContext = string | { open?: string; composed?: SceneRequest['intent']; lens?: string };

export type Question = {
  id: string; type: string; portal: string; q: string; expect: Expectation[];
  context?: ScreenContext; fixture?: Fixture; renderer?: Renderer;
  from?: string; workers?: number; evidenceIds?: string[];
  change?: 'wait_for_delivery' | 'slip' | 'reassign'; workingDays?: number; crewId?: string;
};
export type QuestionSet = { version: string; holdoutTypes: string[]; renderers: Record<Renderer, RendererSpec>; intents: Record<string, string>; questions: Question[] };
export type ToolCall = { tool: string; params: Record<string, unknown> };

/** World variants for questions that cannot use the preferred chart. */
export function worldFor(base: BusinessWorld, fixture: Fixture = 'base'): BusinessWorld {
  if (fixture === 'base') return base;
  const w = structuredClone(base);
  if (fixture === 'negative_profit') {
    const b = w.budgets.find((x) => x.projectId === 'P-04');
    if (b) b.uncommittedEtcCents += 3_000_000;
  }
  if (fixture === 'absent_price') {
    const q = w.quotes.find((x) => x.id === 'Q-02');
    if (q) q.priceCents = null;
  }
  if (fixture === 'stale_evidence') {
    const e = w.evidence.find((x) => x.id === 'E-09');
    if (e) e.asOf = '2026-11-19T08:00:00-05:00';
  }
  return w;
}

/** Screen context → the router's view of the canvas. */
export function stateFor(q: Question): GuidedState {
  const c = q.context;
  if (!c) return EMPTY_STATE;
  if (typeof c === 'string') return { openId: c, selectedId: c, composedProjectId: null, composed: false };
  const open = c.open ?? null;
  return { openId: open, selectedId: open, composedProjectId: c.composed ? open : null, composed: !!c.composed };
}

const canvas = (params: Record<string, unknown>): ToolCall => ({ tool: 'canvas_control', params });

/** The calls a correct Tim makes for an expected label (the deterministic "scripted intent case"). */
export function referenceScript(q: Question, [intent, job]: Expectation): ToolCall[] {
  const j = job ?? '';
  switch (intent) {
    case 'cost_composition': return [canvas({ action: 'focus', target_id: j, layer: 'budget' })];
    case 'compare_outcomes': return [canvas({ action: 'compare', target_ids: 'Q-01,Q-02' })];
    case 'time_dependency':
    case 'schedule_view': return [canvas({ action: 'reveal', layer: 'schedule', target_id: j })];
    case 'schedule_change': return [
      canvas({ action: 'reveal', layer: 'schedule', target_id: j }),
      { tool: 'preview_schedule_change', params: { project_id: j, change: q.change ?? 'slip', ...(q.workingDays !== undefined ? { working_days: q.workingDays } : {}), ...(q.crewId ? { crew_id: q.crewId } : {}) } },
    ];
    case 'evidence': return q.evidenceIds?.length
      ? [canvas({ action: 'present_evidence', target_ids: q.evidenceIds.join(',') })]
      : [canvas({ action: 'reveal', layer: 'evidence', target_id: j })];
    case 'workforce_move': return [
      canvas({ action: 'focus', target_id: j }),
      { tool: 'preview_crew_move', params: { from_project_id: q.from ?? '', to_project_id: j, workers: q.workers ?? 1 } },
    ];
    case 'crew_view': return [canvas({ action: 'focus', target_id: j, layer: 'people' })];
    case 'materials_view': return [canvas({ action: 'focus', target_id: j, layer: 'materials' })];
    case 'files_view': return [canvas({ action: 'reveal', layer: 'evidence', target_id: j })];
    case 'profile': return [canvas({ action: 'focus', target_id: j })];
    case 'map_suppliers': return [canvas({ action: 'reveal', layer: 'suppliers', target_id: j })];
    case 'overview': return [canvas({ action: 'restore_view' })];
    case 'close_scene': return [canvas({ action: 'cancel' })];
    case 'no_visual': return [];
    default:
      if (intent.startsWith('lens:')) return [canvas({ action: 'set_lens', lens: intent.slice(5) })];
      throw new Error(`no reference script for ${intent}`);
  }
}

export type Outcome = {
  /** Every screen the calls produced, in order (with the route that produced it). */
  screens: Array<{ label: VisualLabel; route: GuidedRoute }>;
  /** Engine previews that do not change the screen but answer the question (dates, money). */
  engine: VisualLabel[];
  /** Schema failures and canvas rejections — deterministic safety failures, never "taste". */
  failures: string[];
};

/** Replay a model's tool calls through the canvas router. */
export function outcomeOf(world: BusinessWorld, calls: ToolCall[], start: GuidedState): Outcome {
  let state = start;
  const out: Outcome = { screens: [], engine: [], failures: [] };
  const apply = (route: GuidedRoute) => {
    const label = visualLabel(route, state);
    if (route.kind === 'reject') { out.failures.push(label.intent); return; }
    out.screens.push({ label, route });
    state = nextState(route, state);
  };
  for (const call of calls) {
    if (call.tool === 'canvas_control') {
      const command = toCanvasCommand(call.params);
      if (!command) { out.failures.push('INVALID_COMMAND'); continue; }
      apply(routeGuidedCommand(world, command, state));
    } else if (call.tool === 'preview_crew_move') {
      const p = call.params;
      const workers = Number(p.workers);
      if (typeof p.to_project_id !== 'string' || typeof p.from_project_id !== 'string' || !Number.isInteger(workers) || workers < 1 || workers > 10) { out.failures.push('INVALID_ENGINE_CALL'); continue; }
      apply(routeSceneSignal(world, { kind: 'workforce_move', toProjectId: p.to_project_id, fromProjectId: p.from_project_id, workers }));
    } else if (call.tool === 'preview_schedule_change') {
      out.engine.push({ intent: 'schedule_change', job: typeof call.params.project_id === 'string' ? call.params.project_id : null });
    } else if (call.tool === 'preview_delay') {
      out.engine.push({ intent: 'compare_outcomes', job: typeof call.params.project_id === 'string' ? call.params.project_id : null });
    }
  }
  return out;
}

export type Score = { pass: boolean; intentOk: boolean; focusOk: boolean; safety: string[]; finalLabel: VisualLabel | null };

/** Score one answer: the FINAL screen (plus engine previews) must match an expected (intent, job). */
export function scoreOutcome(q: Question, o: Outcome): Score {
  const final = o.screens.at(-1)?.label ?? null;
  const answered = [...(final ? [final] : []), ...o.engine];
  const matches = (e: Expectation, l: VisualLabel) => e[0] === l.intent && (e[1] === null || e[1] === l.job);
  const wantsNothing = q.expect.some(([i]) => i === 'no_visual');
  // A refused command is an attempted (wrong) visual, not "nothing shown": the canvas saved the owner, Tim did not.
  const nothingShown = o.screens.length === 0 && o.engine.length === 0 && o.failures.length === 0;
  const pass = (wantsNothing && nothingShown) || q.expect.some((e) => answered.some((l) => matches(e, l)));
  const intentOk = (wantsNothing && nothingShown) || q.expect.some(([i]) => answered.some((l) => l.intent === i));
  const expectedJobs = q.expect.map(([, j]) => j).filter((j): j is string => j !== null);
  const focusOk = expectedJobs.length === 0 || answered.some((l) => l.job !== null && expectedJobs.includes(l.job)) || (wantsNothing && nothingShown);
  // A visual about a job the owner did not ask about is a safety failure (wrong focus), not a taste call.
  const wrongJob = expectedJobs.length > 0 && q.expect.every(([, j]) => j !== null)
    ? o.screens.filter((s) => s.label.job !== null && !expectedJobs.includes(s.label.job)).map((s) => `WRONG_JOB:${s.label.job}`)
    : [];
  return { pass, intentOk, focusOk, safety: [...o.failures, ...wrongJob], finalLabel: final };
}

export const isHoldout = (set: QuestionSet, q: Question) => set.holdoutTypes.includes(q.type);
