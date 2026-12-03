// Read-only snapshot of the live Test Tim agent (no writes to ElevenLabs, no credits used, no key stored).
// Usage (from this folder): node backup-agent.mjs [YYYY-MM-DD]
// Writes backup/<date>/{agent.live.json, tools/*.json, tests/*.json, knowledge-base.json, voice.json}.
import fs from 'node:fs';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const env = Object.fromEntries(fs.readFileSync(path.join(here, '.env'), 'utf8').split(/\r?\n/).filter((l) => /^\s*[A-Z_]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
const KEY = env.ELEVENLABS_API_KEY;
if (!KEY) throw new Error('ELEVENLABS_API_KEY missing in .env');
const state = JSON.parse(fs.readFileSync(path.join(here, 'provider-state.json'), 'utf8'));
const agentId = state.agentId ?? state.agent?.id;
if (!agentId) throw new Error('No agent id in provider-state.json');
const date = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const out = path.join(here, 'backup', date);
fs.mkdirSync(path.join(out, 'tools'), { recursive: true });
fs.mkdirSync(path.join(out, 'tests'), { recursive: true });

const get = async (p) => {
  const r = await fetch(`https://api.elevenlabs.io${p}`, { headers: { 'xi-api-key': KEY } });
  if (!r.ok) throw new Error(`GET ${p} → ${r.status}`);
  return r.json();
};
const save = (file, data) => fs.writeFileSync(path.join(out, file), JSON.stringify(data, null, 2));

const agent = await get(`/v1/convai/agents/${agentId}`);
save('agent.live.json', agent);
const toolIds = agent?.conversation_config?.agent?.prompt?.tool_ids ?? [];
for (const id of toolIds) { const t = await get(`/v1/convai/tools/${id}`); save(`tools/${t?.tool_config?.name ?? id}.json`, t); }
const kb = agent?.conversation_config?.agent?.prompt?.knowledge_base ?? [];
save('knowledge-base.json', kb);
const voiceId = agent?.conversation_config?.tts?.voice_id;
if (voiceId) { try { const v = await get(`/v1/voices/${voiceId}`); save('voice.json', { voice_id: v.voice_id, name: v.name, category: v.category }); } catch { save('voice.json', { voice_id: voiceId }); } }
let tests = [];
try { tests = JSON.parse(fs.readFileSync(path.join(here, 'canvas-tests.json'), 'utf8')); } catch { /* no saved tests list */ }
const testIds = (Array.isArray(tests) ? tests : Object.values(tests)).map((t) => (typeof t === 'string' ? t : t?.id)).filter(Boolean);
for (const id of testIds) { try { save(`tests/${id}.json`, await get(`/v1/convai/agent-testing/${id}`)); } catch { /* skip a missing test */ } }
console.log(JSON.stringify({ agentId, date, tools: toolIds.length, knowledgeDocs: kb.length, tests: testIds.length, voice: voiceId ?? null, prompt_chars: (agent?.conversation_config?.agent?.prompt?.prompt ?? '').length }));
