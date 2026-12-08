/**
 * LIVE stage of the Test Tim visual benchmark — Tim's real model (ElevenLabs, GPT-5.4 mini, unchanged) answers each
 * unseen question; his tool calls are scored with the same router the canvas runs (benchmark.ts).
 *
 * BILLED: ElevenLabs bills agent test runs as agent usage (measured 2026-11-30: ~44 credits per run). Therefore:
 *   - default is a DRY RUN (prints the plan and the estimate, makes no API call);
 *   - a live run requires dev/visual-benchmark/tim-run.approval.json written after founder approval
 *     ({ "approvedBy", "approvedAt", "maxCredits", "scope": "dev" | "all", "repeat" }) AND the --live flag;
 *   - the run stops before any batch that would exceed maxCredits; temporary tests are deleted afterwards.
 * Stronger-model comparisons are a separate, separately-approved step (kit §7); this runner only measures Tim.
 * The ElevenLabs key is read from the gitignored lab .env and never printed.
 *
 *   npx tsx dev/visual-benchmark/run-tim.ts            # dry run
 *   npx tsx dev/visual-benchmark/run-tim.ts --live     # only with the approval file
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { BusinessWorld } from '@/components/service-hub/business/businessWorld';
import { isHoldout, outcomeOf, referenceScript, scoreOutcome, stateFor, type Question, type QuestionSet, type ToolCall } from './benchmark';

const ROOT = process.cwd();
const HERE = join(ROOT, 'dev', 'visual-benchmark');
const LAB = join(ROOT, 'dev', 'test-tim-lab');
// The agent ID comes from the lab's provider-state.json (written by provision.mjs), so a re-provision on another
// ElevenLabs account needs no code change.
const AGENT = (JSON.parse(readFileSync(join(LAB, 'provider-state.json'), 'utf8')) as { agentId: string }).agentId;
// Measured from the API, never guessed: benchmark run 2026-11-30 = 60 runs / 2,834 credits (47.2 each); after the v2
// prompt (+1.4k chars, cold cache) = 11 runs / 725 credits (65.9 each). The pre-run estimate uses the latest figure and
// every batch re-estimates from what THIS run has actually been billed so far.
const MEASURED_CREDITS_PER_RUN = 65.9;
const BATCH = 10;

type Approval = { approvedBy: string; approvedAt: string; maxCredits: number; scope: 'dev' | 'all'; repeat: number };

const set = JSON.parse(readFileSync(join(HERE, 'questions.json'), 'utf8')) as QuestionSet;
const world = JSON.parse(readFileSync(join(ROOT, 'dev', 'magic-canvas-demo', 'demo_world.json'), 'utf8')) as BusinessWorld;
const live = process.argv.includes('--live');
const approvalPath = join(HERE, 'tim-run.approval.json');
const approval: Approval | null = existsSync(approvalPath) ? JSON.parse(readFileSync(approvalPath, 'utf8')) as Approval : null;
const scope = approval?.scope ?? 'dev';
const repeat = Math.max(1, Math.min(5, approval?.repeat ?? 1));
// --ids=VB-004,VB-005 runs only those (cheap targeted re-checks); holdout questions are never run unless scope is "all".
const onlyIds = process.argv.find((a) => a.startsWith('--ids='))?.slice(6).split(',').map((s) => s.trim()).filter(Boolean) ?? null;
const label = process.argv.find((a) => a.startsWith('--label='))?.slice(8) ?? (onlyIds ? 'targeted' : 'full');
const questions = set.questions.filter((q) => (scope === 'all' || !isHoldout(set, q)) && (!onlyIds || onlyIds.includes(q.id)));
const estimate = Math.ceil(questions.length * repeat * MEASURED_CREDITS_PER_RUN);

console.log(JSON.stringify({ mode: live ? 'LIVE' : 'dry-run', scope, repeat, questions: questions.length, holdoutExcluded: scope === 'dev' ? set.questions.length - questions.length : 0, estimatedCredits: estimate, approval: approval ? { by: approval.approvedBy, at: approval.approvedAt, maxCredits: approval.maxCredits } : null }));
if (!live) process.exit(0);
if (!approval) { console.error('Refusing: no tim-run.approval.json — live runs are billed and need founder approval.'); process.exit(2); }
if (estimate > approval.maxCredits) { console.error(`Refusing: estimate ${estimate} credits exceeds the approved cap ${approval.maxCredits}.`); process.exit(2); }
main(approval).catch((err: unknown) => { console.error(String(err)); process.exit(1); });

async function main(approval: Approval): Promise<void> {
const key = readFileSync(join(LAB, '.env'), 'utf8').split(/\r?\n/).find((l) => l.startsWith('ELEVENLABS_API_KEY='))?.slice(19).trim();
if (!key) { console.error('Refusing: Test Tim key missing from the lab .env.'); process.exit(2); }
const api = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  const r = await fetch(`https://api.elevenlabs.io${path}`, { method, headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]} -> ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
  return j as T;
};

type Turn = { role: 'user' | 'agent'; message: string; time_in_call_secs: number; tool_calls?: unknown[]; tool_results?: unknown[] };
type SavedTest = { chat_history: Turn[]; tool_call_parameters: { referenced_tool: { id: string; type: string } } } & Record<string, unknown>;
type Run = { test_id: string; status: string; agent_responses?: Array<{ tool_calls?: Array<{ tool_name: string; params_as_json: string }> }>; credits_used?: number; charging?: { llm_price?: number; llm_usage?: { initiated_generation?: { model_usage?: Record<string, { input?: { tokens?: number }; input_cache_read?: { tokens?: number }; output_total?: { tokens?: number } }> } } } };

/** What the owner is looking at, as Tim would read it from get_canvas_context. */
function screenOf(q: Question) {
  const s = stateFor(q);
  const lens = typeof q.context === 'object' && q.context?.lens ? q.context.lens : 'jobs';
  return { status: 'ok', view: s.composed ? 'composed_scene' : s.openId ? 'project' : '3d_map', lens, subjectId: s.openId, projectDetail: s.openId && !s.composed ? 'overview' : null, scene: s.composed && typeof q.context === 'object' ? { intent: q.context.composed, subjectId: s.openId } : null };
}

function historyFor(q: Question, greeting: Turn): Turn[] {
  const ctx = JSON.stringify(screenOf(q));
  return [
    greeting,
    { role: 'agent', message: '', time_in_call_secs: 2,
      tool_calls: [{ type: 'client', request_id: `ctx-${q.id}`, tool_name: 'get_canvas_context', params_as_json: '{}', tool_has_been_called: true }],
      tool_results: [{ type: 'client', request_id: `ctx-${q.id}`, tool_name: 'get_canvas_context', result_value: ctx, is_error: false, tool_has_been_called: true }] },
    { role: 'user', message: q.q, time_in_call_secs: 5 },
  ];
}

const created: string[] = [];
const results: Array<Record<string, unknown>> = [];
let credits = 0; let usd = 0; const tokens = { input: 0, cached: 0, output: 0 };
try {
  const canvasTests = JSON.parse(readFileSync(join(LAB, 'canvas-tests.json'), 'utf8')) as Record<string, string>;
  const template = await api<SavedTest>('GET', `/v1/convai/agent-testing/${Object.values(canvasTests)[0]}`);
  const greeting = { ...template.chat_history[0], time_in_call_secs: 0 };
  const testIds = new Map<string, Question>();
  for (const q of questions) {
    const { id: _id, access_info: _a, latest_version_id: _v, ...body } = template as Record<string, unknown>;
    const t = await api<{ id: string }>('POST', '/v1/convai/agent-testing/create', {
      ...body, name: `VB benchmark · ${q.id}`, chat_history: historyFor(q, greeting as Turn),
      tool_call_parameters: { ...template.tool_call_parameters, parameters: [] }, check_any_tool_matches: true,
    });
    created.push(t.id); testIds.set(t.id, q);
  }
  const ids = [...testIds.keys()];
  for (let i = 0; i < ids.length; i += BATCH) {
    const batch = ids.slice(i, i + BATCH);
    const perRun = results.length > 0 ? Math.max(credits / results.length, 1) : MEASURED_CREDITS_PER_RUN;
    if (credits + batch.length * repeat * perRun > approval.maxCredits) { console.error(`Stopping before batch ${i / BATCH + 1}: the approved cap would be exceeded (${credits} billed, ~${Math.round(perRun)}/run).`); break; }
    const inv = await api<{ id: string; test_runs?: Run[] }>('POST', `/v1/convai/agents/${AGENT}/run-tests`, { name: `VB benchmark ${i / BATCH + 1}`, tests: batch.map((test_id) => ({ test_id })), repeat_count: repeat });
    let runs = inv.test_runs ?? [];
    for (let k = 0; k < 120 && runs.some((r) => r.status === 'pending' || r.status === 'running'); k += 1) {
      await new Promise((r) => setTimeout(r, 3000));
      runs = (await api<{ test_runs?: Run[] }>('GET', `/v1/convai/test-invocations/${inv.id}`)).test_runs ?? runs;
    }
    for (const r of runs) {
      const q = testIds.get(r.test_id);
      if (!q) continue;
      const calls: ToolCall[] = (r.agent_responses ?? []).flatMap((m) => (m.tool_calls ?? []).map((c) => {
        let params: Record<string, unknown> = {};
        try { params = JSON.parse(c.params_as_json) as Record<string, unknown>; } catch { /* scored as invalid below */ }
        return { tool: c.tool_name, params };
      }));
      const o = outcomeOf(world, calls, stateFor(q));
      const s = scoreOutcome(q, o);
      // "On track": Tim's screens are the opening steps of an acceptable reference answer (e.g. focus before a crew move).
      const onTrack = s.pass || q.expect.some((e) => {
        const ref = outcomeOf(world, referenceScript(q, e), stateFor(q)).screens.map((x) => `${x.label.intent}:${x.label.job}`);
        const got = o.screens.map((x) => `${x.label.intent}:${x.label.job}`);
        return got.length > 0 && got.length < ref.length && got.every((g, n) => g === ref[n]);
      });
      credits += r.credits_used ?? 0; usd += r.charging?.llm_price ?? 0;
      for (const u of Object.values(r.charging?.llm_usage?.initiated_generation?.model_usage ?? {})) {
        tokens.input += u.input?.tokens ?? 0; tokens.cached += u.input_cache_read?.tokens ?? 0; tokens.output += u.output_total?.tokens ?? 0;
      }
      results.push({ id: q.id, type: q.type, holdout: isHoldout(set, q), q: q.q, expected: q.expect, calls, final: s.finalLabel, pass: s.pass, onTrack, intentOk: s.intentOk, focusOk: s.focusOk, safety: s.safety, credits: r.credits_used ?? null });
    }
  }
} finally {
  for (const id of created) { try { await api('DELETE', `/v1/convai/agent-testing/${id}`); } catch { /* reported below */ } }
}

const rate = (f: (r: Record<string, unknown>) => boolean, rows = results) => (rows.length ? +(rows.filter(f).length / rows.length).toFixed(3) : null);
const dev = results.filter((r) => !r.holdout); const held = results.filter((r) => r.holdout);
const summary = {
  model: 'Test Tim · ElevenLabs GPT-5.4 mini (unchanged)', scope, repeat, answers: results.length,
  pass: rate((r) => r.pass === true), passDev: rate((r) => r.pass === true, dev), passHoldout: rate((r) => r.pass === true, held),
  onTrack: rate((r) => r.onTrack === true), intent: rate((r) => r.intentOk === true), focus: rate((r) => r.focusOk === true),
  safetyFailureRate: rate((r) => (r.safety as string[]).length > 0),
  billed: { credits, llmUsd: +usd.toFixed(4), cacheReadShare: tokens.input + tokens.cached ? +(tokens.cached / (tokens.input + tokens.cached)).toFixed(3) : null, tokens },
  testsDeleted: created.length,
};
mkdirSync(join(HERE, 'results'), { recursive: true });
const out = join(HERE, 'results', `tim-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}-${label}.json`);
writeFileSync(out, `${JSON.stringify({ summary, results }, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 1));
console.log(`results → ${out}`);
}
