// Live OpenAI adapter for the FUTURE founder-approved pilot (Gate 4). NOT executed by this handoff.
// Request builders are pure so their shape can be reviewed and unit-tested offline. Field names follow
// Addendum V1.1 §4 and are marked UNVERIFIED until checked against the official docs + SDK schema at
// implementation time (no invented fields are sent blindly — sending is disabled).
export const SCHEMA_VERIFIED = false;

export class LiveDisabledError extends Error {
  constructor() { super('LIVE_DISABLED: live provider calls are not authorized by this handoff (Gate 4 needs founder approval).'); this.code = 'LIVE_DISABLED'; }
}

/** GPT-6 Luna, Responses API: stable prefix first, explicit cache control, tier per policy. */
export function buildLunaResponsesRequest({ prefix, suffix, tier, cacheKey, ttl = '30m', maxOutputTokens = 600, reasoning = 'low' }) {
  return {
    endpoint: '/v1/responses',
    body: {
      model: 'gpt-6-luna',
      service_tier: tier === 'flex' ? 'flex' : 'default',
      input: [
        { role: 'developer', content: [{ type: 'input_text', text: prefix }], prompt_cache_breakpoint: true },
        { role: 'user', content: [{ type: 'input_text', text: suffix }] },
      ],
      prompt_cache_options: { mode: 'explicit', ttl },
      prompt_cache_key: cacheKey,
      max_output_tokens: maxOutputTokens,
      reasoning: { effort: reasoning },
    },
    schemaVerified: SCHEMA_VERIFIED,
  };
}

/** GPT-5.4 baseline: legacy caching controls only (stable prompt_cache_key); newer cache fields are NOT sent. */
export function buildGpt54Request({ model, prefix, suffix, cacheKey, maxOutputTokens = 600 }) {
  if (!model) throw new Error('GPT-5.4 model ID unresolved — confirm the exact ID and entitlement first');
  return {
    endpoint: '/v1/responses',
    body: { model, input: [{ role: 'developer', content: prefix }, { role: 'user', content: suffix }], prompt_cache_key: cacheKey, max_output_tokens: maxOutputTokens },
    schemaVerified: SCHEMA_VERIFIED,
  };
}

/** Decisions (triage only): shared rubric/evidence in `input`, varied `questions`. Never authorizes actions. */
export function buildDecisionsRequest({ input, questions }) {
  return { endpoint: '/v1/decisions', body: { model: 'gpt-6-luna', input, questions }, schemaVerified: SCHEMA_VERIFIED };
}

/** Opaque cache key: environment/model/prompt-version/tenant partition — no secrets, no personal data. */
export const cacheKeyFor = ({ env = 'dev', model, promptHash, tenantPartition = 'fixture' }) => `${env}:${model}:${promptHash}:${tenantPartition}`;

export async function send() {
  throw new LiveDisabledError();
}
