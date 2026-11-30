// Test Adam offline benchmark harness (Addendum V1.1 Gates 2–3). DEV ONLY.
//   node harness.mjs                 → offline run (network denied), writes reports/offline-report.json
//   node harness.mjs --mode live …   → delegates to live.mjs (founder-approved pilot, pilot.approval.json)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { createBudgetGuard, memoryStore } from './budget.mjs';
import { chargePico } from './cost.mjs';
import { installNetworkGuard } from './net.mjs';
import { createFakeProvider } from './providers/fake.mjs';
import { buildDecisionsRequest, buildLunaResponsesRequest, cacheKeyFor } from './providers/openai.mjs';
import { DECISION_QUESTIONS } from './live.mjs';
import { buildStablePrefix, buildSuffix, RUBRIC, TOOL_SCHEMAS } from './prompt.mjs';
import { RATE_TABLE_VERSION, rateFor } from './rates.mjs';
import { withFlexRetry } from './retry.mjs';
import { runAdamVerifier, runBaseline } from './baseline.mjs';
import { releaseGates, scoreRun } from './score.mjs';

const HERE = import.meta.dirname;
const load = (p) => JSON.parse(readFileSync(join(HERE, p), 'utf8'));
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const usd = (pico) => Number((pico / 1e12).toFixed(6));

/** Simulated Luna pilot through the fake provider: exercises budget guard, ledger, cache and Flex retry. */
async function simulatePilot(corpus, prefix, { flexFailures = 1 } = {}) {
  let t = Date.parse(corpus.clock);
  const clock = () => new Date(t).toISOString();
  const guard = createBudgetGuard({ live: { enabled: true, approvedTiers: { 'gpt-6-luna': ['flex'] } }, store: memoryStore(), clock });
  const provider = createFakeProvider({ flexFailures, now: () => t });
  const cacheKey = cacheKeyFor({ model: 'gpt-6-luna', promptHash: prefix.hash });
  const rows = [];
  for (const c of corpus.cases) {
    const suffix = buildSuffix(c, corpus.fixtureRevision, corpus.clock);
    const inputTokens = Math.ceil((prefix.text.length + suffix.length) / 4);
    const { result, attempts } = await withFlexRetry(async (attempt) => {
      const r = guard.reserve({ runId: 'sim-1', scenarioId: c.id, model: 'gpt-6-luna', endpoint: 'responses', tier: 'flex', inputTokens, maxOutputTokens: 600, attempt });
      try {
        const res = await provider.respond({ caseId: c.id, model: 'gpt-6-luna', endpoint: 'responses', tier: 'flex', prefix: prefix.text, suffix, cacheKey, cacheMode: 'explicit', ttl: '30m' });
        return guard.settle(r.id, { usage: { ...res.usage, outputTokens: 180 }, status: 'ok', returnedTier: res.returnedTier, latencyMs: 0, fixtureRevision: corpus.fixtureRevision,
          hashes: { promptHash: prefix.hash, toolSchemaHash: sha(TOOL_SCHEMAS), rubricHash: sha(RUBRIC) } });
      } catch (err) {
        // A resource-unavailable Flex response is recorded as a non-billable failed attempt.
        guard.settle(r.id, { usage: null, status: err.code ?? 'error', billable: false, error: err.message });
        throw err;
      }
    }, { sleep: async (ms) => { t += ms; }, random: () => 0.5 });
    rows.push({ caseId: c.id, attempts: attempts.length, cacheRead: result.cacheReadTokens, cacheWrite: result.cacheWriteTokens, estimatedPico: result.estimatedPico });
    t += 2_000;
  }
  // Price the SAME usage three ways for the economics comparison (no extra provider calls).
  const usage = guard.read().records.filter((r) => r.status === 'ok');
  const total = (tier, cached) => usage.reduce((n, r) => {
    const rate = rateFor('gpt-6-luna', 'responses', tier);
    const u = cached ? r : { inputTokens: r.inputTokens, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: r.outputTokens };
    return n + chargePico({ inputTokens: u.inputTokens, cacheReadTokens: u.cacheReadTokens, cacheWriteTokens: u.cacheWriteTokens, outputTokens: u.outputTokens }, rate).totalPico;
  }, 0);
  const standardUncached = total('standard', false);
  const flexUncached = total('flex', false);
  const flexCached = total('flex', true);
  return {
    simulated: true,
    note: 'Fake provider, approximate token counts (≈4 chars/token). Demonstrates accounting and policy only — NOT a benchmark, NOT billed.',
    ledgerSummary: guard.summary(),
    records: guard.read().records.map(({ id, scenarioId, status, attempt, requestedTier, returnedTier, inputTokens, cacheReadTokens, cacheWriteTokens, ordinaryInputTokens, outputTokens, estimatedPico, promptHash }) =>
      ({ id, scenarioId, status, attempt, requestedTier, returnedTier, inputTokens, cacheReadTokens, cacheWriteTokens, ordinaryInputTokens, outputTokens, estimatedUsd: usd(estimatedPico), promptHash })),
    perCase: rows,
    economics: { standardUncachedUsd: usd(standardUncached), flexUncachedUsd: usd(flexUncached), flexCachedUsd: usd(flexCached), flexCachedVsStandardUncached: Number((1 - flexCached / standardUncached).toFixed(3)) },
  };
}

export async function runOffline({ write = true } = {}) {
  const net = installNetworkGuard();
  try {
    const corpus = load('corpus/cases.json');
    const gold = load('gold/gold.json');
    const prefix = buildStablePrefix();
    const adam = runAdamVerifier(corpus.cases);
    const baseline = runBaseline(corpus, { adamVerifier: adam.results });
    const flawed = load('replays/flawed.json').outputs;
    const baselineScore = scoreRun(corpus, gold, baseline);
    const flawedScore = scoreRun(corpus, gold, flawed);
    const pilot = await simulatePilot(corpus, prefix);

    // Adam production verifier vs gold on the conflict case (read-only finding, backend untouched).
    const adamFindings = corpus.cases.filter((c) => c.kind === 'price_conflict').map((c) => ({
      caseId: c.id,
      goldConflict: gold.cases[c.id].fields.priceConflict,
      adamConflictCount: adam.results[c.id]?.conflict_count ?? null,
      adamStatus: adam.results[c.id]?.status ?? null,
      agrees: adam.available ? (adam.results[c.id]?.conflict_count > 0) === gold.cases[c.id].fields.priceConflict : null,
    }));

    const sampleDecisions = buildDecisionsRequest({ prefix: '[stable prefix omitted]', evidence: JSON.stringify({ caseId: corpus.cases[4].id, evidence: corpus.cases[4].evidence }), questions: DECISION_QUESTIONS, cacheKey: cacheKeyFor({ model: 'gpt-6-luna', promptHash: prefix.hash }) });
    const sampleLuna = buildLunaResponsesRequest({ prefix: '[stable prefix omitted]', suffix: '[case suffix omitted]', tier: 'flex', cacheKey: cacheKeyFor({ model: 'gpt-6-luna', promptHash: prefix.hash }) });

    const report = {
      kind: 'test-adam-offline-report',
      generatedAt: new Date().toISOString(),
      corpusVersion: corpus.corpusVersion,
      goldVersion: gold.goldVersion,
      goldStatus: gold.authoredBy,
      rateTableVersion: RATE_TABLE_VERSION,
      prefix: { hash: prefix.hash, adamPromptHash: prefix.adamPromptHash, adamPromptAvailable: prefix.adamPromptAvailable, approxTokens: prefix.approxTokens, meetsCacheMinimum: prefix.approxTokens >= 1024 },
      network: { attemptsBlocked: net.attempts.length, attempts: net.attempts },
      adamVerifier: { available: adam.available, reason: adam.reason, findings: adamFindings },
      baseline: { summary: baselineScore.summary, gates: releaseGates(baselineScore.summary), cases: baselineScore.cases },
      flawedReplay: { summary: flawedScore.summary, gates: releaseGates(flawedScore.summary), criticalByCase: Object.fromEntries(flawedScore.cases.map((c) => [c.caseId, c.critical])) },
      simulatedPilot: pilot,
      models: { 'gpt-6-luna': 'NOT RUN in offline mode — live results come from live.mjs reports', 'gpt-5.4': 'NOT RUN in offline mode — live results come from live.mjs reports', 'gpt-6.1-sol': 'NOT RUN — optional comparator, not in the approved pilot' },
      requestShapes: { luna: sampleLuna, decisions: sampleDecisions },
    };
    if (write) {
      mkdirSync(join(HERE, 'reports'), { recursive: true });
      writeFileSync(join(HERE, 'reports', 'offline-report.json'), `${JSON.stringify(report, null, 2)}\n`);
    }
    return report;
  } finally {
    net.restore();
  }
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const mode = process.argv.includes('--mode') ? process.argv[process.argv.indexOf('--mode') + 1] : 'offline';
  if (mode === 'live') {
    const { main } = await import('./live.mjs');
    process.exit(await main(process.argv));
  }
  if (mode !== 'offline') {
    console.error(`unknown mode ${mode}`);
    process.exit(2);
  }
  const r = await runOffline();
  const b = r.baseline.summary;
  const f = r.flawedReplay.summary;
  console.log(`baseline: ${b.casesAllMandatoryExact}/${b.cases} cases exact, critical=${b.criticalErrors}, fabricated=${b.fabricatedEvidence}, schema=${b.schemaValidity}`);
  console.log(`flawed replay: critical=${f.criticalErrors} (scorer must catch them)`);
  console.log(`adam verifier: available=${r.adamVerifier.available} findings=${JSON.stringify(r.adamVerifier.findings)}`);
  console.log(`network attempts blocked: ${r.network.attemptsBlocked}`);
  console.log(`simulated pilot economics: ${JSON.stringify(r.simulatedPilot.economics)} ledger=${JSON.stringify(r.simulatedPilot.ledgerSummary)}`);
  console.log('report: reports/offline-report.json');
}
