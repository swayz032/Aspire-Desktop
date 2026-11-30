// Budget guard + ledger for Test Adam (Addendum V1.1 §5). All paid features default OFF.
// Reservations are atomic: a lock file serialises reserve/settle across processes, and the worst-case
// charge is reserved BEFORE a request is sent. Caps are hard stops in this process; provider-side
// budgets/alerts are supplementary, not guarantees.
import { existsSync, mkdirSync, openSync, closeSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { chargePico, worstCasePico } from './cost.mjs';
import { RATE_TABLE_VERSION, SHORT_CONTEXT_MAX_INPUT_TOKENS, rateFor, usdToPico } from './rates.mjs';

export class BudgetError extends Error {
  constructor(code, message) { super(`${code}: ${message}`); this.code = code; }
}

export const DEFAULT_CAPS = Object.freeze({
  aggregateUsd: 1.0,
  perRunUsd: 0.25,
  perDayUsd: 0.25,
  maxRequests: 30,
  maxUniqueSearches: 12,
  maxConcurrent: 1,
  maxRetries: 2,
});

/** In-memory store for tests; file store for real runs (atomic rename + lock file). */
export function memoryStore(initial = null) {
  let state = initial ?? { records: [], reservations: {}, searches: [] };
  return { read: () => structuredClone(state), write: (s) => { state = structuredClone(s); }, withLock: (fn) => fn() };
}

export function fileStore(path) {
  const lock = `${path}.lock`;
  return {
    read: () => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { records: [], reservations: {}, searches: [] }),
    write: (s) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(`${path}.tmp`, JSON.stringify(s, null, 2)); renameSync(`${path}.tmp`, path); },
    withLock: (fn) => {
      mkdirSync(dirname(path), { recursive: true });
      let fd;
      try { fd = openSync(lock, 'wx'); } catch { throw new BudgetError('LEDGER_LOCKED', 'another process holds the budget lock'); }
      try { return fn(); } finally { closeSync(fd); unlinkSync(lock); }
    },
  };
}

/**
 * @param opts.live          { enabled:boolean, approvedTiers: { [model]: string[] } } — live OFF by default
 * @param opts.store         memoryStore()/fileStore()
 * @param opts.clock         () => ISO string (injected for tests)
 */
export function createBudgetGuard({ caps = DEFAULT_CAPS, live = { enabled: false, approvedTiers: {} }, store = memoryStore(), clock = () => new Date().toISOString(), allowPaidSearch = false } = {}) {
  const capPico = { aggregate: usdToPico(caps.aggregateUsd), perRun: usdToPico(caps.perRunUsd), perDay: usdToPico(caps.perDayUsd) };
  const day = (iso) => iso.slice(0, 10);
  const committed = (s, pred) =>
    s.records.filter(pred).reduce((n, r) => n + (r.actualPico ?? r.estimatedPico ?? 0), 0)
    + Object.values(s.reservations).filter(pred).reduce((n, r) => n + r.worstCasePico, 0);

  function reserve({ runId, scenarioId, model, endpoint, tier, inputTokens, maxOutputTokens, ttl = '30m', attempt = 0, standardFallback = false }) {
    if (!live.enabled) throw new BudgetError('LIVE_DISABLED', 'paid requests are off; run offline or obtain founder approval');
    if (standardFallback) throw new BudgetError('FALLBACK_DISABLED', 'automatic Standard fallback is OFF');
    if (!(live.approvedTiers[model] ?? []).includes(tier)) throw new BudgetError('TIER_NOT_APPROVED', `${model} ${tier} is not approved`);
    if (attempt > caps.maxRetries) throw new BudgetError('RETRY_CAP', `more than ${caps.maxRetries} retries`);
    if (inputTokens > SHORT_CONTEXT_MAX_INPUT_TOKENS) throw new BudgetError('LONG_CONTEXT_UNPRICED', `more than ${SHORT_CONTEXT_MAX_INPUT_TOKENS} input tokens uses long-context rates, which this table does not hold`);
    const rate = rateFor(model, endpoint, tier);
    if (!rate) throw new BudgetError('UNKNOWN_RATE', `no verified rate for ${model}/${endpoint}/${tier}`);
    const worst = worstCasePico({ inputTokens, maxOutputTokens }, rate, ttl);
    return store.withLock(() => {
      const s = store.read();
      const now = clock();
      if (Object.keys(s.reservations).length >= caps.maxConcurrent) throw new BudgetError('CONCURRENCY_CAP', 'one request at a time');
      if (s.records.length + Object.keys(s.reservations).length >= caps.maxRequests) throw new BudgetError('REQUEST_CAP', `max ${caps.maxRequests} requests`);
      if (committed(s, () => true) + worst > capPico.aggregate) throw new BudgetError('AGGREGATE_CAP', 'aggregate pilot cap reached');
      if (committed(s, (r) => r.runId === runId) + worst > capPico.perRun) throw new BudgetError('RUN_CAP', 'per-run cap reached');
      if (committed(s, (r) => day(r.at) === day(now)) + worst > capPico.perDay) throw new BudgetError('DAY_CAP', 'daily cap reached');
      const id = `R${s.records.length + Object.keys(s.reservations).length + 1}-${runId}`;
      s.reservations[id] = { id, runId, scenarioId, model, endpoint, tier, ttl, attempt, at: now, worstCasePico: worst, rateVersion: RATE_TABLE_VERSION };
      store.write(s);
      return s.reservations[id];
    });
  }

  /** Settles a reservation with the provider's usage (or a failure). Billable failures are recorded too. */
  function settle(reservationId, { usage = null, status, returnedTier = null, latencyMs = null, hashes = {}, fixtureRevision = null, billable = true, error = null }) {
    return store.withLock(() => {
      const s = store.read();
      const r = s.reservations[reservationId];
      if (!r) throw new BudgetError('UNKNOWN_RESERVATION', reservationId);
      delete s.reservations[reservationId];
      const rate = rateFor(r.model, r.endpoint, r.tier);
      // Usage unknown (e.g. timeout) → charge stays the reserved worst case until reconciled.
      const charge = usage ? chargePico(usage, rate, r.ttl) : null;
      const record = {
        ...r, status, error, requestedTier: r.tier, returnedTier, latencyMs, fixtureRevision, ...hashes,
        inputTokens: usage?.inputTokens ?? null, cacheReadTokens: usage?.cacheReadTokens ?? null, cacheWriteTokens: usage?.cacheWriteTokens ?? null,
        outputTokens: usage?.outputTokens ?? null, reasoningTokens: usage?.reasoningTokens ?? null,
        ordinaryInputTokens: charge?.ordinaryInputTokens ?? null,
        estimatedPico: billable ? (charge?.totalPico ?? r.worstCasePico) : 0,
        actualPico: null, // filled only when reconciled against the provider invoice
        eligibleCreditsPico: null,
        reconciled: false,
      };
      s.records.push(record);
      store.write(s);
      return record;
    });
  }

  function reserveSearch(runId, queryHash) {
    if (!allowPaidSearch) throw new BudgetError('SEARCH_DISABLED', 'paid external search is off; replay the frozen corpus');
    return store.withLock(() => {
      const s = store.read();
      if (s.searches.some((q) => q.queryHash === queryHash)) throw new BudgetError('DUPLICATE_SEARCH', 'identical search already run');
      if (s.searches.length >= caps.maxUniqueSearches) throw new BudgetError('SEARCH_CAP', `max ${caps.maxUniqueSearches} unique searches`);
      s.searches.push({ runId, queryHash, at: clock() });
      store.write(s);
      return true;
    });
  }

  const summary = () => {
    const s = store.read();
    const total = s.records.reduce((n, r) => n + (r.actualPico ?? r.estimatedPico ?? 0), 0);
    return { requests: s.records.length, openReservations: Object.keys(s.reservations).length, estimatedUsd: total / 1e12, searches: s.searches.length };
  };

  return { reserve, settle, reserveSearch, summary, caps, read: () => store.read() };
}
