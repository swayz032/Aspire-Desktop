// Rate table for Test Adam cost accounting. DEV ONLY. Prices are USD per 1M tokens, stored as integer
// pico-USD per token (1 USD/M = 1,000,000 pico/token) so every charge is exact integer arithmetic.
// A null rate = UNKNOWN: the budget guard refuses any request that would use it (fail closed).
//
// Verified 2026-11-30 against the official pages (short context ≤ 272K input tokens only):
//   https://developers.openai.com/api/docs/pricing?latest-pricing=flex   (Standard + Flex tables)
//   https://developers.openai.com/api/docs/models/gpt-6-luna
//   https://developers.openai.com/api/docs/guides/prompt-caching        (write/read multipliers by model)
//   https://developers.openai.com/api/docs/guides/decisions             (no output charge)
// Re-verify before any later pilot; prices change.

export const RATE_TABLE_VERSION = 'openai-pricing-2026-11-30-verified';
/** Above this many input tokens the long-context rates apply — not in this table → refused. */
export const SHORT_CONTEXT_MAX_INPUT_TOKENS = 272_000;

const perM = (usd) => (usd === null ? null : Math.round(usd * 1_000_000));
const row = (input, cacheRead, cacheWrite30m, cacheWrite12h, output) =>
  ({ input: perM(input), cacheRead: perM(cacheRead), cacheWrite30m: perM(cacheWrite30m), cacheWrite12h: perM(cacheWrite12h), output: perM(output) });

/** model → endpoint → tier → { input, cacheRead, cacheWrite30m, cacheWrite12h, output } in pico-USD/token. */
export const RATES = {
  // GPT-5.6+ caching: writes billed at 1.25× (30m) / 2.5× (12h) ordinary input, reads 0.1×.
  'gpt-6-luna': {
    responses: {
      standard: row(0.10, 0.01, 0.125, 0.25, 0.50),
      flex: row(0.05, 0.005, 0.0625, 0.125, 0.25),
    },
    // Decisions: same input/cache rates, output not charged; no 12h write rate published → unknown.
    decisions: { standard: row(0.10, 0.01, 0.125, null, 0) },
  },
  // Earlier-model caching: no cache-write charge (writes are ordinary input), no 12h option.
  'gpt-5.4': {
    responses: {
      standard: row(2.50, 0.25, 2.50, null, 15.00),
      flex: row(1.25, 0.13, 1.25, null, 7.50),
    },
  },
  // Optional comparator — priced, but NOT in the approved pilot (tier approval stops it).
  'gpt-6.1-sol': {
    responses: {
      standard: row(2.00, 0.10, 2.50, 5.00, 10.00),
      flex: row(1.00, 0.05, 1.25, 2.50, 5.00),
    },
  },
};

export function rateFor(model, endpoint, tier) {
  const r = RATES[model]?.[endpoint]?.[tier];
  return r === undefined ? null : r;
}

export const picoToUsd = (pico) => pico / 1e12;
export const usdToPico = (usd) => Math.round(usd * 1e12);
