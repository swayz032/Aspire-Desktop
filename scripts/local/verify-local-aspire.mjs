import { access, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import pg from 'pg';

import { parseDotenv } from './configure-runtime.mjs';

const { Pool } = pg;

function isLoopback(value) {
  try {
    return ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(new URL(value).hostname);
  } catch {
    return false;
  }
}

async function defaultQuery(databaseUrl) {
  const pool = new Pool({ connectionString: databaseUrl, max: 1, connectionTimeoutMillis: 5_000 });
  try {
    const result = await pool.query(`
      SELECT
        (SELECT count(*)::int FROM information_schema.tables
          WHERE table_schema = 'public' AND table_type = 'BASE TABLE') AS public_tables,
        (SELECT count(*)::int FROM auth.users) AS auth_users,
        (SELECT count(*)::int FROM public.blueprint_projects) AS blueprint_projects,
        (SELECT count(*)::int FROM public.blueprint_sheets) AS blueprint_sheets
    `);
    return result.rows[0];
  } finally {
    await pool.end();
  }
}

async function probeHtml(fetchImpl, url) {
  const response = await fetchImpl(url);
  const body = await response.text();
  return response.ok && body.toLowerCase().includes('<html');
}

async function probeJson(fetchImpl, url, init, predicate = () => true) {
  const response = await fetchImpl(url, init);
  if (!response.ok) return false;
  const body = await response.json();
  return predicate(body);
}

export async function verifyLocalAspire({
  environment,
  fetchImpl = fetch,
  query,
  storageReport = { status: 'missing', incomplete: [] },
  shortcutExists = false,
} = {}) {
  if (!environment) throw new Error('Aspire environment is required');
  for (const key of ['SUPABASE_URL', 'DATABASE_URL', 'ORCHESTRATOR_URL', 'PUBLIC_BASE_URL']) {
    if (!isLoopback(environment[key])) throw new Error(`${key} must use a loopback local endpoint`);
  }
  if (!environment.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Local service role key is missing');

  const checks = {};
  const attempt = async (name, operation) => {
    try {
      checks[name] = (await operation()) ? 'pass' : 'fail';
    } catch {
      checks[name] = 'fail';
    }
  };

  const baseUrl = environment.PUBLIC_BASE_URL.replace(/\/$/, '');
  const supabaseUrl = environment.SUPABASE_URL.replace(/\/$/, '');
  const orchestratorUrl = environment.ORCHESTRATOR_URL.replace(/\/$/, '');
  await attempt('landing', () => probeHtml(fetchImpl, `${baseUrl}/`));
  await attempt('login', () => probeHtml(fetchImpl, `${baseUrl}/login`));
  await attempt('auth', () => probeJson(fetchImpl, `${supabaseUrl}/auth/v1/health`));
  await attempt('backend', () => probeJson(fetchImpl, `${orchestratorUrl}/healthz`));
  await attempt('desktop', () => probeJson(
    fetchImpl,
    `${baseUrl}/api/health`,
    undefined,
    (body) => body?.checks?.database === true,
  ));

  let inventory = {};
  await attempt('databaseInventory', async () => {
    inventory = await (query ? query() : defaultQuery(environment.DATABASE_URL));
    return inventory.public_tables >= 147
      && inventory.blueprint_projects > 0
      && inventory.blueprint_sheets > 0;
  });
  checks.authUsers = Number(inventory.auth_users) === 8 ? 'pass' : 'fail';

  await attempt('representativeAuthenticatedData', () => probeJson(
    fetchImpl,
    `${supabaseUrl}/rest/v1/blueprint_projects?select=id&limit=1`,
    {
      headers: {
        apikey: environment.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${environment.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    },
    (body) => Array.isArray(body) && body.length === 1,
  ));
  checks.shortcut = shortcutExists ? 'pass' : 'fail';

  const incomplete = Array.isArray(storageReport.incomplete) ? storageReport.incomplete : [];
  const missingSources = incomplete.filter((item) => item.bucket === 'blueprint-raw-pdfs');
  const criticalPass = Object.values(checks).every((value) => value === 'pass');
  const storageStatus = storageReport.status === 'partial' ? 'partial' : (
    storageReport.status === 'complete' ? 'pass' : 'fail'
  );
  return {
    generatedAt: new Date().toISOString(),
    overall: criticalPass ? (storageStatus === 'partial' ? 'partial' : storageStatus) : 'fail',
    checks,
    inventory,
    storage: {
      status: storageStatus,
      verifiedObjectCount: Number(storageReport.verifiedObjectCount || 0),
      incompleteCount: incomplete.length,
      missingSourceCount: missingSources.length,
      missingSourceRestored: missingSources.length === 0,
      incomplete: incomplete.map(({ bucket, objectPath, reason }) => ({ bucket, objectPath, reason })),
    },
  };
}

async function exists(filePath) {
  try { await access(filePath); return true; } catch { return false; }
}

async function writeJsonAtomic(filePath, value) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp-${process.pid}`;
  await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  await rename(temporaryPath, filePath);
}

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--report') args.reportPath = path.resolve(argv[++index]);
    else if (argv[index] === '--env') args.envPath = path.resolve(argv[++index]);
    else if (argv[index] === '--storage-report') args.storagePath = path.resolve(argv[++index]);
    else throw new Error(`Unknown argument: ${argv[index]}`);
  }
  return args;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  const localRoot = path.join(process.env.LOCALAPPDATA, 'AspireLocal');
  const environment = parseDotenv(await readFile(args.envPath ?? path.resolve('.env.local'), 'utf8'));
  const storagePath = args.storagePath ?? path.join(localRoot, 'storage-verification.json');
  const storageReport = JSON.parse(await readFile(storagePath, 'utf8'));
  const shortcutPath = path.join(process.env.USERPROFILE, 'Desktop', 'Aspire Local.lnk');
  const report = await verifyLocalAspire({
    environment,
    storageReport,
    shortcutExists: await exists(shortcutPath),
  });
  if (args.reportPath) await writeJsonAtomic(args.reportPath, report);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.overall === 'fail') process.exitCode = 1;
}
