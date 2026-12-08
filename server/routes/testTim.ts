/**
 * Test Tim — development-only session broker + synthetic tool host (Magic Canvas V1.1, ENG-12).
 *
 *   POST /api/dev/test-tim/session        → { signedUrl, maxSeconds }   (mints a private ElevenLabs session)
 *   POST /api/dev/test-tim/tools/:tool    → synthetic fixture tool result (no writes, no egress)
 *
 * NOT production Tim. Mounted only when `isTestTimEnabled()` (non-production + TEST_TIM_ENABLED=true),
 * and every request must come from loopback with an authenticated session (app-level JWT middleware).
 *
 * Law #9: the dedicated Test Tim key is read from Windows DPAPI (%LOCALAPPDATA%\Aspire\TestTim) into
 *         process memory only; it never reaches the browser, logs, or env files of the main app.
 * Law #3: any missing piece (flag, lab files, credential, agent, provider) fails closed.
 * Law #2: dev-only — every session mint/denial is appended to a local ledger (no production receipts table).
 *         The ledger records usage only; it does not cap sessions.
 */
import { Router, type Request, type Response } from 'express';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { logger } from '../logger';
import { createEngineTools } from './testTimEngineTools';
import { buildAgenda } from '../../components/service-hub/business/agenda';
import { agendaForTim, briefingLine, directoryForTim, greetingLine, leadItem, orientLine } from '../../components/service-hub/business/briefing';
import type { BusinessWorld } from '../../components/service-hub/business/businessWorld';

/**
 * Proactive Tim (spec §4.2): the opening briefing and the agenda Tim leads from, built from the same lab world his tools
 * read. `lastHeard` = agenda item ids the owner already heard (so Tim leads with what is new). Pure, no provider call.
 */
export function sessionBriefing(world: BusinessWorld, lastHeard: string[], recentGreetings: string[] = []) {
  const agenda = buildAgenda(world);
  const lead = leadItem(agenda, lastHeard);
  return {
    // P1-TIM §3.2: greet and wait (greeting), THEN orient (orient_line); facts come from the records at runtime (§2).
    dynamicVariables: {
      greeting: greetingLine(agenda.asOf, world.timezone, { returning: lastHeard.length > 0, recent: recentGreetings }),
      orient_line: orientLine(agenda, lastHeard, world.timezone),
      briefing_line: briefingLine(agenda, lastHeard, world.timezone),
      agenda: agendaForTim(agenda),
      directory: directoryForTim(world as unknown as Parameters<typeof directoryForTim>[0]),
    },
    lead: lead ? { itemId: lead.id, scene: lead.scene, jobId: lead.subjectId } : null,
    agendaIds: agenda.items.map((i) => i.id),
  };
}

/** Accepts only a short list of agenda-id-shaped strings; anything else is ignored (never trusted, never echoed). */
const readRecentGreetings = (body: unknown): string[] => {
  const raw = (body as { recentGreetings?: unknown } | null)?.recentGreetings;
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && x.length <= 120).slice(0, 6) : [];
};
const readLastHeard = (body: unknown): string[] => {
  const raw = (body as { lastHeard?: unknown } | null)?.lastHeard;
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && /^[a-z_]+:[A-Za-z0-9:_|-]{1,80}$/.test(x)).slice(0, 20) : [];
};

// Founder lifted the daily/session caps (2026-11-30). Spend is bounded by the dedicated plan itself
// (40K credits, no overage); the provider keeps one concurrent session so two tabs can't double-bill.
export const TEST_TIM_MAX_SECONDS = 3_600; // matches provider conversation.max_duration_seconds
export const TEST_TIM_DATA_TOOLS = [
  'get_operations_snapshot', 'get_project_detail', 'get_demo_research', 'preview_delay',
  // Service Lab engine what-ifs (same engine as the canvas previews)
  'preview_crew_move', 'preview_schedule_change',
] as const;
type DataTool = (typeof TEST_TIM_DATA_TOOLS)[number];

const LAB_DIR = resolve(__dirname, '..', '..', 'dev', 'test-tim-lab');
const PROVIDER_TIMEOUT_MS = 8_000;
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

const isLoopbackUrl = (value: string | undefined): boolean => {
  try {
    const { hostname } = new URL(value ?? '');
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  } catch {
    return false;
  }
};

/**
 * Self-hosted local install (scripts/local/configure-runtime.mjs) deliberately runs NODE_ENV=production,
 * so "production" alone can't tell it apart from Railway. Both the public base URL and Supabase must
 * resolve to this machine; Railway's PUBLIC_BASE_URL is the public domain, so it never qualifies.
 */
export function isLoopbackDeployment(env: NodeJS.ProcessEnv = process.env): boolean {
  return isLoopbackUrl(env.PUBLIC_BASE_URL) && isLoopbackUrl(env.SUPABASE_URL);
}

export function isTestTimEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.TEST_TIM_ENABLED !== 'true') return false;
  return env.NODE_ENV !== 'production' || isLoopbackDeployment(env);
}

export function isLoopbackAddress(address: string | undefined): boolean {
  return !!address && LOOPBACK.has(address);
}

export type LedgerEntry = { at: string; day: string; kind: 'session_minted' | 'session_denied'; reason?: string; correlationId: string };
type Ledger = { entries: LedgerEntry[] };

export function ledgerDay(now: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function defaultLedgerDir(env: NodeJS.ProcessEnv = process.env): string {
  return join(env.LOCALAPPDATA || join(env.USERPROFILE || '.', 'AppData', 'Local'), 'Aspire', 'TestTim');
}

export function readLedger(dir: string): Ledger {
  const file = join(dir, 'ledger.json');
  if (!existsSync(file)) return { entries: [] };
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as Ledger;
  return Array.isArray(parsed?.entries) ? parsed : { entries: [] };
}

export function appendLedger(dir: string, entry: LedgerEntry): void {
  mkdirSync(dir, { recursive: true });
  const ledger = readLedger(dir);
  ledger.entries.push(entry);
  writeFileSync(join(dir, 'ledger.json'), `${JSON.stringify(ledger, null, 2)}\n`);
}

let cachedKey: string | null = null;

/** Decrypt the DPAPI-protected key for the current Windows user. Never logged. */
function readDpapiKey(dir: string): Promise<string> {
  if (cachedKey) return Promise.resolve(cachedKey);
  const file = join(dir, 'elevenlabs.dpapi');
  if (process.platform !== 'win32' || !existsSync(file)) return Promise.reject(new Error('TEST_TIM_CREDENTIAL_MISSING'));
  const script = '$ErrorActionPreference="Stop"; $s = Get-Content -LiteralPath $env:TEST_TIM_DPAPI_FILE | ConvertTo-SecureString; ' +
    '[Console]::Out.Write([Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)))';
  return new Promise((resolveKey, reject) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script],
      { env: { ...process.env, TEST_TIM_DPAPI_FILE: file }, timeout: 10_000, windowsHide: true },
      (err, stdout) => {
        const key = String(stdout || '').trim();
        if (err || !key.startsWith('sk_')) return reject(new Error('TEST_TIM_CREDENTIAL_UNREADABLE'));
        cachedKey = key;
        resolveKey(key);
      });
  });
}

function readAgentId(): string {
  const file = join(LAB_DIR, 'provider-state.json');
  if (!existsSync(file)) throw new Error('TEST_TIM_NOT_PROVISIONED');
  const agentId = (JSON.parse(readFileSync(file, 'utf8')) as { agentId?: string }).agentId;
  if (!agentId || !/^agent_[a-z0-9]+$/i.test(agentId)) throw new Error('TEST_TIM_NOT_PROVISIONED');
  return agentId;
}

export type ToolHandlers = Record<DataTool, (params: Record<string, unknown>) => Promise<unknown>>;
let toolsPromise: Promise<ToolHandlers> | null = null;

/** Loads the lab's reference tools (ESM) against the canonical fixture. */
export function loadLabTools(): Promise<ToolHandlers> {
  toolsPromise ??= (async () => {
    const world = JSON.parse(readFileSync(join(LAB_DIR, 'demo_world.json'), 'utf8'));
    const mod = await import(pathToFileURL(join(LAB_DIR, 'tools.mjs')).href);
    // Canvas tools run client-side, not here. What-if tools come from the Service Lab engine.
    return { ...mod.createTestTimTools(world, null), ...createEngineTools(world) } as ToolHandlers;
  })();
  toolsPromise.catch(() => { toolsPromise = null; });
  return toolsPromise;
}

function guard(req: Request, res: Response): boolean {
  if (!isLoopbackAddress(req.socket.remoteAddress)) {
    res.status(403).json({ error: 'TEST_TIM_LOOPBACK_ONLY' });
    return false;
  }
  if (!(req as { authenticatedUserId?: string }).authenticatedUserId) {
    res.status(401).json({ error: 'AUTH_REQUIRED' });
    return false;
  }
  return true;
}

export function createTestTimRouter(
  ledgerDir: string = defaultLedgerDir(),
  loadTools: () => Promise<ToolHandlers> = loadLabTools,
): Router {
  const router = Router();

  router.post('/api/dev/test-tim/session', async (req: Request, res: Response) => {
    if (!guard(req, res)) return;
    const correlationId = String((req as { correlationId?: string }).correlationId || 'unknown');
    const now = new Date();
    const deny = (status: number, reason: string) => {
      appendLedger(ledgerDir, { at: now.toISOString(), day: ledgerDay(now), kind: 'session_denied', reason, correlationId });
      res.status(status).json({ error: reason });
    };

    let agentId: string;
    let key: string;
    try {
      agentId = readAgentId();
      key = await readDpapiKey(ledgerDir);
    } catch (err) {
      return deny(503, err instanceof Error ? err.message : 'TEST_TIM_UNAVAILABLE');
    }

    try {
      const upstream = await fetch(
        `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`,
        { headers: { 'xi-api-key': key }, signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS) },
      );
      const data = (await upstream.json().catch(() => null)) as { signed_url?: unknown } | null;
      if (!upstream.ok || typeof data?.signed_url !== 'string' || !data.signed_url.startsWith('wss://')) {
        logger.warn('[TestTim] signed URL request failed', { status: upstream.status, correlationId });
        return deny(502, 'TEST_TIM_PROVIDER_UNAVAILABLE');
      }
      appendLedger(ledgerDir, { at: now.toISOString(), day: ledgerDay(now), kind: 'session_minted', correlationId });
      logger.info('[TestTim] dev session minted', { correlationId });
      res.setHeader('Cache-Control', 'no-store');
      let briefing: ReturnType<typeof sessionBriefing>;
      try {
        briefing = sessionBriefing(JSON.parse(readFileSync(join(LAB_DIR, 'demo_world.json'), 'utf8')) as BusinessWorld, readLastHeard(req.body), readRecentGreetings(req.body));
      } catch (err) {
        // The session still works; Tim says plainly that he is catching up instead of inventing a briefing.
        logger.warn('[TestTim] briefing unavailable', { correlationId, error: err instanceof Error ? err.message : 'unknown' });
        briefing = { dynamicVariables: { greeting: 'Hi! Give me a second.', orient_line: "I'm still pulling up today's picture.", briefing_line: "Hi! Give me a second — I'm still pulling up today's picture.", agenda: '{"items":[],"onTrack":[],"allGood":false}', directory: '{"jobs":[],"crews":[],"records":[]}' }, lead: null, agendaIds: [] };
      }
      return res.json({ signedUrl: data.signed_url, maxSeconds: TEST_TIM_MAX_SECONDS, ...briefing });
    } catch {
      return deny(504, 'TEST_TIM_PROVIDER_TIMEOUT');
    }
  });

  router.post('/api/dev/test-tim/tools/:tool', async (req: Request, res: Response) => {
    if (!guard(req, res)) return;
    const tool = req.params.tool as DataTool;
    if (!(TEST_TIM_DATA_TOOLS as readonly string[]).includes(tool)) {
      return res.status(404).json({ status: 'error', code: 'UNKNOWN_TOOL' });
    }
    const params = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? (req.body as Record<string, unknown>) : {};
    try {
      const tools = await loadTools();
      return res.json(await tools[tool](params));
    } catch (err) {
      logger.warn('[TestTim] fixture tool failed', { tool, reason: err instanceof Error ? err.message.slice(0, 120) : 'unknown' });
      return res.status(503).json({ status: 'error', code: 'FIXTURE_UNAVAILABLE' });
    }
  });

  return router;
}
