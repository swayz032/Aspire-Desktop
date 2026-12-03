// Deterministic fake provider for offline runs. Simulates prompt-cache behaviour and Flex availability so
// the ledger, budget guard and retry policy can be exercised with zero network and zero spend.
// It NEVER generates research facts: answers are replayed from a supplied replay map (or omitted).
import { createHash } from 'node:crypto';
import { approxTokens } from '../prompt.mjs';

const MIN_CACHE_TOKENS = 1024;
const TTL_MS = { '30m': 30 * 60_000, '12h': 12 * 3_600_000 };

/**
 * @param opts.replay      { [caseId]: output } — recorded/fixture outputs to return
 * @param opts.flexFailures number of leading Flex calls that fail with resource_unavailable
 * @param opts.now         () => ms (injected clock)
 */
export function createFakeProvider({ replay = {}, flexFailures = 0, now = () => Date.now() } = {}) {
  const cache = new Map(); // key → { expires }
  let flexFails = flexFailures;
  const calls = [];

  async function respond(req) {
    calls.push(req);
    if (req.tier === 'flex' && flexFails > 0) {
      flexFails -= 1;
      throw Object.assign(new Error('Flex capacity unavailable'), { code: 'resource_unavailable' });
    }
    const prefixTokens = approxTokens(req.prefix);
    const suffixTokens = approxTokens(req.suffix);
    const inputTokens = prefixTokens + suffixTokens + (req.questionTokens ?? 0);
    let cacheReadTokens = 0;
    let cacheWriteTokens = 0;
    const cacheable = req.cacheMode !== 'off' && prefixTokens >= MIN_CACHE_TOKENS;
    if (cacheable) {
      // Partition by model + opaque cache key + exact prefix bytes; any prefix change is a different entry.
      const key = createHash('sha256').update(`${req.model}|${req.cacheKey}|${req.prefix}`).digest('hex');
      const hit = cache.get(key);
      if (hit && hit.expires > now()) cacheReadTokens = prefixTokens;
      else { cacheWriteTokens = prefixTokens; cache.set(key, { expires: now() + TTL_MS[req.ttl ?? '30m'] }); }
    }
    const output = replay[req.caseId] ?? null;
    const outputTokens = req.endpoint === 'decisions' ? 0 : output ? approxTokens(JSON.stringify(output)) : 0;
    return {
      output,
      returnedTier: req.tier,
      usage: { inputTokens, cacheReadTokens, cacheWriteTokens, outputTokens, reasoningTokens: 0 },
    };
  }
  return { respond, calls };
}
