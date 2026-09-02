import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDirectory, '..', '..', '..');

test('desktop CSP permits the loopback Supabase Auth endpoint', async () => {
  const server = await readFile(path.join(repoRoot, 'server', 'index.ts'), 'utf8');

  assert.match(server, /http:\/\/127\.0\.0\.1:54321/);
  assert.match(server, /http:\/\/localhost:54321/);
});
