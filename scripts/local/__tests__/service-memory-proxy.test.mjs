import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDirectory, '..', '..', '..');

test('desktop proxies the Service Memory brief to the local orchestrator', async () => {
  const routes = await readFile(path.join(repoRoot, 'server', 'routes.ts'), 'utf8');

  assert.match(routes, /router\.post\('\/api\/v1\/service-memory\/get-memory-brief'/);
  assert.match(routes, /orchestratorPath:\s*'\/v1\/service-memory\/get-memory-brief'/);
  assert.match(routes, /includeIdentityScope:\s*true/);
  assert.match(routes, /baseBody\.scope\s*=\s*\{[\s\S]*tenant_id:\s*tenantId,[\s\S]*suite_id:\s*suiteId,[\s\S]*office_id:\s*officeId/);
});
