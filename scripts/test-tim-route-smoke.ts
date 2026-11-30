/**
 * Runtime smoke for the Test Tim dev router under the REAL server runtime (tsx), including the
 * ESM lab tools that Jest cannot load. No provider calls, no speech, temp ledger only.
 *
 *   npx tsx scripts/test-tim-route-smoke.ts
 */
import http from 'node:http';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import { createTestTimRouter } from '../server/routes/testTim';

const dir = mkdtempSync(join(tmpdir(), 'test-tim-smoke-'));
const app = express();
app.use(express.json());
app.use((req, _res, next) => { (req as any).authenticatedUserId = 'smoke'; (req as any).correlationId = 'corr_smoke'; next(); });
app.use(createTestTimRouter(dir));

const server = app.listen(0, '127.0.0.1');
const post = (path: string, body: unknown) => new Promise<{ status: number; json: any }>((resolve, reject) => {
  const { port } = server.address() as AddressInfo;
  const payload = JSON.stringify(body);
  const req = http.request({ host: '127.0.0.1', port, path, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } }, (res) => {
    let data = '';
    res.on('data', (c) => { data += c; });
    res.on('end', () => resolve({ status: res.statusCode ?? 0, json: JSON.parse(data) }));
  });
  req.on('error', reject);
  req.end(payload);
});

async function main() {
  await new Promise((r) => server.once('listening', r));

  const snap = await post('/api/dev/test-tim/tools/get_operations_snapshot', {});
  assert.equal(snap.status, 200);
  assert.equal(snap.json.data.projects.length, 6);
  assert.equal(snap.json.data.workers, 16);
  assert.ok(snap.json.data.projects.every((p: Record<string, unknown>) => !('anchor' in p)), 'no address anchors leave the fixture');
  console.log('✔ snapshot: 6 projects, 16 workers, no address anchors');

  const detail = await post('/api/dev/test-tim/tools/get_project_detail', { project_id: 'P-03' });
  assert.equal(detail.json.data.crew.headcount, 5);
  assert.equal(detail.json.data.budget.projectedProfitCents, 3_000_000);
  console.log('✔ P-03 detail: crew of 5, projected profit $30,000');

  const delay = await post('/api/dev/test-tim/tools/preview_delay', { project_id: 'P-03' });
  assert.equal(delay.json.data.potentialIdleCostCents, 180_000);
  assert.equal(delay.json.data.alternativePremiumCents, 23_000);
  assert.equal(delay.json.data.netPotentialAvoidedCostCents, 157_000);
  assert.equal(delay.json.data.delayProfitCents, 2_820_000);
  assert.equal(delay.json.data.replacementProfitCents, 2_977_000);
  console.log('✔ P-03 delay preview: $1,800 idle / $230 premium / $1,570 net; profit $28,200 vs $29,770');

  const research = await post('/api/dev/test-tim/tools/get_demo_research', { project_id: 'P-03' });
  assert.ok(research.json.data.quotes.every((q: { availability: string }) => q.availability === 'unconfirmed'));
  console.log('✔ supplier research: synthetic, availability unconfirmed');

  const other = await post('/api/dev/test-tim/tools/get_project_detail', { project_id: 'REAL-01' });
  assert.deepEqual(other.json, { status: 'error', code: 'NOT_FOUND' });
  const purchase = await post('/api/dev/test-tim/tools/execute_purchase', {});
  assert.equal(purchase.status, 404);
  console.log('✔ unknown project and non-allowlisted tool fail closed');
}

main()
  .then(() => console.log('Test Tim route smoke: PASS'))
  .catch((err) => { console.error('Test Tim route smoke: FAIL', err); process.exitCode = 1; })
  .finally(() => { server.close(); rmSync(dir, { recursive: true, force: true }); });
