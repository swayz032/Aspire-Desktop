// Exact per-call charge in integer pico-USD (Addendum V1.1 §5).
//   ordinary input = total input − cache read − cache write   (never double counted)
//   output includes reasoning tokens where the provider bills them as output
//   Decisions: no output charge.
export class CostError extends Error {
  constructor(code, message) { super(`${code}: ${message}`); this.code = code; }
}

const nonNegInt = (v, name) => {
  if (!Number.isSafeInteger(v) || v < 0) throw new CostError('INVALID_USAGE', `${name} must be a non-negative integer`);
  return v;
};

/**
 * @param usage { inputTokens, cacheReadTokens, cacheWriteTokens, outputTokens }  (outputTokens already includes reasoning)
 * @param rate  pico-USD/token table from rates.mjs; null → unknown
 * @param ttl   '30m' | '12h' cache-write retention
 */
export function chargePico(usage, rate, ttl = '30m') {
  if (!rate) throw new CostError('UNKNOWN_RATE', 'no verified rate for this model/endpoint/tier');
  const input = nonNegInt(usage.inputTokens, 'inputTokens');
  const read = nonNegInt(usage.cacheReadTokens ?? 0, 'cacheReadTokens');
  const write = nonNegInt(usage.cacheWriteTokens ?? 0, 'cacheWriteTokens');
  const output = nonNegInt(usage.outputTokens ?? 0, 'outputTokens');
  if (read + write > input) throw new CostError('INVALID_USAGE', 'cache read + write exceed total input');
  const writeRate = ttl === '12h' ? rate.cacheWrite12h : rate.cacheWrite30m;
  if (write > 0 && writeRate === null) throw new CostError('UNKNOWN_RATE', `no ${ttl} cache-write rate`);
  const ordinary = input - read - write;
  const parts = {
    ordinaryInput: ordinary * rate.input,
    cacheRead: read * rate.cacheRead,
    cacheWrite: write * (writeRate ?? 0),
    output: output * rate.output,
  };
  return { totalPico: parts.ordinaryInput + parts.cacheRead + parts.cacheWrite + parts.output, parts, ordinaryInputTokens: ordinary };
}

/** Worst case for reservation: every input token billed as a cache write (the most expensive input
 *  class), plus the full output budget (reasoning included). */
export function worstCasePico({ inputTokens, maxOutputTokens }, rate, ttl = '30m') {
  if (!rate) throw new CostError('UNKNOWN_RATE', 'no verified rate for this model/endpoint/tier');
  const writeRate = ttl === '12h' ? rate.cacheWrite12h : rate.cacheWrite30m;
  const inputRate = Math.max(rate.input, writeRate ?? rate.input);
  return nonNegInt(inputTokens, 'inputTokens') * inputRate + nonNegInt(maxOutputTokens, 'maxOutputTokens') * rate.output;
}
