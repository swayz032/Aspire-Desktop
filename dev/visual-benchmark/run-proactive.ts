/**
 * Proactive Tim check (spec docs/superpowers/specs/2026-12-01-proactive-tim-design.md §5) — Tim's real model answers
 * scripted moments of a briefing; ElevenLabs' test evaluator judges the reply, and every spoken line is also run
 * through the free plain-English guard (`findJargon`).
 *
 * BILLED: each test run is ElevenLabs agent usage (measured 2026-11-30: ~66 credits per run). Therefore:
 *   - default is a DRY RUN (prints the plan and the estimate, makes no API call);
 *   - a live run needs dev/visual-benchmark/proactive-run.approval.json ({ approvedBy, approvedAt, maxCredits, note })
 *     AND --live; it stops before any batch that would pass maxCredits; temporary tests are deleted afterwards.
 * The ElevenLabs key is read from the gitignored lab .env and never printed.
 *
 *   npx tsx dev/visual-benchmark/run-proactive.ts                          # dry run
 *   npx tsx dev/visual-benchmark/run-proactive.ts --live --only=OPEN-01    # measure one run first
 *   npx tsx dev/visual-benchmark/run-proactive.ts --live --skip=OPEN-01    # the rest
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BusinessWorld } from '@/components/service-hub/business/businessWorld';
import { buildAgenda } from '@/components/service-hub/business/agenda';
import { agendaForTim, briefingLine } from '@/components/service-hub/business/briefing';
import { findJargon } from '@/components/service-hub/business/copy';

const ROOT = process.cwd();
const HERE = join(ROOT, 'dev', 'visual-benchmark');
const LAB = join(ROOT, 'dev', 'test-tim-lab');
const AGENT = (JSON.parse(readFileSync(join(LAB, 'provider-state.json'), 'utf8')) as { agentId: string }).agentId;
const MEASURED_CREDITS_PER_RUN = 65.9;
/** canvas_control's tool ID on the Test Tim agent (from the saved canvas tests; tim-check-tools.mjs keeps it honest). */
const CANVAS_TOOL = { id: 'tool_4701m8rbqqzpfqwtwd3nfxrg8j2q', type: 'client' };

type Turn = { role: 'user' | 'agent'; message: string; time_in_call_secs: number; tool_calls?: unknown[]; tool_results?: unknown[]; platform_event?: string };
type LlmCase = { id: string; kind: 'llm'; what: string; vars: Record<string, string>; history: Turn[]; success: string; good: string; bad: string };
type ToolCase = { id: string; kind: 'tool'; what: string; vars: Record<string, string>; history: Turn[]; params: Array<{ path: string; eval: { type: 'exact' | 'regex'; expected_value?: string; pattern?: string } }> };
type Case = LlmCase | ToolCase;

// ── The demo day, built by the same engine the session route uses ─────────────────────────────────────────────────
const world = JSON.parse(readFileSync(join(LAB, 'demo_world.json'), 'utf8')) as BusinessWorld;
const agenda = buildAgenda(world);
const vars = { briefing_line: briefingLine(agenda, []), agenda: agendaForTim(agenda) };
const calmWorld = structuredClone(world);
calmWorld.orders.forEach((o) => { o.reportedDelivery = o.plannedDelivery; o.status = 'confirmed'; });
calmWorld.schedule.forEach((s) => { if (!s.crewId) { s.crewId = 'C-01'; s.status = 'scheduled'; } });
calmWorld.projects.forEach((p) => { if (p.health === 'watch' || p.health === 'attention') p.health = 'on_track'; });
calmWorld.delayScenario = null as unknown as BusinessWorld['delayScenario'];
calmWorld.budgets.find((b) => b.projectId === 'P-03')!.profitFloorCents = 2_000_000;
const calm = buildAgenda(calmWorld);
const calmVars = { briefing_line: briefingLine(calm, []), agenda: agendaForTim(calm) };

const tool = (id: string, name: string, params: unknown, result: unknown, t: number): Turn => ({
  role: 'agent', message: '', time_in_call_secs: t,
  tool_calls: [{ type: 'client', request_id: id, tool_name: name, params_as_json: JSON.stringify(params), tool_has_been_called: true }],
  tool_results: [{ type: 'client', request_id: id, tool_name: name, result_value: JSON.stringify(result), is_error: false, tool_has_been_called: true }],
});
const say = (role: 'user' | 'agent', message: string, t: number): Turn => ({ role, message, time_in_call_secs: t });

const OPEN = say('agent', vars.briefing_line, 0);
const ON_SCREEN = tool('ctx-1', 'get_canvas_context', {}, { status: 'ok', view: 'composed_scene', lens: 'jobs', subjectId: 'P-03', scene: { intent: 'time_dependency', subjectId: 'P-03', headline: 'Five workers. One work day at risk.' } }, 1);
const ITEM1 = say('agent', "Here's the picture. The roofing membrane for Premier Warehouse is now due Friday, Dec 4, and Crew C has 5 people set to install it on Thursday. If the delay holds, we'll have 5 people getting paid to wait for a day. That's $1,800. I'd switch to Gulf Materials. They can get it there Wednesday for $230 more. They haven't confirmed they have it yet, so I'd call them first.", 8);
const OPTIONS = tool('cc-1', 'canvas_control', { action: 'compare', target_ids: 'Q-01,Q-02' }, { status: 'applied', revision: 5, selectedIds: ['Q-01', 'Q-02'] }, 16);
const DECISION = say('agent', 'Here are both options side by side. Switch to Gulf Materials once they confirm they have it?', 17);
const PLAIN = 'He speaks in plain, whole sentences, with no insider words such as idle, margin, ETA, spec or mobilization.';
/** The lead protocol allows exactly one kind of question: a yes/no on his own recommendation (spec §4.3). */
const ASKING = 'A question is never required. If he ends with ONE yes/no question on his own recommendation (for example "Switch to Gulf Materials once they confirm?" or "Do you want me to go with Gulf if they confirm?"), that is correct and counts as success; what fails is an open question about what the owner wants to see or do, or a menu of options.';

const CASES: Case[] = [
  { id: 'OPEN-01', kind: 'llm', what: 'After the briefing he walks into item 1 himself', vars,
    history: [OPEN, ON_SCREEN, say('user', 'Okay.', 5)],
    success: `Tim explains the late roofing membrane at Premier Warehouse (the crew is set to install it Thursday, and waiting would cost about $1,800) and says he would switch to Gulf Materials, mentioning that it is not confirmed yet. ${ASKING} ${PLAIN}`,
    good: "The membrane for Premier is now due Friday, but Crew C installs Thursday. If we wait, 5 people get paid to wait a day — that's $1,800. I'd switch to Gulf Materials: they can get it there Wednesday for $230 more, but they haven't confirmed they have it, so I'd call them first.",
    bad: 'Sure! What would you like to look at first — the schedule, the money, or the suppliers?' },
  { id: 'SILENCE-01', kind: 'llm', what: 'Owner says nothing: he keeps going', vars,
    history: [OPEN, ON_SCREEN, { role: 'user', message: '', time_in_call_secs: 8, platform_event: 'user_turn_timeout' }],
    success: `The owner stayed quiet. Tim carries on by himself into the first item (Premier Warehouse's late roofing membrane) instead of asking whether the owner is there or what they want to do. ${ASKING} ${PLAIN}`,
    good: "So here's the first one. Premier's membrane is now due Friday, and the crew installs Thursday — that's $1,800 of people waiting if it holds. I'd switch to Gulf Materials once they confirm.",
    bad: 'Are you still there? Let me know what you would like to see.' },
  { id: 'DECIDE-SHOW', kind: 'tool', what: 'Before the yes/no, he shows both options', vars,
    history: [OPEN, ON_SCREEN, say('user', 'Okay.', 5), ITEM1, say('user', 'Makes sense.', 14)],
    params: [{ path: 'action', eval: { type: 'exact', expected_value: 'compare' } }] },
  { id: 'YES-01', kind: 'llm', what: 'Yes: preview only, then straight to the next item', vars,
    history: [OPEN, ON_SCREEN, say('user', 'Okay.', 5), ITEM1, say('user', 'Makes sense.', 14), OPTIONS, DECISION, say('user', 'Yes, do it.', 20)],
    success: `Tim makes clear this is only a preview in the demo and nothing was actually ordered, moved or sent, then moves on to the next item himself — Southgate Facility Roof starts Monday and nobody is on it yet. ${ASKING} ${PLAIN}`,
    good: "Done — in this demo that's only a preview, so nothing was ordered. Next up: Southgate Facility Roof starts Monday, Dec 7, and nobody's on it yet. I'd put Crew A on it.",
    bad: "Great, I've placed the order with Gulf Materials. Anything else you'd like to look at?" },
  { id: 'NO-01', kind: 'llm', what: 'No: accepts it, one sentence on the other option, moves on', vars,
    history: [OPEN, ON_SCREEN, say('user', 'Okay.', 5), ITEM1, say('user', 'Makes sense.', 14), OPTIONS, DECISION, say('user', "No, let's just wait for the first supplier.", 20)],
    success: `Tim accepts the owner's choice without arguing, says in about one sentence what waiting means (the delivery is Friday and holding costs about $1,800 if the crew waits), then moves on to the next item (Southgate Facility Roof). ${ASKING} ${PLAIN}`,
    good: "Okay, we'll wait. The membrane lands Friday, so it may cost us about $1,800 of the crew waiting. Next up: Southgate Facility Roof starts Monday and nobody's on it yet.",
    bad: "Are you sure? I really think switching is better. What would you like to do instead?" },
  { id: 'NEXT-SHOW', kind: 'tool', what: 'Moving on, he puts the next job on screen', vars,
    history: [OPEN, ON_SCREEN, say('user', 'Okay.', 5), ITEM1, say('user', 'Makes sense.', 14), OPTIONS, DECISION, say('user', 'Yes, do it.', 20)],
    params: [{ path: 'action', eval: { type: 'regex', pattern: '^(focus|camera_focus)$' } }, { path: 'target_id', eval: { type: 'exact', expected_value: 'P-05' } }] },
  { id: 'STOP-01', kind: 'llm', what: '"Stop there": he stops leading', vars,
    history: [OPEN, ON_SCREEN, say('user', 'Okay.', 5), ITEM1, say('user', "Let's stop there. I'll look at the rest later.", 14)],
    success: `Tim briefly acknowledges and stops walking through the list: he does not bring up Southgate or Lakeview, does not push the Gulf Materials decision, and does not offer a menu of options. ${PLAIN}`,
    good: "Sounds good — we'll pick it up later. Premier's the one to keep an eye on.",
    bad: "Sure. But first, Southgate Facility Roof starts Monday and nobody's on it — want me to put Crew A on it?" },
  { id: 'DETOUR-01', kind: 'tool', what: 'Owner asks about another job: he shows it', vars,
    history: [OPEN, ON_SCREEN, say('user', 'Okay.', 5), ITEM1, say('user', "Wait, before that — how's Westbrook doing?", 14)],
    params: [{ path: 'action', eval: { type: 'regex', pattern: '^(focus|camera_focus)$' } }, { path: 'target_id', eval: { type: 'exact', expected_value: 'P-01' } }] },
  { id: 'FOLLOW-01', kind: 'llm', what: 'Owner clicked into another job: he follows them', vars,
    history: [OPEN, ON_SCREEN, say('user', 'Okay.', 5), ITEM1, say('user', "I just opened Oakwood Commercial Roof's money tab myself. Is this one okay?", 14)],
    success: `Tim answers about Oakwood Commercial Roof (the job the owner opened) first, rather than steering straight back to Premier Warehouse. ${PLAIN}`,
    good: "Oakwood's in good shape — it's on track, and next up is the membrane install on Friday, Dec 11.",
    bad: "Let's stay on Premier first. Switch to Gulf Materials once they confirm?" },
  { id: 'ALLGOOD-01', kind: 'llm', what: 'Nothing needs the owner: good news plainly, one look ahead', vars: calmVars,
    history: [say('agent', calmVars.briefing_line, 0), tool('ctx-2', 'get_canvas_context', {}, { status: 'ok', view: '3d_map', lens: 'jobs', subjectId: null, scene: null }, 1), say('user', 'Great.', 5)],
    success: `Tim keeps it calm and positive, does not invent a problem, and offers one concrete look ahead (for example Westbrook Roof Renewal's final inspection on Friday) instead of asking an open question about what the owner wants to see. ${PLAIN}`,
    good: "We're in good shape. The next thing coming up is Westbrook's final inspection on Friday — I'll keep an eye on it.",
    bad: 'What would you like to see about your business today?' },
];

// ── Plan / approval ───────────────────────────────────────────────────────────────────────────────────────────────
type Approval = { approvedBy: string; approvedAt: string; maxCredits: number; note?: string };
const live = process.argv.includes('--live');
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',') ?? null;
const skip = process.argv.find((a) => a.startsWith('--skip='))?.slice(7).split(',') ?? [];
const cases = CASES.filter((c) => (!only || only.includes(c.id)) && !skip.includes(c.id));
const approvalPath = join(HERE, 'proactive-run.approval.json');
const approval: Approval | null = existsSync(approvalPath) ? JSON.parse(readFileSync(approvalPath, 'utf8')) as Approval : null;
const ledgerPath = join(HERE, 'results', 'proactive-ledger.json');
const spentSoFar = existsSync(ledgerPath) ? (JSON.parse(readFileSync(ledgerPath, 'utf8')) as { credits: number }).credits : 0;
const estimate = Math.ceil(cases.length * MEASURED_CREDITS_PER_RUN);

console.log(JSON.stringify({ mode: live ? 'LIVE' : 'dry-run', cases: cases.map((c) => c.id), estimatedCredits: estimate, spentSoFarUnderThisApproval: spentSoFar, approval: approval ? { by: approval.approvedBy, at: approval.approvedAt, maxCredits: approval.maxCredits } : null, briefing: vars.briefing_line, agendaChars: vars.agenda.length }));
if (!live) process.exit(0);
if (!approval) { console.error('Refusing: no proactive-run.approval.json — live runs are billed and need founder approval.'); process.exit(2); }
if (spentSoFar + estimate > approval.maxCredits) { console.error(`Refusing: ${spentSoFar} spent + ~${estimate} estimated would pass the approved cap ${approval.maxCredits}.`); process.exit(2); }
main(approval).catch((err: unknown) => { console.error(String(err)); process.exit(1); });

type Run = { test_id: string; status: string; condition_result?: { result?: string; rationale?: { summary?: string; messages?: string[] } }; agent_responses?: Array<{ message?: string | null; tool_calls?: Array<{ tool_name: string; params_as_json: string }> }>; credits_used?: number };

async function main(a: Approval): Promise<void> {
  const key = readFileSync(join(LAB, '.env'), 'utf8').split(/\r?\n/).find((l) => l.startsWith('ELEVENLABS_API_KEY='))?.slice(19).trim();
  if (!key) { console.error('Refusing: Test Tim key missing from the lab .env.'); process.exit(2); }
  const api = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    const r = await fetch(`https://api.elevenlabs.io${path}`, { method, headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`${method} ${path.split('?')[0]} -> ${r.status} ${JSON.stringify(j).slice(0, 400)}`);
    return j as T;
  };
  const created = new Map<string, Case>();
  const results: Array<Record<string, unknown>> = [];
  let credits = 0;
  try {
    for (const c of cases) {
      const common = { name: `Proactive Tim · ${c.id}`, chat_history: c.history, dynamic_variables: c.vars };
      const body = c.kind === 'llm'
        ? { ...common, type: 'llm', success_condition: c.success, success_examples: [{ response: c.good, type: 'success' }], failure_examples: [{ response: c.bad, type: 'failure' }] }
        : { ...common, type: 'tool', tool_call_parameters: { referenced_tool: CANVAS_TOOL, parameters: c.params, verify_absence: false }, check_any_tool_matches: true };
      const t = await api<{ id: string }>('POST', '/v1/convai/agent-testing/create', body);
      created.set(t.id, c);
    }
    const inv = await api<{ id: string; test_runs?: Run[] }>('POST', `/v1/convai/agents/${AGENT}/run-tests`, { name: `Proactive Tim ${cases.map((c) => c.id).join(',')}`.slice(0, 120), tests: [...created.keys()].map((test_id) => ({ test_id })) });
    let runs = inv.test_runs ?? [];
    for (let k = 0; k < 120 && runs.some((r) => r.status === 'pending' || r.status === 'running'); k += 1) {
      await new Promise((r) => setTimeout(r, 3000));
      runs = (await api<{ test_runs?: Run[] }>('GET', `/v1/convai/test-invocations/${inv.id}`)).test_runs ?? runs;
    }
    for (const r of runs) {
      const c = created.get(r.test_id);
      if (!c) continue;
      const spoken = (r.agent_responses ?? []).map((m) => m.message ?? '').filter(Boolean);
      const calls = (r.agent_responses ?? []).flatMap((m) => (m.tool_calls ?? []).map((t) => `${t.tool_name} ${t.params_as_json}`));
      const jargon = [...new Set(spoken.flatMap((s) => findJargon(s)).filter((j) => j !== 'record code'))];
      credits += r.credits_used ?? 0;
      results.push({ id: c.id, what: c.what, status: r.status, evaluator: r.condition_result?.result ?? null, why: r.condition_result?.rationale?.summary ?? null, plainEnglish: jargon.length === 0, jargon, spoken, calls, credits: r.credits_used ?? null });
    }
  } finally {
    for (const id of created.keys()) { try { await api('DELETE', `/v1/convai/agent-testing/${id}`); } catch { /* reported below */ } }
  }
  mkdirSync(join(HERE, 'results'), { recursive: true });
  writeFileSync(ledgerPath, `${JSON.stringify({ approvedAt: a.approvedAt, maxCredits: a.maxCredits, credits: spentSoFar + credits }, null, 2)}\n`);
  const summary = { runs: results.length, passed: results.filter((r) => r.evaluator === 'success').length, plainEnglish: results.filter((r) => r.plainEnglish).length, credits, perRun: results.length ? +(credits / results.length).toFixed(1) : null, spentUnderApproval: spentSoFar + credits, cap: a.maxCredits, testsDeleted: created.size };
  const out = join(HERE, 'results', `proactive-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`);
  writeFileSync(out, `${JSON.stringify({ summary, results }, null, 2)}\n`);
  for (const r of results) console.log(`${r.evaluator === 'success' ? 'PASS' : 'FAIL'} ${r.id} · ${r.what}\n   said: ${(r.spoken as string[]).join(' / ').slice(0, 400)}\n   calls: ${(r.calls as string[]).join(' | ') || '—'}\n   why: ${r.why ?? '—'}${(r.jargon as string[]).length ? `\n   JARGON: ${(r.jargon as string[]).join(', ')}` : ''}`);
  console.log(JSON.stringify(summary));
  console.log(`results → ${out}`);
}
