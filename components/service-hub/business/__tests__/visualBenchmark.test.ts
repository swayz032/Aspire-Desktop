/**
 * Test Tim visual benchmark — DETERMINISTIC stage (Visual Direction Kit V1.0 §7: "local deterministic
 * recipe-selection tests and scripted intent cases, no API cost").
 *
 * For every unseen question: the labelled answers are reachable through real canvas commands, the canonical
 * answer routes to the right recipe, and that recipe renders through the quality gate on the question's stage
 * (or falls back to an approved view) — including fixtures that cannot use the preferred chart.
 */
import set from '../../../../dev/visual-benchmark/questions.json';
import fixture from '../../../../dev/magic-canvas-demo/demo_world.json';
import { isHoldout, outcomeOf, referenceScript, scoreOutcome, stateFor, worldFor, type QuestionSet } from '../../../../dev/visual-benchmark/benchmark';
import type { BusinessWorld } from '../businessWorld';
import { composeScene } from '../composition/director';

const S = set as unknown as QuestionSet;
const base = fixture as unknown as BusinessWorld;

describe('question set (kit §7 shape)', () => {
  it('has 50–100 unique questions with at least 20% held out by question type', () => {
    expect(S.questions.length).toBeGreaterThanOrEqual(50);
    expect(S.questions.length).toBeLessThanOrEqual(100);
    expect(new Set(S.questions.map((q) => q.id)).size).toBe(S.questions.length);
    expect(S.questions.filter((q) => isHoldout(S, q)).length / S.questions.length).toBeGreaterThanOrEqual(0.2);
  });

  it('spans the three portals and the categories the kit requires', () => {
    expect(new Set(S.questions.map((q) => q.portal))).toEqual(new Set(['jobs', 'schedule', 'workforce']));
    for (const t of ['mixed', 'interruption', 'restore', 'negative_profit', 'absent_price', 'stale_evidence', 'renderer', 'out_of_scope']) {
      expect(S.questions.some((q) => q.type === t)).toBe(true);
    }
    expect(new Set(S.questions.map((q) => q.renderer).filter(Boolean))).toEqual(new Set(['laptop', 'narrow', 'reduced_motion']));
    expect(new Set(S.questions.flatMap((q) => q.expect.map(([, j]) => j)).filter(Boolean)).size).toBeGreaterThanOrEqual(5);
  });

  it('only uses labels from its own vocabulary', () => {
    for (const q of S.questions) for (const [intent] of q.expect) expect(Object.keys(S.intents)).toContain(intent);
  });
});

describe.each(S.questions.map((q) => [q.id, q] as const))('%s', (_id, q) => {
  const world = worldFor(base, q.fixture);
  const start = stateFor(q);

  it('every acceptable answer is reachable through real canvas commands and scores as a pass', () => {
    for (const e of q.expect) {
      const o = outcomeOf(world, referenceScript(q, e), start);
      const s = scoreOutcome(q, o);
      expect({ answer: e, failures: o.failures, safety: s.safety, pass: s.pass }).toEqual({ answer: e, failures: [], safety: [], pass: true });
    }
  });

  it('the canonical answer renders through the quality gate on its stage, or falls back to an approved view', () => {
    const r = S.renderers[q.renderer ?? 'desktop'];
    const o = outcomeOf(world, referenceScript(q, q.expect[0]), start);
    for (const { route } of o.screens) {
      if (route.kind !== 'compose') continue;
      const g = composeScene(world, route.request, { viewportWidth: r.viewportWidth, reducedMotion: r.reducedMotion });
      if (!g.ok) {
        // Refused → the canvas shows the route's approved fallback; it must exist (never a blank or a fake scene).
        expect(route.fallback.kind).not.toBe('reject');
        continue;
      }
      const plan = g.plan;
      expect(plan.intent).toBe(route.request.intent);
      expect(plan.subjectId).toBe(route.request.projectId);
      if (r.reducedMotion) expect(plan.motion).toBe('none');
      if (r.viewportWidth < 900 && plan.visual.primitive === 'timeline-track') expect(plan.visual.photoAssetId).toBeUndefined();
      if (q.fixture === 'negative_profit' && plan.intent === 'cost_composition') expect(plan.visual.primitive).toBe('number-table');
      if (q.fixture === 'absent_price') expect(JSON.stringify(plan)).not.toMatch(/\$0\b/);
      if (q.fixture === 'stale_evidence' && plan.intent === 'evidence' && q.evidenceIds?.includes('E-09')) expect(plan.caveat).toMatch(/12 days old/);
    }
  });
});
