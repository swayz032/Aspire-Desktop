// Development-only provisioning for the private Test Tim agent (Magic Canvas V1.1, ENG-12).
//
// Usage (from this folder):   node provision.mjs --dry-run   |   node provision.mjs
//
// - Reads ELEVENLABS_API_KEY from THIS folder's gitignored .env only (never the shell default key).
// - Refuses to run against a different account than the one recorded in provider-state.json.
// - Uploads the six synthetic RAG docs once, waits for indexing, then creates the agent (or
//   PATCHes it when provider-state.json already holds an agent ID). No create retries.
// - Never prints the API key or signed URLs. Starts no conversation and makes no speech.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const API = 'https://api.elevenlabs.io';
const STATE_PATH = join(HERE, 'provider-state.json');
const EMBEDDING_MODEL = 'e5_mistral_7b_instruct'; // CLI 1.14.2 OpenAPI rejects qwen3_embedding_4b; e5 is valid in both spec and skill docs
const DRY_RUN = process.argv.includes('--dry-run');
// --replace-changed: upload a changed RAG doc as a NEW document and attach only it. The old one is recorded as
// superseded and detached from the agent, never deleted (delete it in the dashboard if you want it gone).
const REPLACE_CHANGED = process.argv.includes('--replace-changed');
// No origin allowlist: the ElevenLabs dashboard rejects 'localhost' and raw IPs ("Hostname must consist of
// a domain and an optional port") and then refuses to publish ANY dashboard edit. Privacy comes from
// enable_auth: sessions need a short-lived signed URL that only the loopback-only local broker can mint.
const LOCAL_ORIGINS = [];

function readLabKey() {
  const envPath = join(HERE, '.env');
  if (!existsSync(envPath)) throw new Error('Missing dev/test-tim-lab/.env (run onboarding first).');
  const line = readFileSync(envPath, 'utf8').split(/\r?\n/).find((l) => l.startsWith('ELEVENLABS_API_KEY='));
  const key = line?.slice('ELEVENLABS_API_KEY='.length).trim();
  if (!key) throw new Error('ELEVENLABS_API_KEY missing from dev/test-tim-lab/.env');
  return key;
}

const KEY = readLabKey();

async function api(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { 'xi-api-key': KEY, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* non-JSON error body */ }
  if (!res.ok) {
    const detail = json?.detail ? JSON.stringify(json.detail).slice(0, 600) : text.slice(0, 300);
    throw new Error(`${method} ${path.split('?')[0]} -> HTTP ${res.status}: ${detail}`);
  }
  return json;
}

const loadState = () => (existsSync(STATE_PATH) ? JSON.parse(readFileSync(STATE_PATH, 'utf8')) : {});
const saveState = (s) => writeFileSync(STATE_PATH, `${JSON.stringify(s, null, 2)}\n`);
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function preflight(state) {
  const [user, sub] = await Promise.all([api('GET', '/v1/user'), api('GET', '/v1/user/subscription')]);
  const account = {
    userIdSuffix: String(user.user_id).slice(-6),
    tier: sub.tier,
    status: sub.status,
    creditsUsed: sub.character_count,
    creditLimit: sub.character_limit,
    canExceedLimit: sub.can_extend_character_limit,
  };
  console.log('Account:', account);
  if (state.account?.userIdSuffix && state.account.userIdSuffix !== account.userIdSuffix) {
    throw new Error('Key belongs to a different account than provider-state.json records. Refusing.');
  }
  if (sub.status !== 'active') throw new Error(`Subscription status is ${sub.status}; refusing to provision.`);
  return account;
}

async function waitForIndex(docId) {
  for (let i = 0; i < 45; i += 1) {
    const { indexes = [] } = await api('GET', `/v1/convai/knowledge-base/${docId}/rag-index`);
    const idx = indexes.find((x) => x.model === EMBEDDING_MODEL);
    if (idx?.status === 'succeeded') return idx.status;
    if (idx?.status === 'failed' || idx?.status === 'rag_limit_exceeded') throw new Error(`RAG index ${idx.status} for ${docId}`);
    await sleep(2_000);
  }
  throw new Error(`RAG index for ${docId} not ready after 90s`);
}

async function ensureKnowledgeBase(state) {
  const files = readdirSync(join(HERE, 'rag')).filter((f) => f.endsWith('.md')).sort();
  if (files.length !== 6) throw new Error(`Expected 6 synthetic RAG docs, found ${files.length}`);
  state.knowledgeBase ??= {};
  for (const file of files) {
    const text = readFileSync(join(HERE, 'rag', file), 'utf8');
    if (/\b(Avenue|Road|Street|Blvd)\b|\b323\d\d\b/.test(text)) throw new Error(`${file} contains an address-like anchor; refusing upload.`);
    const hash = sha256(text);
    const known = state.knowledgeBase[file];
    if (known?.sha256 === hash) { console.log(`KB ${file}: unchanged (${known.id})`); continue; }
    if (known && known.sha256 !== hash && !REPLACE_CHANGED) throw new Error(`${file} changed since upload; rerun with --replace-changed (old doc is detached, not deleted).`);
    if (known && !DRY_RUN) { state.supersededKnowledgeBase = [...(state.supersededKnowledgeBase ?? []), { ...known, file, supersededAt: new Date().toISOString() }]; }
    if (DRY_RUN) { console.log(`KB ${file}: would upload (${text.length} chars)`); continue; }
    const doc = await api('POST', '/v1/convai/knowledge-base/text', { text, name: `Test Tim (dev) ${file.replace(/\.md$/, '')}` });
    state.knowledgeBase[file] = { id: doc.id, name: doc.name, sha256: hash };
    saveState(state); // persist immediately so a later failure never causes a duplicate upload
    await api('POST', `/v1/convai/knowledge-base/${doc.id}/rag-index`, { model: EMBEDDING_MODEL });
    console.log(`KB ${file}: uploaded ${doc.id}, index ${await waitForIndex(doc.id)}`);
  }
  return files.map((f) => state.knowledgeBase[f]).filter(Boolean);
}

function buildAgentBody(docs) {
  const draft = JSON.parse(readFileSync(join(HERE, 'agent.draft.json'), 'utf8'));
  const prompt = draft.conversation_config.agent.prompt;
  prompt.knowledge_base = docs.map((d) => ({ type: 'text', id: d.id, name: d.name, usage_mode: 'auto' }));
  draft.platform_settings.auth = { ...draft.platform_settings.auth, enable_auth: true, allowlist: LOCAL_ORIGINS };
  draft.tags = ['test', 'dev-only', 'magic-canvas'];
  return draft;
}

function summarize(agent) {
  const cc = agent.conversation_config ?? {};
  const p = cc.agent?.prompt ?? {};
  const ps = agent.platform_settings ?? {};
  return {
    name: agent.name,
    llm: p.llm,
    reasoning_effort: p.reasoning_effort,
    temperature: p.temperature,
    max_tokens: p.max_tokens,
    tools: (p.tools ?? []).map((t) => `${t.type}:${t.name}`),
    knowledge_base_docs: (p.knowledge_base ?? []).length,
    rag_enabled: p.rag?.enabled,
    tts: { model_id: cc.tts?.model_id, voice_id: cc.tts?.voice_id, expressive_mode: cc.tts?.expressive_mode, suggested_audio_tags: (cc.tts?.suggested_audio_tags ?? []).map((t) => t.tag) },
    max_duration_seconds: cc.conversation?.max_duration_seconds,
    silence_end_call_timeout: cc.turn?.silence_end_call_timeout,
    auth: { enable_auth: ps.auth?.enable_auth, allowlist: (ps.auth?.allowlist ?? []).map((a) => a.hostname) },
    call_limits: ps.call_limits,
  };
}

async function main() {
  const state = loadState();
  const account = await preflight(state);
  const docs = await ensureKnowledgeBase(state);
  const body = buildAgentBody(docs);
  const configSha256 = sha256(JSON.stringify(body));

  if (DRY_RUN) {
    const { prompt: _omit, ...promptMeta } = body.conversation_config.agent.prompt;
    console.log('Dry run: would', state.agentId ? `PATCH ${state.agentId}` : 'CREATE agent', JSON.stringify({ ...promptMeta, prompt_chars: _omit.length }, null, 2));
    return;
  }

  let agentId = state.agentId;
  if (agentId) {
    // The founder picks Tim's final voice in the dashboard: never overwrite it with the draft's placeholder.
    const current = await api('GET', `/v1/convai/agents/${agentId}`);
    const liveVoice = current?.conversation_config?.tts?.voice_id;
    if (liveVoice && liveVoice !== body.conversation_config.tts.voice_id) {
      console.log(`Keeping dashboard voice ${liveVoice} (draft had ${body.conversation_config.tts.voice_id}); draft updated to match.`);
      body.conversation_config.tts.voice_id = liveVoice;
      const draft = JSON.parse(readFileSync(join(HERE, 'agent.draft.json'), 'utf8'));
      draft.conversation_config.tts.voice_id = liveVoice;
      writeFileSync(join(HERE, 'agent.draft.json'), `${JSON.stringify(draft, null, 2)}\n`);
    }
    await api('PATCH', `/v1/convai/agents/${agentId}`, body);
    console.log(`Agent updated: ${agentId}`);
  } else {
    ({ agent_id: agentId } = await api('POST', '/v1/convai/agents/create', body));
    console.log(`Agent created: ${agentId}`);
  }
  Object.assign(state, { account, agentId, configSha256, provisionedAt: new Date().toISOString() });
  saveState(state);

  const live = await api('GET', `/v1/convai/agents/${agentId}`);
  console.log('Provider config:', JSON.stringify(summarize(live), null, 2));

  // Prove the private-auth path works. The signed URL is a bearer credential: never printed.
  const signed = await api('GET', `/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`);
  console.log('Signed-session check:', typeof signed?.signed_url === 'string' && signed.signed_url.startsWith('wss://') ? 'OK (wss URL minted, not printed, no conversation started)' : 'FAILED');
}

main().catch((err) => { console.error(`Provisioning stopped: ${err.message}`); process.exit(1); });
