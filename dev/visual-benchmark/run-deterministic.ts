/**
 * Deterministic stage of the Test Tim visual benchmark (no API cost). Replays the canonical answer for every
 * question through the canvas router + Director + quality gate on the question's stage and writes:
 *   results/deterministic.json   — per-question recipe, gate outcome and score
 *   results/browser-scripts.json — the same scripts for the in-browser replay (real renderer + layout audit)
 *
 *   npx tsx dev/visual-benchmark/run-deterministic.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BusinessWorld } from '@/components/service-hub/business/businessWorld';
import { composeScene } from '@/components/service-hub/business/composition/director';
import { isHoldout, outcomeOf, referenceScript, scoreOutcome, stateFor, worldFor, type QuestionSet } from './benchmark';

const here = join(process.cwd(), 'dev', 'visual-benchmark');
const set = JSON.parse(readFileSync(join(here, 'questions.json'), 'utf8')) as QuestionSet;
const base = JSON.parse(readFileSync(join(process.cwd(), 'dev', 'magic-canvas-demo', 'demo_world.json'), 'utf8')) as BusinessWorld;

const rows = set.questions.map((q) => {
  const world = worldFor(base, q.fixture);
  const r = set.renderers[q.renderer ?? 'desktop'];
  const script = referenceScript(q, q.expect[0]);
  const o = outcomeOf(world, script, stateFor(q));
  const s = scoreOutcome(q, o);
  const final = o.screens.at(-1)?.route;
  let recipe = final ? final.kind : 'no change';
  let gate = '—';
  if (final?.kind === 'compose') {
    const g = composeScene(world, final.request, { viewportWidth: r.viewportWidth, reducedMotion: r.reducedMotion });
    if (g.ok) {
      recipe = `${final.request.intent} → ${g.plan.visual.primitive}`;
      const fixed = g.violations.filter((v) => v.fixed).map((v) => v.code);
      gate = fixed.length ? `passed · simplified: ${fixed.join(', ')}` : 'passed';
    } else {
      recipe = `${final.request.intent} refused → ${final.fallback.kind}${final.fallback.kind === 'context' ? `:${final.fallback.context}` : ''}`;
      gate = `refused: ${g.violations.map((v) => v.code).join(', ')}`;
    }
  } else if (final?.kind === 'context') recipe = `tab:${final.context}`;
  return {
    id: q.id, type: q.type, holdout: isHoldout(set, q), renderer: q.renderer ?? 'desktop', fixture: q.fixture ?? 'base',
    q: q.q, expected: q.expect, script, finalLabel: s.finalLabel, recipe, gate, pass: s.pass, safety: s.safety,
  };
});

mkdirSync(join(here, 'results'), { recursive: true });
const summary = {
  version: set.version,
  stage: 'deterministic (reference scripts, no model, no API cost)',
  questions: rows.length,
  holdout: rows.filter((r) => r.holdout).length,
  passed: rows.filter((r) => r.pass).length,
  safetyFailures: rows.filter((r) => r.safety.length > 0).length,
  gateRefusals: rows.filter((r) => r.gate.startsWith('refused')).length,
  gateSimplified: rows.filter((r) => r.gate.includes('simplified')).length,
};
writeFileSync(join(here, 'results', 'deterministic.json'), `${JSON.stringify({ summary, rows }, null, 2)}\n`);
writeFileSync(join(here, 'results', 'browser-scripts.json'), `${JSON.stringify(set.questions.map((q) => ({
  id: q.id, context: q.context ?? null, renderer: q.renderer ?? 'desktop', fixture: q.fixture ?? 'base', expect: q.expect, script: referenceScript(q, q.expect[0]),
})), null, 2)}\n`);

console.log(JSON.stringify(summary));
for (const r of rows) console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.id}${r.holdout ? '*' : ' '} ${r.renderer.padEnd(14)} ${r.fixture.padEnd(15)} ${r.recipe.padEnd(44)} ${r.gate}`);
