import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { verifyLocalAspire } from '../verify-local-aspire.mjs';

test('rejects any hosted Supabase runtime before probing services', async () => {
  await assert.rejects(
    verifyLocalAspire({
      environment: {
        SUPABASE_URL: 'https://project.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'secret',
        DATABASE_URL: 'postgresql://localhost/db',
      },
    }),
    /loopback/,
  );
});

test('verifies landing, login, Auth, backend, data, users, and partial Storage independently', async () => {
  const requested = [];
  const fetchImpl = async (url) => {
    requested.push(url);
    if (url.endsWith('/rest/v1/blueprint_projects?select=id&limit=1')) {
      return new Response('[{"id":"project-1"}]', { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (url.endsWith('/healthz') || url.includes('/auth/v1/health')) {
      return new Response('{"status":"ok"}', { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (url.endsWith('/api/health')) {
      return new Response('{"status":"ok","checks":{"database":true}}', { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return new Response('<!doctype html><html><body>Aspire</body></html>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    });
  };
  const query = async () => ({
    public_tables: 147,
    auth_users: 8,
    blueprint_projects: 45,
    blueprint_sheets: 943,
  });
  const storageReport = {
    status: 'partial',
    verifiedObjectCount: 921,
    incomplete: [{
      bucket: 'blueprint-raw-pdfs',
      objectPath: 'suite/job/raw.pdf',
      reason: 'source_payload_unavailable',
    }],
  };

  const report = await verifyLocalAspire({
    environment: {
      SUPABASE_URL: 'http://127.0.0.1:54321',
      SUPABASE_SERVICE_ROLE_KEY: 'never-report-this',
      DATABASE_URL: 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
      ORCHESTRATOR_URL: 'http://127.0.0.1:8000',
      PUBLIC_BASE_URL: 'http://localhost:5000',
    },
    fetchImpl,
    query,
    storageReport,
    shortcutExists: true,
  });

  assert.equal(report.overall, 'partial');
  assert.equal(report.checks.landing, 'pass');
  assert.equal(report.checks.login, 'pass');
  assert.equal(report.checks.authUsers, 'pass');
  assert.equal(report.checks.representativeAuthenticatedData, 'pass');
  assert.equal(report.storage.missingSourceRestored, false);
  assert.ok(requested.includes('http://localhost:5000/'));
  assert.ok(requested.includes('http://localhost:5000/login'));
  assert.equal(JSON.stringify(report).includes('never-report-this'), false);
});
