/**
 * Re-score a saved live Tim run with the CURRENT router/scorer — free (no model call). Use after a router fix so
 * the benchmark keeps matching what the canvas really shows. Never edits labels; prints old vs new per answer.
 *
 *   npx tsx dev/visual-benchmark/rescore.ts results/tim-2026-12-01.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BusinessWorld } from '@/components/service-hub/business/businessWorld';
import { isHoldout, outcomeOf, scoreOutcome, stateFor, type QuestionSet, type ToolCall } from './benchmark';

const here = join(process.cwd(), 'dev', 'visual-benchmark');
const file = join(here, process.argv[2] ?? '');
const set = JSON.parse(readFileSync(join(here, 'questions.json'), 'utf8')) as QuestionSet;
const world = JSON.parse(readFileSync(join(process.cwd(), 'dev', 'magic-canvas-demo', 'demo_world.json'), 'utf8')) as BusinessWorld;
const run = JSON.parse(readFileSync(file, 'utf8')) as { summary: Record<string, unknown>; results: Array<{ id: string; calls: ToolCall[]; pass: boolean; safety: string[] }> };

const byId = new Map(set.questions.map((q) => [q.id, q]));
const rescored = run.results.map((r) => {
  const q = byId.get(r.id);
  if (!q) throw new Error(`unknown question ${r.id}`);
  const s = scoreOutcome(q, outcomeOf(world, r.calls, stateFor(q)));
  if (s.pass !== r.pass || s.safety.join() !== r.safety.join()) console.log(`${r.id}: pass ${r.pass}→${s.pass} safety [${r.safety}]→[${s.safety}] final ${JSON.stringify(s.finalLabel)}`);
  return { ...r, holdout: isHoldout(set, q), pass: s.pass, intentOk: s.intentOk, focusOk: s.focusOk, safety: s.safety, final: s.finalLabel };
});
const rate = (f: (x: (typeof rescored)[number]) => boolean) => +(rescored.filter(f).length / rescored.length).toFixed(3);
const summary = { ...run.summary, rescoredWith: 'current guidedRoute + benchmark.ts', pass: rate((x) => x.pass), intent: rate((x) => x.intentOk), focus: rate((x) => x.focusOk), safetyFailureRate: rate((x) => x.safety.length > 0) };
writeFileSync(file.replace(/\.json$/, '.rescored.json'), `${JSON.stringify({ summary, results: rescored }, null, 2)}\n`);
console.log(JSON.stringify({ pass: summary.pass, intent: summary.intent, focus: summary.focus, safetyFailureRate: summary.safetyFailureRate }));
