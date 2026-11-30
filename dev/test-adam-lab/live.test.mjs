// Offline tests for the live pilot path: no request leaves this process (fetch is stubbed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createBudgetGuard, memoryStore } from './budget.mjs';
import { CredentialError, loadCredential } from './credential.mjs';
import { installNetworkGuard } from './net.mjs';
import { normalizeUsage, parseFindings, send } from './providers/openai.mjs';
import { buildStablePrefix } from './prompt.mjs';
import { dryRunSend, runStep } from './live.mjs';

const HERE = import.meta.dirname;
const load = (p) => JSON.parse(readFileSync(join(HERE, p), 'utf8'));
const approval = load('pilot.approval.json');
const KEY = 'sk-test-0123456789abcdefghijklmnop';

const reply = (status, body, headers = {}) => ({ status, ok: status >= 200 && status < 300, headers: { get: (h) => headers[h] ?? null }, text: async () => JSON.stringify(body) });

test('send: refuses without the approval record or a credential', async () => {
  await assert.rejects(send({ endpoint: '/v1/responses', body: {}, apiKey: KEY }), /LIVE_DISABLED: no founder approval/);
  await assert.rejects(send({ endpoint: '/v1/responses', body: {}, approval }), /LIVE_DISABLED: no Test Adam credential/);
});

test('send: maps usage and service tier; key only in the Authorization header', async () => {
  let seen = null;
  const fetchImpl = async (url, init) => { seen = { url, init }; return reply(200, { service_tier: 'flex', usage: { input_tokens: 2400, input_tokens_details: { cached_tokens: 1800, cache_write_tokens: 0 }, output_tokens: 300, output_tokens_details: { reasoning_tokens: 120 } }, output: [] }, { 'x-request-id': 'req_1' }); };
  const r = await send({ endpoint: '/v1/responses', body: { model: 'gpt-6-luna', service_tier: 'flex' }, apiKey: KEY, approval, fetchImpl });
  assert.equal(seen.url, 'https://api.openai.com/v1/responses');
  assert.equal(seen.init.headers.Authorization, `Bearer ${KEY}`);
  assert.ok(!seen.init.body.includes(KEY));
  assert.deepEqual(r.usage, { inputTokens: 2400, cacheReadTokens: 1800, cacheWriteTokens: 0, outputTokens: 300, reasoningTokens: 120 });
  assert.equal(r.returnedTier, 'flex');
  assert.equal(r.requestId, 'req_1');
});

test('send: 429 on Flex = resource unavailable (not charged, retryable); other errors classified, key never in messages', async () => {
  const call = (status, tier, err = { error: { message: 'x' } }) => send({ endpoint: '/v1/responses', body: { service_tier: tier }, apiKey: KEY, approval, fetchImpl: async () => reply(status, err) });
  await assert.rejects(call(429, 'flex'), (e) => e.code === 'resource_unavailable' && e.billable === false && e.retryable === true);
  await assert.rejects(call(429, 'default'), (e) => e.code === 'rate_limited' && e.billable === false);
  await assert.rejects(call(400, 'flex'), (e) => e.code === 'http_400' && e.billable === false && e.retryable === false);
  await assert.rejects(call(500, 'flex'), (e) => e.code === 'http_500' && e.billable === true);
  await assert.rejects(send({ endpoint: '/v1/responses', body: {}, apiKey: KEY, approval, fetchImpl: async () => { throw new Error(`boom ${KEY}`); } }),
    (e) => e.code === 'network_error' && e.billable === true && !e.message.includes(KEY));
  assert.equal(normalizeUsage({}), null);
});

test('network guard (live): only HTTPS api.openai.com passes; every other host is still refused', async () => {
  const real = globalThis.fetch;
  const passed = [];
  globalThis.fetch = async (u) => { passed.push(String(u)); return reply(200, {}); };
  const g = installNetworkGuard({ allowHosts: ['api.openai.com'] });
  try {
    await fetch('https://api.openai.com/v1/responses');
    await assert.rejects(fetch('https://evil.example/v1/responses'), /NETWORK_DENIED/);
    await assert.rejects(fetch('http://api.openai.com/v1/responses'), /NETWORK_DENIED/);
    const https = await import('node:https');
    assert.throws(() => https.request('https://api.openai.com'), /NETWORK_DENIED/);
    assert.deepEqual(passed, ['https://api.openai.com/v1/responses']);
    assert.equal(g.attempts.length, 3);
  } finally { g.restore(); globalThis.fetch = real; }
});

test('credential: missing key fails closed with a plain message', () => {
  assert.throws(() => loadCredential(join(HERE, 'does-not-exist.dpapi')), (e) => e instanceof CredentialError && /CREDENTIAL_MISSING/.test(e.message));
});

test('parseFindings: malformed tool arguments are null (scored schema-invalid, never repaired)', () => {
  assert.equal(parseFindings({ output: [{ type: 'function_call', name: 'report_findings', arguments: '{not json' }] }), null);
  assert.equal(parseFindings({ output: [{ type: 'message' }] }), null);
  assert.deepEqual(parseFindings({ output: [{ type: 'function_call', name: 'report_findings', arguments: '{"decision":"answer"}' }] }), { decision: 'answer' });
});

const context = (extra = {}) => {
  const corpus = load('corpus/cases.json');
  const gold = load('gold/gold.json');
  return {
    corpus, gold, prefix: buildStablePrefix(), caps: approval.caps, runStamp: 't',
    guard: createBudgetGuard({ caps: approval.caps, live: { enabled: true, approvedTiers: approval.approvedTiers }, store: memoryStore(), clock: () => '2026-12-01T10:00:00Z' }),
    sendFn: dryRunSend(gold),
    ...extra,
  };
};

test('dry run of the approved plan: fits 30 requests and the caps; cache write then reads; Flex retry not charged', async () => {
  const ctx = context();
  const results = [];
  for (const step of approval.plan) results.push(await runStep(step, ctx));
  const [luna, gpt54, decisions, standard] = results;
  assert.equal(luna.rows.filter((r) => r.status === 'ok').length, 12);
  assert.equal(luna.rows[0].attempts, 2, 'first Flex call unavailable once, retried');
  assert.ok(luna.rows[0].cacheWriteTokens > 0 && luna.rows[1].cacheReadTokens > 0, 'cold write, then warm read');
  assert.equal(luna.score.summary.casesAllMandatoryExact, 12);
  assert.ok(gpt54.rows.every((r) => r.cacheWriteTokens === 0), 'legacy model reports no cache writes');
  assert.ok(Object.values(decisions.decisions).flatMap((x) => Object.values(x)).every((x) => x.correct));
  assert.equal(standard.rows.length, 2);
  const s = ctx.guard.summary();
  assert.equal(s.requests, 29); // 28 planned + 1 non-billable Flex retry
  assert.equal(s.openReservations, 0);
  assert.ok(s.estimatedUsd < approval.caps.perDayUsd);
  const failed = ctx.guard.read().records.find((r) => r.status === 'resource_unavailable');
  assert.equal(failed.estimatedPico, 0);
});

test('a rejected request (HTTP 4xx) stops the step after one attempt instead of burning the request cap', async () => {
  const ctx = context({ sendFn: async () => { throw Object.assign(new Error('http_400: bad field'), { code: 'http_400', billable: false }); } });
  const r = await runStep(approval.plan[0], ctx);
  assert.equal(r.stopped, 'http_400');
  assert.equal(ctx.guard.summary().requests, 1);
  assert.equal(ctx.guard.read().records[0].estimatedPico, 0);
});

test('a cap stops the run instead of overspending', async () => {
  const ctx = context();
  ctx.guard = createBudgetGuard({ caps: { ...approval.caps, perRunUsd: 0.0005 }, live: { enabled: true, approvedTiers: approval.approvedTiers }, store: memoryStore(), clock: () => '2026-12-01T10:00:00Z' });
  const r = await runStep(approval.plan[1], ctx); // GPT-5.4: worst case per request > $0.0005
  assert.equal(r.stopped, 'RUN_CAP');
  assert.equal(ctx.guard.summary().requests, 0);
});
