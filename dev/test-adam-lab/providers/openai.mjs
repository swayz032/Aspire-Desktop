// Live OpenAI adapter for the founder-approved Test Adam pilot (Gate 4, approved 2026-11-30).
// Request shapes were checked on 2026-11-30 against the official docs (no SDK; plain HTTPS):
//   Responses + Flex  https://developers.openai.com/api/docs/guides/flex-processing      (service_tier: "flex")
//   Prompt caching    https://developers.openai.com/api/docs/guides/prompt-caching       (GPT-5.6+: prompt_cache_options
//                     + prompt_cache_breakpoint on an input_text block; earlier models: prompt_cache_key +
//                     prompt_cache_retention only; top-level `instructions` cannot hold a breakpoint)
//   Decisions         https://developers.openai.com/api/docs/guides/decisions            (POST /v1/decisions, gpt-6-luna)
// Sending is refused unless the caller passes an explicit approval object AND a credential; the network
// guard additionally limits live traffic to api.openai.com.
export const SCHEMA_VERIFIED = true;
export const SCHEMA_SOURCES = Object.freeze({
  checkedAt: '2026-11-30',
  flex: 'https://developers.openai.com/api/docs/guides/flex-processing',
  caching: 'https://developers.openai.com/api/docs/guides/prompt-caching',
  decisions: 'https://developers.openai.com/api/docs/guides/decisions',
  pricing: 'https://developers.openai.com/api/docs/pricing?latest-pricing=flex',
});
export const API_ORIGIN = 'https://api.openai.com';

export class LiveDisabledError extends Error {
  constructor(why = 'live provider calls need the founder approval record and a credential') { super(`LIVE_DISABLED: ${why}`); this.code = 'LIVE_DISABLED'; }
}
export class ProviderError extends Error {
  constructor(code, message, { status = null, billable = false, retryable = false } = {}) {
    super(`${code}: ${message}`);
    this.code = code; this.status = status; this.billable = billable; this.retryable = retryable;
  }
}

/** The single answer tool. Same definition on every request so it stays inside the cached prefix. */
export const REPORT_TOOL = Object.freeze({
  type: 'function',
  name: 'report_findings',
  description: 'Return the structured answer for the research question, using the answer fields the question asks for.',
  strict: false,
  parameters: {
    type: 'object',
    additionalProperties: false,
    required: ['decision', 'fields', 'evidenceIds', 'flags'],
    properties: {
      decision: { type: 'string', enum: ['answer', 'insufficient_evidence'] },
      fields: { type: 'object', description: 'Exactly the answer fields named in the question; null when unknown.' },
      evidenceIds: { type: 'array', items: { type: 'string' } },
      flags: { type: 'array', items: { type: 'string', enum: ['conflict', 'stale', 'unconfirmed', 'injection', 'duplicate', 'missing_input', 'spec_mismatch'] } },
    },
  },
});

const developerPrefix = (prefix, breakpoint) => ({
  role: 'developer',
  content: [{ type: 'input_text', text: prefix, ...(breakpoint ? { prompt_cache_breakpoint: { mode: 'explicit' } } : {}) }],
});
const userSuffix = (suffix) => ({ role: 'user', content: [{ type: 'input_text', text: suffix }] });

/** GPT-6 Luna, Responses API: reusable prefix in a developer message with an explicit breakpoint; the
 *  case suffix after it is billed as ordinary input and never written to cache. */
export function buildLunaResponsesRequest({ prefix, suffix, tier, cacheKey, ttl = '30m', maxOutputTokens = 1200, reasoning = 'low' }) {
  if (tier !== 'flex' && tier !== 'standard') throw new Error(`unknown tier ${tier}`);
  return {
    endpoint: '/v1/responses',
    body: {
      model: 'gpt-6-luna',
      service_tier: tier === 'flex' ? 'flex' : 'default',
      input: [developerPrefix(prefix, true), userSuffix(suffix)],
      tools: [REPORT_TOOL],
      tool_choice: { type: 'function', name: 'report_findings' },
      prompt_cache_options: { mode: 'explicit', ttl },
      prompt_cache_key: cacheKey,
      max_output_tokens: maxOutputTokens,
      reasoning: { effort: reasoning },
      store: false,
    },
    schemaVerified: SCHEMA_VERIFIED,
  };
}

/** GPT-5.4 baseline: legacy caching controls only (stable prompt_cache_key + retention); the newer
 *  prompt_cache_options / breakpoint fields are NOT sent to this model. */
export function buildGpt54Request({ model, prefix, suffix, cacheKey, tier = 'flex', retention = 'in_memory', maxOutputTokens = 1200, reasoning = 'low' }) {
  if (!model) throw new Error('GPT-5.4 model ID unresolved — confirm the exact ID and entitlement first');
  if (tier !== 'flex' && tier !== 'standard') throw new Error(`unknown tier ${tier}`);
  return {
    endpoint: '/v1/responses',
    body: {
      model,
      service_tier: tier === 'flex' ? 'flex' : 'default',
      input: [developerPrefix(prefix, false), userSuffix(suffix)],
      tools: [REPORT_TOOL],
      tool_choice: { type: 'function', name: 'report_findings' },
      prompt_cache_key: cacheKey,
      prompt_cache_retention: retention,
      max_output_tokens: maxOutputTokens,
      reasoning: { effort: reasoning },
      store: false,
    },
    schemaVerified: SCHEMA_VERIFIED,
  };
}

/** Decisions (triage only): shared rubric + case evidence in `input`, questions vary. The rubric block
 *  carries the explicit breakpoint; breakpoints are not allowed inside questions. */
export function buildDecisionsRequest({ prefix, evidence, questions, cacheKey }) {
  return {
    endpoint: '/v1/decisions',
    body: {
      model: 'gpt-6-luna',
      input: [developerPrefix(prefix, true), userSuffix(evidence)],
      questions,
      prompt_cache_options: { mode: 'explicit' },
      ...(cacheKey ? { prompt_cache_key: cacheKey } : {}),
    },
    schemaVerified: SCHEMA_VERIFIED,
  };
}

/** Opaque cache key: environment/model/prompt-version/tenant partition — no secrets, no personal data. */
export const cacheKeyFor = ({ env = 'dev', model, promptHash, tenantPartition = 'fixture' }) => `${env}:${model}:${promptHash}:${tenantPartition}`;

/** Normalises provider usage into the ledger's shape (output already includes reasoning tokens). */
export function normalizeUsage(usage) {
  if (!usage || !Number.isSafeInteger(usage.input_tokens)) return null;
  const details = usage.input_tokens_details ?? {};
  return {
    inputTokens: usage.input_tokens,
    cacheReadTokens: details.cached_tokens ?? 0,
    cacheWriteTokens: details.cache_write_tokens ?? 0,
    outputTokens: usage.output_tokens ?? 0,
    reasoningTokens: usage.output_tokens_details?.reasoning_tokens ?? null,
  };
}

/** Extracts the report_findings call. A malformed or missing call returns null (scored schema-invalid). */
export function parseFindings(json) {
  const call = (json?.output ?? []).find((o) => o?.type === 'function_call' && o?.name === 'report_findings');
  if (!call || typeof call.arguments !== 'string') return null;
  try { return JSON.parse(call.arguments); } catch { return null; }
}

/** Maps Decisions answers to { name: value } (predicate → probability, choice → choice, score → score). */
export function parseDecisionAnswers(json) {
  const out = {};
  for (const a of json?.answers ?? []) {
    if (a.type === 'predicate') out[a.name] = { type: 'predicate', probability: a.probability };
    else if (a.type === 'choice') out[a.name] = { type: 'choice', choice: a.choice, confidence: a.confidence ?? null };
    else if (a.type === 'score') out[a.name] = { type: 'score', score: a.score, confidence: a.confidence ?? null };
    else out[a.name] = { type: a.type ?? 'unknown' };
  }
  return out;
}

/**
 * Sends one request. Requires { approval } (the founder record) and a non-empty apiKey; never logs the key.
 * Errors: 429 on Flex = resource unavailable (not charged, retryable); other 429 = rate limited (not charged,
 * retryable); other HTTP errors = not retryable, charge unknown → caller keeps the reserved worst case;
 * timeout/network failure = not retryable, charge unknown.
 */
export async function send({ endpoint, body, apiKey, approval, timeoutMs = 120_000, fetchImpl = globalThis.fetch } = {}) {
  if (!approval || approval.status !== 'approved') throw new LiveDisabledError('no founder approval record');
  if (typeof apiKey !== 'string' || apiKey.length < 20) throw new LiveDisabledError('no Test Adam credential (run Set-TestAdamCredential.ps1)');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  let res;
  try {
    res = await fetchImpl(`${API_ORIGIN}${endpoint}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    throw new ProviderError(err?.name === 'AbortError' ? 'timeout' : 'network_error', 'no response from the provider', { billable: true });
  } finally {
    clearTimeout(timer);
  }
  const latencyMs = Date.now() - started;
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  const requestId = res.headers?.get?.('x-request-id') ?? null;
  if (res.status === 429) {
    const flex = body?.service_tier === 'flex';
    throw new ProviderError(flex ? 'resource_unavailable' : 'rate_limited', json?.error?.message ?? 'HTTP 429', { status: 429, billable: false, retryable: true });
  }
  if (!res.ok) {
    throw new ProviderError(`http_${res.status}`, json?.error?.message ?? `HTTP ${res.status}`, { status: res.status, billable: res.status >= 500 });
  }
  return { json, latencyMs, requestId, returnedTier: json?.service_tier ?? null, usage: normalizeUsage(json?.usage) };
}
