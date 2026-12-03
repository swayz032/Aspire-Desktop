// Free entitlement check (GET /v1/models/{id} bills no tokens): can the pilot key use each planned model?
//   node entitlement.mjs
// Prints model IDs and HTTP status only — never the key.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { credentialFor } from './credential.mjs';
import { installNetworkGuard } from './net.mjs';
import { API_ORIGIN } from './providers/openai.mjs';

const approval = JSON.parse(readFileSync(join(import.meta.dirname, 'pilot.approval.json'), 'utf8'));
const models = [...new Set(approval.plan.map((s) => s.model))];
const key = credentialFor(approval);
const net = installNetworkGuard({ allowHosts: ['api.openai.com'] });
let ok = true;
try {
  for (const id of models) {
    const res = await fetch(`${API_ORIGIN}/v1/models/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${key}` } });
    const body = await res.json().catch(() => null);
    ok &&= res.ok;
    console.log(`${id}: HTTP ${res.status}${res.ok ? ` available (owned_by ${body?.owned_by ?? '?'})` : ` — ${body?.error?.code ?? body?.error?.type ?? 'unavailable'}`}`);
  }
} finally {
  net.restore();
}
process.exitCode = ok ? 0 : 6;
