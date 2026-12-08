import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chargePico, CostError, worstCasePico } from './cost.mjs';
import { RATES, rateFor } from './rates.mjs';
import { BudgetError, createBudgetGuard, fileStore, memoryStore } from './budget.mjs';
import { installNetworkGuard } from './net.mjs';
import { withFlexRetry } from './retry.mjs';
import { createFakeProvider } from './providers/fake.mjs';
import { buildGpt54Request, buildLunaResponsesRequest, cacheKeyFor, send } from './providers/openai.mjs';
import { buildStablePrefix, buildSuffix } from './prompt.mjs';
import { runOffline } from './harness.mjs';

const luna = (tier) => rateFor('gpt-6-luna', 'responses', tier);
const usd = (pico) => Number((pico / 1e12).toFixed(5));
const liveGuard = (extra = {}) => createBudgetGuard({ live: { enabled: true, approvedTiers: { 'gpt-6-luna': ['flex', 'standard'] } }, store: memoryStore(), clock: () => '2026-12-01T10:00:00Z', ...extra });

test('cost: reproduces the addendum §5 illustration exactly', () => {
  // 100 requests × (8,000 shared + 2,000 changing input, 500 output); one 30m write then 99 reads.
  const n = 100;
  const plain = { inputTokens: 10_000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 500 };
  assert.equal(usd(n * chargePico(plain, luna('standard')).totalPico), 0.125);
  assert.equal(usd(n * chargePico(plain, luna('flex')).totalPico), 0.0625);
  const first = chargePico({ inputTokens: 10_000, cacheReadTokens: 0, cacheWriteTokens: 8_000, outputTokens: 500 }, luna('flex')).totalPico;
  const rest = chargePico({ inputTokens: 10_000, cacheReadTokens: 8_000, cacheWriteTokens: 0, outputTokens: 500 }, luna('flex')).totalPico;
  assert.equal(usd(first + 99 * rest), 0.02696);
});

test('cost: ordinary input = total − read − write (no double count); invalid usage rejected', () => {
  const c = chargePico({ inputTokens: 1000, cacheReadTokens: 600, cacheWriteTokens: 300, outputTokens: 0 }, luna('standard'));
  assert.equal(c.ordinaryInputTokens, 100);
  assert.throws(() => chargePico({ inputTokens: 100, cacheReadTokens: 80, cacheWriteTokens: 40, outputTokens: 0 }, luna('standard')), CostError);
  assert.throws(() => chargePico({ inputTokens: 1.5, outputTokens: 0 }, luna('standard')), CostError);
});

test('cost: Decisions has no output charge; unknown rates refuse', () => {
  const d = chargePico({ inputTokens: 2000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 999 }, rateFor('gpt-6-luna', 'decisions', 'standard'));
  assert.equal(d.parts.output, 0);
  assert.equal(rateFor('gpt-6.2-sol', 'responses', 'flex'), null, 'unlisted model/tier is unknown');
  assert.throws(() => chargePico({ inputTokens: 1, outputTokens: 1 }, null), /UNKNOWN_RATE/);
  assert.throws(() => worstCasePico({ inputTokens: 1, maxOutputTokens: 1 }, rateFor('gpt-6.2-sol', 'responses', 'flex')), /UNKNOWN_RATE/);
  // Decisions publishes no 12h write rate → a 12h write is refused, not guessed.
  assert.throws(() => chargePico({ inputTokens: 2000, cacheWriteTokens: 1500 }, rateFor('gpt-6-luna', 'decisions', 'standard'), '12h'), /UNKNOWN_RATE/);
});

test('rates: verified 2026-11-30 table — Luna and GPT-5.4 exact; legacy writes cost ordinary input', () => {
  assert.deepEqual(RATES['gpt-6-luna'].responses.flex, { input: 50_000, cacheRead: 5_000, cacheWrite30m: 62_500, cacheWrite12h: 125_000, output: 250_000 });
  assert.deepEqual(RATES['gpt-5.4'].responses.flex, { input: 1_250_000, cacheRead: 130_000, cacheWrite30m: 1_250_000, cacheWrite12h: null, output: 7_500_000 });
  // 2,000 input (1,024 cached) + 500 output on GPT-5.4 Flex = 976×1.25 + 1,024×0.13 + 500×7.50 per M.
  const c = chargePico({ inputTokens: 2000, cacheReadTokens: 1024, cacheWriteTokens: 0, outputTokens: 500 }, RATES['gpt-5.4'].responses.flex);
  assert.equal(c.totalPico, 976 * 1_250_000 + 1024 * 130_000 + 500 * 7_500_000);
});

test('budget: live is OFF by default; fallback, unapproved tier and unknown rate all stop', () => {
  assert.throws(() => createBudgetGuard().reserve({ runId: 'r', model: 'gpt-6-luna', endpoint: 'responses', tier: 'flex', inputTokens: 10, maxOutputTokens: 10 }), (e) => e.code === 'LIVE_DISABLED');
  const g = createBudgetGuard({ live: { enabled: true, approvedTiers: { 'gpt-6-luna': ['flex'], 'gpt-6.2-sol': ['flex'] } }, store: memoryStore() });
  const base = { runId: 'r', endpoint: 'responses', inputTokens: 10, maxOutputTokens: 10 };
  assert.throws(() => g.reserve({ ...base, model: 'gpt-6-luna', tier: 'flex', standardFallback: true }), (e) => e.code === 'FALLBACK_DISABLED');
  assert.throws(() => g.reserve({ ...base, model: 'gpt-6-luna', tier: 'standard' }), (e) => e.code === 'TIER_NOT_APPROVED');
  assert.throws(() => g.reserve({ ...base, model: 'gpt-5.4', tier: 'flex' }), (e) => e.code === 'TIER_NOT_APPROVED');
  assert.throws(() => g.reserve({ ...base, model: 'gpt-6.2-sol', tier: 'flex' }), (e) => e.code === 'UNKNOWN_RATE');
  assert.throws(() => g.reserve({ ...base, model: 'gpt-6-luna', tier: 'flex', inputTokens: 272_001 }), (e) => e.code === 'LONG_CONTEXT_UNPRICED');
});

test('budget: worst case is reserved first; per-run, daily, request, concurrency and retry caps hold', () => {
  const g = liveGuard();
  const big = { runId: 'r1', model: 'gpt-6-luna', endpoint: 'responses', tier: 'standard', inputTokens: 200_000, maxOutputTokens: 600_000 };
  // worst = 0.2M × 0.125 + 0.6M × 0.50 = $0.325 > $0.25 per-run cap (short context, ≤ 272K input)
  assert.throws(() => g.reserve(big), (e) => e.code === 'RUN_CAP');
  const r = g.reserve({ ...big, inputTokens: 1000, maxOutputTokens: 1000 });
  assert.throws(() => g.reserve({ ...big, inputTokens: 10, maxOutputTokens: 10 }), (e) => e.code === 'CONCURRENCY_CAP');
  g.settle(r.id, { usage: { inputTokens: 1000, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 200 }, status: 'ok' });
  assert.throws(() => g.reserve({ ...big, inputTokens: 10, maxOutputTokens: 10, attempt: 3 }), (e) => e.code === 'RETRY_CAP');
  const day = createBudgetGuard({ caps: { ...g.caps, perRunUsd: 1, perDayUsd: 0.0001 }, live: { enabled: true, approvedTiers: { 'gpt-6-luna': ['standard'] } }, store: memoryStore() });
  assert.throws(() => day.reserve({ ...big, inputTokens: 1000, maxOutputTokens: 1000 }), (e) => e.code === 'DAY_CAP');
  const few = createBudgetGuard({ caps: { ...g.caps, maxRequests: 1 }, live: { enabled: true, approvedTiers: { 'gpt-6-luna': ['flex'] } }, store: memoryStore() });
  const x = few.reserve({ ...big, tier: 'flex', inputTokens: 10, maxOutputTokens: 10 });
  few.settle(x.id, { usage: { inputTokens: 10, outputTokens: 1 }, status: 'ok' });
  assert.throws(() => few.reserve({ ...big, tier: 'flex', inputTokens: 10, maxOutputTokens: 10 }), (e) => e.code === 'REQUEST_CAP');
});

test('budget: ledger records the §5 fields; unknown usage keeps the worst case until reconciled', () => {
  const g = liveGuard();
  const r = g.reserve({ runId: 'r', scenarioId: 'A01', model: 'gpt-6-luna', endpoint: 'responses', tier: 'flex', inputTokens: 2000, maxOutputTokens: 600 });
  const rec = g.settle(r.id, { usage: null, status: 'timeout', returnedTier: null, hashes: { promptHash: 'p' }, fixtureRevision: 1 });
  for (const k of ['runId', 'scenarioId', 'model', 'endpoint', 'requestedTier', 'returnedTier', 'rateVersion', 'fixtureRevision', 'promptHash', 'estimatedPico', 'actualPico', 'eligibleCreditsPico', 'status']) assert.ok(k in rec, k);
  assert.equal(rec.estimatedPico, r.worstCasePico);
  assert.equal(rec.reconciled, false);
});

test('budget: paid search off by default; duplicate and over-cap searches refused', () => {
  assert.throws(() => liveGuard().reserveSearch('r', 'q1'), (e) => e.code === 'SEARCH_DISABLED');
  const g = createBudgetGuard({ allowPaidSearch: true, caps: { ...liveGuard().caps, maxUniqueSearches: 1 }, store: memoryStore() });
  g.reserveSearch('r', 'q1');
  assert.throws(() => g.reserveSearch('r', 'q1'), (e) => e.code === 'DUPLICATE_SEARCH');
  assert.throws(() => g.reserveSearch('r', 'q2'), (e) => e.code === 'SEARCH_CAP');
});

test('budget: file store serialises reservations with a lock', () => {
  const dir = mkdtempSync(join(tmpdir(), 'adam-ledger-'));
  try {
    const store = fileStore(join(dir, 'ledger.json'));
    const g = createBudgetGuard({ live: { enabled: true, approvedTiers: { 'gpt-6-luna': ['flex'] } }, store });
    const r = g.reserve({ runId: 'r', model: 'gpt-6-luna', endpoint: 'responses', tier: 'flex', inputTokens: 10, maxOutputTokens: 10 });
    assert.equal(createBudgetGuard({ store: fileStore(join(dir, 'ledger.json')) }).read().reservations[r.id].id, r.id);
    const lockHeld = fileStore(join(dir, 'ledger.json'));
    assert.throws(() => lockHeld.withLock(() => lockHeld.withLock(() => 0)), (e) => e.code === 'LEDGER_LOCKED');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('network: offline guard blocks fetch and http(s)', async () => {
  const g = installNetworkGuard();
  try {
    await assert.rejects(fetch('https://api.openai.com/v1/responses'), /NETWORK_DENIED/);
    const https = await import('node:https');
    const { request } = await import('node:http');
    assert.throws(() => https.request('https://example.invalid'), /NETWORK_DENIED/);
    assert.throws(() => https.default.request('https://example.invalid'), /NETWORK_DENIED/);
    assert.throws(() => request('http://example.invalid'), /NETWORK_DENIED/);
    assert.equal(g.attempts.length, 4);
  } finally { g.restore(); }
  await assert.rejects(send(), /LIVE_DISABLED/);
});

test('retry: bounded, jittered, retries only Flex unavailability, never changes tier', async () => {
  let calls = 0;
  const slept = [];
  await assert.rejects(withFlexRetry(async () => { calls += 1; throw Object.assign(new Error('x'), { code: 'resource_unavailable' }); }, { sleep: async (ms) => slept.push(ms), random: () => 1 }), (e) => e.attempts.length === 3);
  assert.equal(calls, 3); // 1 try + max 2 retries
  assert.deepEqual(slept, [500, 1000]);
  calls = 0;
  await assert.rejects(withFlexRetry(async () => { calls += 1; throw Object.assign(new Error('bad'), { code: 'invalid_request' }); }, { sleep: async () => {} }));
  assert.equal(calls, 1);
  let t = 0;
  await assert.rejects(withFlexRetry(async () => { throw Object.assign(new Error('x'), { code: 'rate_limited' }); }, { wallTimeMs: 100, random: () => 1, now: () => t, sleep: async (ms) => { t += ms; } }), (e) => e.code === 'retry_wall_time');
});

test('cache: cold write, warm read, prefix change, different key, TTL expiry, below-minimum', async () => {
  let now = 0;
  const p = createFakeProvider({ now: () => now });
  const prefix = buildStablePrefix().text;
  const req = (o = {}) => ({ caseId: 'A01', model: 'gpt-6-luna', endpoint: 'responses', tier: 'flex', prefix, suffix: 's', cacheKey: 'k1', cacheMode: 'explicit', ttl: '30m', ...o });
  assert.ok((await p.respond(req())).usage.cacheWriteTokens > 0, 'cold → write');
  assert.ok((await p.respond(req())).usage.cacheReadTokens > 0, 'warm → read');
  assert.equal((await p.respond(req({ prefix: `${prefix} changed` }))).usage.cacheReadTokens, 0, 'prefix changed → miss');
  assert.equal((await p.respond(req({ cacheKey: 'k2' }))).usage.cacheReadTokens, 0, 'different key → miss');
  now += 31 * 60_000;
  assert.equal((await p.respond(req())).usage.cacheReadTokens, 0, 'expired → miss');
  const tiny = await p.respond(req({ prefix: 'short prefix' }));
  assert.equal(tiny.usage.cacheReadTokens + tiny.usage.cacheWriteTokens, 0, 'below 1,024 tokens → no caching');
});

test('prompt: real Adam prefix, ≥1,024 tokens unpadded, no scenario data; key has no secrets', () => {
  const p = buildStablePrefix();
  assert.equal(p.adamPromptAvailable, true);
  assert.ok(p.approxTokens >= 1024);
  assert.ok(!/2026-1[12]-\d\d|A0\d-E\d|"caseId"/.test(p.text), 'prefix must not contain timestamps or case data');
  assert.ok(buildSuffix({ id: 'A01', question: 'q', evidence: [] }, 1).includes('"caseId":"A01"'));
  const key = cacheKeyFor({ model: 'gpt-6-luna', promptHash: p.hash });
  assert.match(key, /^dev:gpt-6-luna:[0-9a-f]{16}:fixture$/);
});

test('request builders match the 2026-11-30 docs: Luna explicit breakpoint in a developer input_text; GPT-5.4 legacy only', () => {
  const r = buildLunaResponsesRequest({ prefix: 'p', suffix: 's', tier: 'flex', cacheKey: 'k' });
  assert.equal(r.schemaVerified, true);
  assert.equal(r.body.service_tier, 'flex');
  assert.deepEqual(r.body.prompt_cache_options, { mode: 'explicit', ttl: '30m' });
  assert.deepEqual(r.body.input[0], { role: 'developer', content: [{ type: 'input_text', text: 'p', prompt_cache_breakpoint: { mode: 'explicit' } }] });
  assert.deepEqual(r.body.input[1], { role: 'user', content: [{ type: 'input_text', text: 's' }] });
  assert.ok(!('instructions' in r.body), 'top-level instructions cannot hold a breakpoint');
  assert.deepEqual(r.body.tool_choice, { type: 'function', name: 'report_findings' });
  assert.equal(buildLunaResponsesRequest({ prefix: 'p', suffix: 's', tier: 'standard', cacheKey: 'k' }).body.service_tier, 'default');
  assert.throws(() => buildGpt54Request({ model: null, prefix: 'p', suffix: 's', cacheKey: 'k' }), /unresolved/);
  const b = buildGpt54Request({ model: 'gpt-5.4', prefix: 'p', suffix: 's', cacheKey: 'k' }).body;
  assert.ok(!('prompt_cache_options' in b));
  assert.ok(!('prompt_cache_breakpoint' in b.input[0].content[0]));
  assert.equal(b.prompt_cache_key, 'k');
  assert.equal(b.prompt_cache_retention, 'in_memory');
  assert.equal(b.service_tier, 'flex');
});

test('harness: offline run — baseline passes gates, flawed replay caught, zero network', async () => {
  const r = await runOffline({ write: false });
  assert.equal(r.network.attemptsBlocked, 0);
  assert.deepEqual(r.baseline.gates, { noCriticalErrors: true, noFabricatedEvidence: true, schemaValidity100: true, mandatoryFieldsAtLeast95: true });
  assert.equal(r.baseline.summary.casesAllMandatoryExact, 12);
  assert.ok(r.flawedReplay.summary.criticalErrors >= 10);
  assert.equal(r.flawedReplay.gates.noCriticalErrors, false);
  for (const id of ['A02', 'A03', 'A05', 'A10', 'A11', 'A12']) assert.ok(r.flawedReplay.criticalByCase[id].length > 0, id);
  assert.ok(r.flawedReplay.criticalByCase.A09.some((c) => /fabricated/.test(c)));
  assert.equal(r.simulatedPilot.ledgerSummary.openReservations, 0);
  assert.ok(r.simulatedPilot.economics.flexCachedUsd < r.simulatedPilot.economics.flexUncachedUsd);
  assert.equal(r.models['gpt-5.4'].startsWith('NOT RUN'), true);
});
