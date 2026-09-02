import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { configureRuntime, parseDotenv } from '../configure-runtime.mjs';

test('generates a local-only runtime while preserving unrelated credentials', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'aspire-runtime-'));
  const desktopEnvPath = path.join(root, '.env.local');
  const statusPath = path.join(root, 'supabase.env');
  const backendDir = path.join(root, 'backend');
  await mkdir(backendDir);
  await writeFile(desktopEnvPath, [
    'SUPABASE_URL=https://old-project.supabase.co',
    'EXPO_PUBLIC_SUPABASE_URL=https://old-project.supabase.co',
    'SUPABASE_ANON_KEY=old-anon',
    'SUPABASE_SERVICE_ROLE_KEY=old-service',
    'DATABASE_URL=postgresql://old',
    'ORCHESTRATOR_URL=https://old.up.railway.app',
    'RAILWAY_PUBLIC_DOMAIN=old.up.railway.app',
    'ASPIRE_OPENAI_KEY=provider-secret',
    'ASPIRE_TOKEN_SIGNING_KEY=signing-secret-long-enough-for-tests',
    'ASPIRE_PANDADOC_API_KEY=pandadoc-secret',
    'TWILIO_VOICE_API_KEY_SID=SKvoice-test',
    'TWILIO_VOICE_API_KEY_SECRET=voice-secret',
    'TWILIO_TWIML_APP_SID=APvoice-test',
    'APIFY_API_KEY=apify-secret',
    'ATTOM_API_KEY=attom-secret',
    'UNCHANGED_SECRET=keep-me',
    '',
  ].join('\n'));
  await writeFile(path.join(backendDir, '.env'), [
    'ASPIRE_TOKEN_SIGNING_KEY=',
    'ASPIRE_PANDADOC_API_KEY=',
    'BACKEND_SECRET=keep-backend',
    '',
  ].join('\n'));
  await writeFile(statusPath, [
    'API_URL="http://127.0.0.1:54321"',
    'DB_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres"',
    'ANON_KEY="local-anon"',
    'SERVICE_ROLE_KEY="local-service"',
    'JWT_SECRET="local-jwt"',
    '',
  ].join('\n'));

  const summary = await configureRuntime({ desktopEnvPath, statusPath, backendDir });
  const desktop = parseDotenv(await readFile(desktopEnvPath, 'utf8'));
  const backend = parseDotenv(await readFile(path.join(backendDir, '.env'), 'utf8'));

  assert.equal(desktop.UNCHANGED_SECRET, 'keep-me');
  assert.equal(desktop.SUPABASE_URL, 'http://127.0.0.1:54321');
  assert.equal(desktop.EXPO_PUBLIC_SUPABASE_URL, 'http://127.0.0.1:54321');
  assert.equal(desktop.DATABASE_URL, 'postgresql://postgres:postgres@127.0.0.1:54322/postgres');
  assert.equal(desktop.ORCHESTRATOR_URL, 'http://127.0.0.1:8000');
  assert.equal(desktop.PUBLIC_BASE_URL, 'http://localhost:5000');
  assert.equal(desktop.ASPIRE_ENV, 'production');
  assert.equal(desktop.RAILWAY_PUBLIC_DOMAIN, '');
  assert.equal(backend.ASPIRE_SUPABASE_URL, 'http://127.0.0.1:54321');
  assert.equal(backend.ASPIRE_SUPABASE_SERVICE_ROLE_KEY, 'local-service');
  assert.equal(backend.ASPIRE_OPENAI_API_KEY, 'provider-secret');
  assert.equal(backend.OPENAI_API_KEY, 'provider-secret');
  assert.equal(backend.ASPIRE_TOKEN_SIGNING_KEY, 'signing-secret-long-enough-for-tests');
  assert.equal(backend.ASPIRE_PANDADOC_API_KEY, 'pandadoc-secret');
  assert.equal(backend.ASPIRE_TWILIO_VOICE_API_KEY_SID, 'SKvoice-test');
  assert.equal(backend.ASPIRE_TWILIO_VOICE_API_KEY_SECRET, 'voice-secret');
  assert.equal(backend.ASPIRE_TWILIO_TWIML_APP_SID, 'APvoice-test');
  assert.equal(backend.ASPIRE_APIFY_API_KEY, 'apify-secret');
  assert.equal(backend.ASPIRE_ATTOM_API_KEY, 'attom-secret');
  assert.equal(backend.BACKEND_SECRET, 'keep-backend');
  assert.equal(backend.ASPIRE_LANGGRAPH_POSTGRES_DSN, desktop.DATABASE_URL);

  const backup = await readFile(`${desktopEnvPath}.aspire-cloud-backup`, 'utf8');
  assert.match(backup, /old-project[.]supabase[.]co/);
  await assert.rejects(readFile(path.join(backendDir, '.env.aspire-cloud-backup'), 'utf8'));
  await writeFile(desktopEnvPath, `${await readFile(desktopEnvPath, 'utf8')}SECOND_RUN=1\n`);
  await configureRuntime({ desktopEnvPath, statusPath, backendDir });
  assert.equal(await readFile(`${desktopEnvPath}.aspire-cloud-backup`, 'utf8'), backup);

  assert.deepEqual(Object.keys(summary).sort(), ['backend', 'backupCreated', 'desktop']);
  assert.equal(JSON.stringify(summary).includes('provider-secret'), false);
  assert.equal(JSON.stringify(summary).includes('local-service'), false);
  assert.equal(JSON.stringify(summary).includes('voice-secret'), false);
  assert.equal(JSON.stringify(summary).includes('apify-secret'), false);
  assert.equal(JSON.stringify(summary).includes('attom-secret'), false);
});
