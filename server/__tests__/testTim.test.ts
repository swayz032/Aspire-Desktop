/**
 * Test Tim dev broker — guard, budget and synthetic-tool tests (Magic Canvas V1.1, ENG-12).
 * No provider calls: the session tests only exercise paths that deny before reaching ElevenLabs.
 */
import http from 'http';
import type { AddressInfo } from 'net';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import express, { type Express } from 'express';
import {
  TEST_TIM_MAX_SECONDS,
  appendLedger,
  createTestTimRouter,
  isLoopbackAddress,
  isTestTimEnabled,
  ledgerDay,
  readLedger,
  sessionBriefing,
  type ToolHandlers,
} from '../routes/testTim';
import labWorld from '../../dev/test-tim-lab/demo_world.json';
import type { BusinessWorld } from '../../components/service-hub/business/businessWorld';

jest.mock('../logger', () => ({ logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));

function post(app: Express, path: string, body: unknown): Promise<{ status: number; json: any }> {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      const payload = JSON.stringify(body ?? {});
      const req = http.request({ host: '127.0.0.1', port, path, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } }, (res) => {
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', () => { server.close(); resolve({ status: res.statusCode ?? 0, json: data ? JSON.parse(data) : null }); });
      });
      req.on('error', (e) => { server.close(); reject(e); });
      req.end(payload);
    });
  });
}

// Jest cannot import the lab's ESM tools.mjs, so routing is tested against a stub here.
// The real tools + exact fixture figures are proven by dev/test-tim-lab `npm test` (node --test)
// and by scripts/test-tim-route-smoke.ts, which runs this router under the real tsx runtime.
const calls: Array<{ tool: string; params: Record<string, unknown> }> = [];
const stubTools: ToolHandlers = {
  get_operations_snapshot: async (params) => { calls.push({ tool: 'get_operations_snapshot', params }); return { status: 'ok', synthetic: true }; },
  get_project_detail: async (params) => { calls.push({ tool: 'get_project_detail', params }); return params.project_id === 'P-03' ? { status: 'ok' } : { status: 'error', code: 'NOT_FOUND' }; },
  get_demo_research: async (params) => { calls.push({ tool: 'get_demo_research', params }); return { status: 'ok' }; },
  preview_delay: async () => { throw new Error('fixture exploded'); },
  preview_crew_move: async (params) => { calls.push({ tool: 'preview_crew_move', params }); return { status: 'ok' }; },
  preview_schedule_change: async (params) => { calls.push({ tool: 'preview_schedule_change', params }); return { status: 'ok' }; },
};

function makeApp(ledgerDir: string, authenticated = true, loader: () => Promise<ToolHandlers> = async () => stubTools): Express {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    if (authenticated) (req as any).authenticatedUserId = 'test-user';
    (req as any).correlationId = 'corr_test';
    next();
  });
  app.use(createTestTimRouter(ledgerDir, loader));
  return app;
}

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'test-tim-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('isTestTimEnabled', () => {
  const env = (vars: Record<string, string>) => vars as unknown as NodeJS.ProcessEnv;
  const LOCAL = { PUBLIC_BASE_URL: 'http://localhost:5000', SUPABASE_URL: 'http://127.0.0.1:54321' };

  it('is off in hosted production even when the flag is set', () => {
    expect(isTestTimEnabled(env({ NODE_ENV: 'production', TEST_TIM_ENABLED: 'true' }))).toBe(false);
    expect(isTestTimEnabled(env({ NODE_ENV: 'production', TEST_TIM_ENABLED: 'true', PUBLIC_BASE_URL: 'https://www.aspireos.app', SUPABASE_URL: 'https://qtuehjqlcmfcascqjjhc.supabase.co' }))).toBe(false);
  });
  it('is off in production when only one URL is loopback', () => {
    expect(isTestTimEnabled(env({ NODE_ENV: 'production', TEST_TIM_ENABLED: 'true', PUBLIC_BASE_URL: 'http://localhost:5000', SUPABASE_URL: 'https://qtuehjqlcmfcascqjjhc.supabase.co' }))).toBe(false);
    expect(isTestTimEnabled(env({ NODE_ENV: 'production', TEST_TIM_ENABLED: 'true', PUBLIC_BASE_URL: 'https://www.aspireos.app', SUPABASE_URL: 'http://127.0.0.1:54321' }))).toBe(false);
  });
  it('is on for the self-hosted local install (production mode, everything on loopback)', () => {
    expect(isTestTimEnabled(env({ NODE_ENV: 'production', TEST_TIM_ENABLED: 'true', ...LOCAL }))).toBe(true);
  });
  it('is off on the self-hosted local install without the flag', () => {
    expect(isTestTimEnabled(env({ NODE_ENV: 'production', ...LOCAL }))).toBe(false);
  });
  it('rejects look-alike hostnames', () => {
    expect(isTestTimEnabled(env({ NODE_ENV: 'production', TEST_TIM_ENABLED: 'true', PUBLIC_BASE_URL: 'http://localhost.attacker.com', SUPABASE_URL: 'http://127.0.0.1.nip.io' }))).toBe(false);
  });
  it('is off without the explicit flag', () => {
    expect(isTestTimEnabled({ NODE_ENV: 'development' } as NodeJS.ProcessEnv)).toBe(false);
    expect(isTestTimEnabled({ NODE_ENV: 'development', TEST_TIM_ENABLED: '1' } as NodeJS.ProcessEnv)).toBe(false);
  });
  it('is on only for non-production with TEST_TIM_ENABLED=true', () => {
    expect(isTestTimEnabled({ NODE_ENV: 'development', TEST_TIM_ENABLED: 'true' } as NodeJS.ProcessEnv)).toBe(true);
  });
});

describe('isLoopbackAddress', () => {
  it('accepts only loopback addresses', () => {
    expect(isLoopbackAddress('127.0.0.1')).toBe(true);
    expect(isLoopbackAddress('::1')).toBe(true);
    expect(isLoopbackAddress('::ffff:127.0.0.1')).toBe(true);
    expect(isLoopbackAddress('192.168.1.20')).toBe(false);
    expect(isLoopbackAddress(undefined)).toBe(false);
  });
});

describe('session ledger', () => {
  it('records usage in Eastern days and never caps', () => {
    const at = new Date('2026-12-01T03:00:00Z'); // 10 PM Nov 30 Eastern
    expect(ledgerDay(at)).toBe('2026-11-30');
    for (let i = 0; i < 10; i += 1) appendLedger(dir, { at: at.toISOString(), day: ledgerDay(at), kind: 'session_minted', correlationId: `c${i}` });
    expect(readLedger(dir).entries).toHaveLength(10);
    expect(TEST_TIM_MAX_SECONDS).toBe(3_600);
  });
});

describe('session briefing (proactive Tim)', () => {
  const world = labWorld as unknown as BusinessWorld;

  it('gives Tim his opening line, the agenda he leads from, and the scene the canvas shows first', () => {
    const b = sessionBriefing(world, []);
    expect(b.dynamicVariables.briefing_line).toBe('Morning! Three things need you today, and the rest is on track. The roofing membrane for Premier Warehouse is running two days late.');
    expect(JSON.parse(b.dynamicVariables.agenda).items).toHaveLength(3);
    expect(b.lead).toEqual({ itemId: b.agendaIds[0], scene: { intent: 'time_dependency', projectId: 'P-03' }, jobId: 'P-03' });
  });

  it('leads with what is new since the owner last heard the agenda', () => {
    const first = sessionBriefing(world, []);
    const b = sessionBriefing(world, [first.agendaIds[0], first.agendaIds[2]]);
    expect(b.lead?.jobId).toBe('P-05');
    expect(b.dynamicVariables.briefing_line).toMatch(/^Morning! Since we last talked, one new thing: Southgate Facility Roof/);
  });
});

describe('POST /api/dev/test-tim/session', () => {
  it('requires an authenticated session', async () => {
    const res = await post(makeApp(dir, false), '/api/dev/test-tim/session', {});
    expect(res.status).toBe(401);
  });
});

describe('POST /api/dev/test-tim/tools/:tool', () => {
  it('rejects tools outside the synthetic allowlist', async () => {
    const res = await post(makeApp(dir), '/api/dev/test-tim/tools/execute_purchase', {});
    expect(res.status).toBe(404);
    expect(res.json).toEqual({ status: 'error', code: 'UNKNOWN_TOOL' });
  });
  it('does not host canvas tools (they run against the client canvas engine)', async () => {
    const res = await post(makeApp(dir), '/api/dev/test-tim/tools/canvas_control', { action: 'focus', target_id: 'P-03' });
    expect(res.status).toBe(404);
  });
  it('requires an authenticated session', async () => {
    const res = await post(makeApp(dir, false), '/api/dev/test-tim/tools/get_operations_snapshot', {});
    expect(res.status).toBe(401);
  });
  it('passes the agent parameters through to the matching synthetic tool', async () => {
    calls.length = 0;
    const res = await post(makeApp(dir), '/api/dev/test-tim/tools/get_project_detail', { project_id: 'P-03' });
    expect(res.status).toBe(200);
    expect(calls).toEqual([{ tool: 'get_project_detail', params: { project_id: 'P-03' } }]);
  });
  it('returns the tool’s own fail-closed result for unknown project IDs', async () => {
    const res = await post(makeApp(dir), '/api/dev/test-tim/tools/get_project_detail', { project_id: 'REAL-01' });
    expect(res.json).toEqual({ status: 'error', code: 'NOT_FOUND' });
  });
  it('ignores non-object bodies instead of forwarding them', async () => {
    calls.length = 0;
    await post(makeApp(dir), '/api/dev/test-tim/tools/get_demo_research', ['P-03']);
    expect(calls).toEqual([{ tool: 'get_demo_research', params: {} }]);
  });
  it('maps a tool exception to FIXTURE_UNAVAILABLE (503), never a fabricated result', async () => {
    const res = await post(makeApp(dir), '/api/dev/test-tim/tools/preview_delay', { project_id: 'P-03' });
    expect(res.status).toBe(503);
    expect(res.json).toEqual({ status: 'error', code: 'FIXTURE_UNAVAILABLE' });
  });
  it('maps a fixture load failure to FIXTURE_UNAVAILABLE (503)', async () => {
    const res = await post(makeApp(dir, true, async () => { throw new Error('missing lab'); }), '/api/dev/test-tim/tools/get_operations_snapshot', {});
    expect(res.status).toBe(503);
    expect(res.json).toEqual({ status: 'error', code: 'FIXTURE_UNAVAILABLE' });
  });
});
