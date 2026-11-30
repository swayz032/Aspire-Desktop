// Rate table for Test Adam cost accounting. DEV ONLY. Prices are USD per 1M tokens, stored as integer
// pico-USD per token (1 USD/M = 1,000,000 pico/token) so every charge is exact integer arithmetic.
// Source: Addendum V1.1 §5 "checked 2026-11-30 — reverify at implementation". A null rate = UNKNOWN:
// the budget guard refuses any request that would use it (fail closed; never guess a price).

export const RATE_TABLE_VERSION = 'addendum-v1.1-2026-11-30-unverified';

const perM = (usd) => (usd === null ? null : Math.round(usd * 1_000_000));

/** model → endpoint → tier → { input, cacheRead, cacheWrite30m, cacheWrite12h, output } in pico-USD/token. */
export const RATES = {
  'gpt-6-luna': {
    responses: {
      standard: { input: perM(0.10), cacheRead: perM(0.01), cacheWrite30m: perM(0.125), cacheWrite12h: perM(0.25), output: perM(0.50) },
      flex: { input: perM(0.05), cacheRead: perM(0.005), cacheWrite30m: perM(0.0625), cacheWrite12h: perM(0.125), output: perM(0.25) },
    },
    // Decisions: no output charge (Addendum §5); no assumed Flex tier.
    decisions: { standard: { input: perM(0.10), cacheRead: perM(0.01), cacheWrite30m: perM(0.125), cacheWrite12h: null, output: 0 } },
  },
  // Baseline candidate: exact ID, entitlement, free allowance and price are UNVERIFIED (Gate 1 finding).
  'gpt-5.4': { responses: { standard: null, flex: null } },
  // Optional comparator: not priced in the addendum → unknown until verified.
  'gpt-6.1-sol': { responses: { standard: null, flex: null } },
};

export function rateFor(model, endpoint, tier) {
  const r = RATES[model]?.[endpoint]?.[tier];
  return r === undefined ? null : r;
}

export const picoToUsd = (pico) => pico / 1e12;
export const usdToPico = (usd) => Math.round(usd * 1e12);
