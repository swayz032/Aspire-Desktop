// Bounded Flex retry (Addendum V1.1 §3): exponential backoff with full jitter, capped attempts and wall
// time. Retries only resource-unavailable / rate-limit responses, never changes the processing tier
// (Standard fallback is OFF), and never re-issues a request the caller has not re-reserved.
export const RETRYABLE = new Set(['resource_unavailable', 'rate_limited']);

/**
 * @param attemptFn  async (attemptIndex) => result | throws { code }
 * @param opts       { maxRetries=2, baseMs=500, capMs=8000, wallTimeMs=30000, random=Math.random, sleep, now }
 */
export async function withFlexRetry(attemptFn, opts = {}) {
  const { maxRetries = 2, baseMs = 500, capMs = 8000, wallTimeMs = 30_000, random = Math.random, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = () => Date.now() } = opts;
  const started = now();
  const log = [];
  for (let attempt = 0; ; attempt += 1) {
    try {
      const result = await attemptFn(attempt);
      log.push({ attempt, status: 'ok' });
      return { result, attempts: log };
    } catch (err) {
      const code = err?.code ?? 'error';
      log.push({ attempt, status: code });
      if (!RETRYABLE.has(code) || attempt >= maxRetries) throw Object.assign(err, { attempts: log });
      const delay = Math.floor(random() * Math.min(capMs, baseMs * 2 ** attempt));
      if (now() - started + delay > wallTimeMs) throw Object.assign(new Error('RETRY_WALL_TIME: giving up within the time budget'), { code: 'retry_wall_time', attempts: log });
      await sleep(delay);
    }
  }
}
