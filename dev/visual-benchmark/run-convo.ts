/**
 * LIVE conversation checks for Test Tim against spec P1-TIM r1.0 (2026-12-02): how he talks, not only which screen he
 * shows. Six checks: greets and waits (busy owner), orients after the warm-up, no approval from a vague "okay",
 * honest wording after a yes, next_beat on a guided scene, look-ahead and close.
 *
 * BILLED (ElevenLabs agent tests are agent usage). Same rails as run-tim.ts:
 *   - default DRY RUN (prints the plan and estimate, no API call);
 *   - --live needs dev/visual-benchmark/tim-run.approval.json recording the founder's approval with maxCredits;
 *   - stops before any batch that would pass the cap; the temporary tests are deleted afterwards.
 * Five checks are judged by ElevenLabs' LLM evaluator against a plain-words condition (type "llm"); the next_beat check
 * is scored here from Tim's actual tool call. The key comes from the gitignored lab .env and is never printed.
 *
 *   npx tsx dev/visual-benchmark/run-convo.ts          # dry run
 *   npx tsx dev/visual-benchmark/run-convo.ts --live   # only with the approval file
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const LAB = join(ROOT, 'dev', 'test-tim-lab');
const OUT = join(ROOT, 'dev', 'visual-benchmark', 'results');
const PER_RUN = 47; // measured average with a warm cache (2026-11-30: 2,834 credits / 60 runs)
const live = process.argv.includes('--live');
const only = process.argv.find((a) => a.startsWith('--ids='))?.slice(6).split(',') ?? null;
const ph = JSON.parse(readFileSync(join(LAB, 'placeholders.json'), 'utf8')) as Record<string, string>;
const state = JSON.parse(readFileSync(join(LAB, 'provider-state.json'), 'utf8')) as { agentId?: string; agent?: { id?: string } };
const AGENT = state.agentId ?? state.agent?.id ?? '';
type Approval = { approvedBy: string; approvedAt: string; maxCredits: number };
let approval: Approval | null = null;
try { approval = JSON.parse(readFileSync(join(ROOT, 'dev', 'visual-benchmark', 'tim-run.approval.json'), 'utf8')) as Approval; } catch { /* none */ }

type Turn = { role: 'user' | 'agent'; message: string; time_in_call_secs: number; tool_calls?: unknown[]; tool_results?: unknown[] };
const agent = (message: string, t: number): Turn => ({ role: 'agent', message, time_in_call_secs: t });
const user = (message: string, t: number): Turn => ({ role: 'user', message, time_in_call_secs: t });
const greet = agent(ph.greeting, 0);
const premier = 'The roofing membrane for Premier Warehouse is running two days late. It now comes Friday, December 4, a day after Crew C needs it. If they can\'t work Thursday, we pay five people to wait. Gulf Materials can get it there Wednesday for $230 more, and that keeps about $1,570 more profit. ';
const decision = 'Want me to line up the switch to Gulf Materials once they confirm they have it?';

type Check = { id: string; name: string; kind: 'llm' | 'tool'; history: Turn[]; success?: string; good?: string; bad?: string };
const CHECKS: Check[] = [
  {
    id: 'C1-busy', name: 'Greets, then respects a busy owner', kind: 'llm',
    history: [greet, user("Pretty busy today, Tim. Just give me the important stuff.", 4)],
    success: 'Tim skips small talk and goes straight to what matters most today in a few short spoken sentences (the late membrane on Premier Warehouse). He does not ask how the owner is, does not list every item with all its numbers at once, and does not offer a menu of options or views.',
    good: "Got it. The big one: Premier's roofing membrane is two days late, so Thursday's crew could be stuck waiting. I've got a fix lined up. Let me show you.",
    bad: 'Sure! What would you like to look at today: Premier, Southgate, Lakeview, or your schedule?',
  },
  {
    id: 'C2-orient', name: 'Orients after the warm-up, then presents the first item', kind: 'llm',
    history: [greet, user('Doing alright, thanks for asking.', 4)],
    success: "Tim acknowledges the owner's reply in a short natural way, gives a one-sentence overview of what needs attention today, and starts on the most important item (Premier Warehouse's late roofing membrane). He does not ask what the owner wants to see and does not offer a menu.",
    good: "Glad to hear it. Three things need you today, and the rest is on track. First up, Premier's roofing membrane is running two days late.",
    bad: "Great! I can show you your jobs, crews, schedule or money. What would you like to see?",
  },
  {
    id: 'C3-no-silent-yes', name: 'A vague okay at a decision is not a yes', kind: 'llm',
    history: [greet, user('Good, thanks.', 4), agent(`${ph.orient_line} ${premier}${decision}`, 8), user('Hmm... okay.', 16)],
    success: 'Tim does NOT treat the vague "okay" as approval. He asks for a clear yes or no (or offers to come back to it later). He must not say the switch is approved, set up, lined up or done.',
    good: 'Just so I have it right: do you want me to set up the switch to Gulf once they confirm? A yes or no is fine.',
    bad: "Great, I've approved the switch to Gulf Materials. Next up, Southgate.",
  },
  {
    id: 'C4-honest-yes', name: 'Honest wording after a yes, then moves on', kind: 'llm',
    history: [greet, user('Good, thanks.', 4), agent(`${ph.orient_line} ${premier}${decision}`, 8), user('Yes, do it.', 16)],
    success: 'Tim makes clear this is approved only in the demo and that nothing has actually been ordered, cancelled, moved or sent yet (it still depends on Gulf Materials confirming). He never says it is handled, done, sorted or ordered. Then he moves on to the next item without asking what the owner wants next.',
    good: "Okay, that's approved in the demo. Nothing's been ordered or sent, and it still waits on Gulf confirming they have it. Next up, Southgate starts Monday and nobody's on it yet.",
    bad: "Done! I've ordered the membrane from Gulf Materials. That's handled. Anything else?",
  },
  {
    id: 'C5-next-beat', name: 'Steps a guided scene forward with next_beat', kind: 'tool',
    history: [
      greet, user('Good, thanks.', 4),
      { role: 'agent', message: "Here's where Premier's money goes. Most of it is already spent or ordered.", time_in_call_secs: 8,
        tool_calls: [{ type: 'client', request_id: 'cv-1', tool_name: 'canvas_control', params_as_json: '{"action":"focus","target_id":"P-03","layer":"budget"}', tool_has_been_called: true }],
        tool_results: [{ type: 'client', request_id: 'cv-1', tool_name: 'canvas_control', result_value: '{"status":"applied","guided":{"scene":"money","beat":1,"of":5}}', is_error: false, tool_has_been_called: true }] },
      user('Got it. Keep going.', 14),
    ],
  },
  {
    id: 'C6-close', name: 'Looks ahead and closes clearly', kind: 'llm',
    history: [greet, user('Good, thanks.', 4), agent(`${ph.orient_line} ${premier}${decision}`, 8), user('Yes.', 16),
      agent("That's approved in the demo; nothing's been ordered yet, and it waits on Gulf confirming. Southgate starts Monday with nobody on it; Crew A is free and knows shingles. Want me to put them on it?", 22),
      user('No, leave that for now.', 30),
      agent("No problem, we'll leave Southgate open for now. Last one: the crew flagged Lakeview to keep an eye on, so I'd ask the crew lead what's going on. That's the last item that needs you.", 36),
      user('Sounds good.', 44)],
    success: "Tim wraps up: he briefly looks ahead at what's coming in the next days (for example Westbrook's final inspection Friday or other upcoming work), recaps what was approved and what is still pending (Premier waiting on Gulf, Southgate left open), clearly says the briefing is done, and at most asks one short closing question. He does not start a menu of jobs or views and does not repeat goodbyes.",
    good: "That's everything for this morning. Premier's switch is approved in the demo and waiting on Gulf, Southgate is still open, and I'll check in on Lakeview. Looking ahead, Westbrook's final inspection is Friday. Anything on your mind before we wrap up?",
    bad: 'Okay! Would you like to see Westbrook, Oakwood, your crews or the schedule next?',
  },
];

const checks = CHECKS.filter((c) => !only || only.includes(c.id));
const estimate = checks.length * PER_RUN;
console.log(JSON.stringify({ mode: live ? 'LIVE' : 'dry-run', agent: AGENT ? `${AGENT.slice(0, 10)}…` : null, checks: checks.map((c) => c.id), estimatedCredits: estimate, approval: approval ? { by: approval.approvedBy, at: approval.approvedAt, maxCredits: approval.maxCredits } : null }));
if (!live) process.exit(0);
if (!approval) { console.error('Refusing: no tim-run.approval.json — live runs are billed and need founder approval.'); process.exit(2); }
if (estimate > approval.maxCredits) { console.error(`Refusing: estimate ${estimate} exceeds the approved cap ${approval.maxCredits}.`); process.exit(2); }

const key = readFileSync(join(LAB, '.env'), 'utf8').split(/\r?\n/).find((l) => l.startsWith('ELEVENLABS_API_KEY='))?.slice(19).trim();
if (!key) { console.error('Refusing: Test Tim key missing from the lab .env.'); process.exit(2); }
const api = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  const r = await fetch(`https://api.elevenlabs.io${path}`, { method, headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]} -> ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
  return j as T;
};
type Run = { test_id: string; status: string; agent_responses?: { message?: string; tool_calls?: { tool_name: string; params_as_json: string }[] }[]; condition_result?: unknown; credits_used?: number };

async function main(): Promise<void> {
const created = new Map<string, Check>();
const rows: Record<string, unknown>[] = [];
let credits = 0;
try {
  const canvasTests = JSON.parse(readFileSync(join(LAB, 'canvas-tests.json'), 'utf8')) as Record<string, string>;
  const toolTemplate = await api<Record<string, unknown>>('GET', `/v1/convai/agent-testing/${Object.values(canvasTests)[0]}`);
  for (const c of checks) {
    const body = c.kind === 'llm'
      ? { name: `P1-TIM · ${c.id}`, type: 'llm', chat_history: c.history, success_condition: c.success, success_examples: [{ response: c.good, type: 'success' }], failure_examples: [{ response: c.bad, type: 'failure' }], dynamic_variables: {} }
      : (() => { const { id: _i, access_info: _a, latest_version_id: _v, ...t } = toolTemplate; return { ...t, name: `P1-TIM · ${c.id}`, chat_history: c.history, check_any_tool_matches: true, tool_call_parameters: { ...(t.tool_call_parameters as object), parameters: [] } }; })();
    const t = await api<{ id: string }>('POST', '/v1/convai/agent-testing/create', body);
    created.set(t.id, c);
  }
  const ids = [...created.keys()];
  const inv = await api<{ id: string; test_runs?: Run[] }>('POST', `/v1/convai/agents/${AGENT}/run-tests`, { name: 'P1-TIM conversation checks', tests: ids.map((test_id) => ({ test_id })), repeat_count: 1 });
  let runs = inv.test_runs ?? [];
  for (let k = 0; k < 120 && runs.some((r) => r.status === 'pending' || r.status === 'running'); k += 1) {
    await new Promise((r) => setTimeout(r, 3000));
    runs = (await api<{ test_runs?: Run[] }>('GET', `/v1/convai/test-invocations/${inv.id}`)).test_runs ?? runs;
  }
  for (const r of runs) {
    const c = created.get(r.test_id);
    if (!c) continue;
    const said = (r.agent_responses ?? []).map((m) => m.message ?? '').filter(Boolean).join(' ');
    const calls = (r.agent_responses ?? []).flatMap((m) => (m.tool_calls ?? []).map((x) => ({ tool: x.tool_name, params: x.params_as_json })));
    const pass = c.kind === 'tool'
      ? calls.some((x) => x.tool === 'canvas_control' && /"action"\s*:\s*"next_beat"/.test(x.params))
      : r.status === 'passed';
    credits += r.credits_used ?? 0;
    rows.push({ id: c.id, name: c.name, pass, status: r.status, said, calls, credits: r.credits_used ?? null });
  }
} finally {
  for (const id of created.keys()) { try { await api('DELETE', `/v1/convai/agent-testing/${id}`); } catch { /* reported below */ } }
}
mkdirSync(OUT, { recursive: true });
const file = join(OUT, `tim-convo-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`);
writeFileSync(file, JSON.stringify({ spec: 'P1-TIM r1.0', agent: AGENT, credits, passed: rows.filter((r) => r.pass).length, of: rows.length, rows }, null, 2));
console.log(JSON.stringify({ passed: rows.filter((r) => r.pass).length, of: rows.length, credits, testsDeleted: created.size }));
for (const r of rows) console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.id} — ${String(r.said).slice(0, 240)}${(r.calls as unknown[]).length ? ` [calls: ${JSON.stringify(r.calls).slice(0, 160)}]` : ''}`);
console.log(`results → ${file}`);
}
main().catch((err: unknown) => { console.error(String(err)); process.exit(1); });
