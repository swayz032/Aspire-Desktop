import { constants } from 'node:fs';
import { access, copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function parseDotenv(text) {
  const values = {};
  for (const rawLine of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const match = rawLine.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if (value.length >= 2 && value[0] === value.at(-1) && ['"', "'"].includes(value[0])) {
      if (value[0] === '"') {
        try { value = JSON.parse(value); } catch { value = value.slice(1, -1); }
      } else {
        value = value.slice(1, -1);
      }
    }
    values[match[1]] = value;
  }
  return values;
}

function formatValue(value) {
  if (value === '') return '';
  if (/^[A-Za-z0-9_./:@%+,?&=-]+$/.test(value)) return value;
  return JSON.stringify(value);
}

function updateDotenv(text, updates) {
  const remaining = new Map(Object.entries(updates));
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map((line) => {
    const match = line.match(/^(\s*(?:export\s+)?)([A-Za-z_][A-Za-z0-9_]*)(\s*=).*$/);
    if (!match || !remaining.has(match[2])) return line;
    const value = remaining.get(match[2]);
    remaining.delete(match[2]);
    return `${match[1]}${match[2]}${match[3]}${formatValue(value)}`;
  });
  while (lines.length && lines.at(-1) === '') lines.pop();
  if (lines.length) lines.push('');
  for (const [key, value] of remaining) lines.push(`${key}=${formatValue(value)}`);
  return `${lines.join('\n')}\n`;
}

async function exists(filePath) {
  try {
    await access(filePath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function writeAtomic(filePath, contents) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  await writeFile(temporaryPath, contents, { encoding: 'utf8', mode: 0o600 });
  await rename(temporaryPath, filePath);
}

export async function configureRuntime({ desktopEnvPath, statusPath, backendDir }) {
  const originalDesktop = await readFile(desktopEnvPath, 'utf8');
  const status = parseDotenv(await readFile(statusPath, 'utf8'));
  for (const key of ['API_URL', 'DB_URL', 'ANON_KEY', 'SERVICE_ROLE_KEY', 'JWT_SECRET']) {
    if (!status[key]) throw new Error(`Local Supabase status is missing ${key}`);
  }

  const backupPath = `${desktopEnvPath}.aspire-cloud-backup`;
  const backupCreated = !(await exists(backupPath));
  if (backupCreated) await copyFile(desktopEnvPath, backupPath, constants.COPYFILE_EXCL);

  const existingDesktop = parseDotenv(originalDesktop);
  const desktopUpdates = {
    SUPABASE_URL: status.API_URL,
    EXPO_PUBLIC_SUPABASE_URL: status.API_URL,
    SUPABASE_ANON_KEY: status.ANON_KEY,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: status.ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
    DATABASE_URL: status.DB_URL,
    ORCHESTRATOR_URL: 'http://127.0.0.1:8000',
    PUBLIC_BASE_URL: 'http://localhost:5000',
    EXPO_PUBLIC_SERVER_URL: 'http://localhost:5000',
    NODE_ENV: 'production',
    PORT: '5000',
    ASPIRE_ENV: 'production',
    ASPIRE_CORS_ORIGINS: 'http://localhost:5000,http://127.0.0.1:5000',
  };
  for (const key of Object.keys(existingDesktop)) {
    if (key.startsWith('RAILWAY_')) desktopUpdates[key] = '';
  }
  await writeAtomic(desktopEnvPath, updateDotenv(originalDesktop, desktopUpdates));

  const backendEnvPath = path.join(backendDir, '.env');
  const backendBackupPath = path.join(path.dirname(statusPath), 'orchestrator.env.aspire-cloud-backup');
  const originalBackend = (await exists(backendEnvPath)) ? await readFile(backendEnvPath, 'utf8') : '';
  if (originalBackend && !(await exists(backendBackupPath))) {
    await copyFile(backendEnvPath, backendBackupPath, constants.COPYFILE_EXCL);
  }
  const existingBackend = parseDotenv(originalBackend);
  const backendUpdates = {
    ASPIRE_SUPABASE_URL: status.API_URL,
    ASPIRE_SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
    SUPABASE_JWT_SECRET: status.JWT_SECRET,
    ASPIRE_LANGGRAPH_CHECKPOINTER: 'postgres',
    ASPIRE_LANGGRAPH_POSTGRES_DSN: status.DB_URL,
    ASPIRE_HOST: '127.0.0.1',
    ASPIRE_PORT: '8000',
    ASPIRE_CORS_ORIGINS: 'http://localhost:5000,http://127.0.0.1:5000',
    ASPIRE_ASPIRE_ENV: 'dev',
    ASPIRE_ENV: 'dev',
    ASPIRE_DOMAIN_RAIL_URL: '',
    ASPIRE_POLICY_EVAL_URL: '',
  };

  const directMappings = {
    ASPIRE_TOKEN_SIGNING_KEY: ['ASPIRE_TOKEN_SIGNING_KEY'],
    TOKEN_SIGNING_SECRET: ['TOKEN_SIGNING_SECRET', 'ASPIRE_TOKEN_SIGNING_KEY'],
    ASPIRE_TOOL_SECRET: ['ASPIRE_TOOL_SECRET', 'TOOL_WEBHOOK_SHARED_SECRET'],
    ASPIRE_S2S_HMAC_SECRET: ['ASPIRE_S2S_HMAC_SECRET', 'S2S_HMAC_SECRET_ACTIVE'],
    ASPIRE_OPENAI_API_KEY: ['ASPIRE_OPENAI_API_KEY', 'OPENAI_API_KEY', 'ASPIRE_OPENAI_KEY'],
    OPENAI_API_KEY: ['OPENAI_API_KEY', 'ASPIRE_OPENAI_API_KEY', 'ASPIRE_OPENAI_KEY'],
    ASPIRE_STRIPE_API_KEY: ['ASPIRE_STRIPE_API_KEY', 'STRIPE_SECRET_KEY'],
    ASPIRE_STRIPE_WEBHOOK_SECRET: ['ASPIRE_STRIPE_WEBHOOK_SECRET', 'STRIPE_WEBHOOK_SECRET'],
    ASPIRE_PANDADOC_API_KEY: ['ASPIRE_PANDADOC_API_KEY'],
    ASPIRE_DEEPGRAM_API_KEY: ['ASPIRE_DEEPGRAM_API_KEY', 'DEEPGRAM_API_KEY'],
    ASPIRE_ELEVENLABS_API_KEY: ['ASPIRE_ELEVENLABS_API_KEY', 'ELEVENLABS_API_KEY'],
    ASPIRE_ELEVENLABS_TOOL_WEBHOOK_SECRET: ['ASPIRE_ELEVENLABS_TOOL_WEBHOOK_SECRET'],
    ASPIRE_TWILIO_ACCOUNT_SID: ['ASPIRE_TWILIO_ACCOUNT_SID', 'TWILIO_ACCOUNT_SID'],
    ASPIRE_TWILIO_AUTH_TOKEN: ['ASPIRE_TWILIO_AUTH_TOKEN', 'TWILIO_AUTH_TOKEN'],
    ASPIRE_TWILIO_VOICE_API_KEY_SID: ['ASPIRE_TWILIO_VOICE_API_KEY_SID', 'TWILIO_VOICE_API_KEY_SID'],
    ASPIRE_TWILIO_VOICE_API_KEY_SECRET: ['ASPIRE_TWILIO_VOICE_API_KEY_SECRET', 'TWILIO_VOICE_API_KEY_SECRET'],
    ASPIRE_TWILIO_TWIML_APP_SID: ['ASPIRE_TWILIO_TWIML_APP_SID', 'TWILIO_TWIML_APP_SID'],
    ASPIRE_APIFY_API_KEY: ['ASPIRE_APIFY_API_KEY', 'APIFY_API_KEY'],
    ASPIRE_ATTOM_API_KEY: ['ASPIRE_ATTOM_API_KEY', 'ATTOM_API_KEY'],
    ASPIRE_GOOGLE_MAPS_API_KEY: ['ASPIRE_GOOGLE_MAPS_API_KEY', 'GOOGLE_MAPS_API_KEY'],
    ASPIRE_TOMTOM_API_KEY: ['ASPIRE_TOMTOM_API_KEY', 'TOMTOM_API_KEY'],
    ASPIRE_HERE_API_KEY: ['ASPIRE_HERE_API_KEY', 'HERE_API_KEY'],
    ASPIRE_FOURSQUARE_API_KEY: ['ASPIRE_FOURSQUARE_API_KEY', 'FOURSQUARE_SERVICE_KEY'],
    ASPIRE_MAPBOX_ACCESS_TOKEN: ['ASPIRE_MAPBOX_ACCESS_TOKEN', 'MAPBOX_SECRET_TOKEN'],
    ASPIRE_PLAID_CLIENT_ID: ['ASPIRE_PLAID_CLIENT_ID', 'PLAID_CLIENT_ID'],
    ASPIRE_PLAID_SECRET: ['ASPIRE_PLAID_SECRET', 'PLAID_SECRET'],
    ASPIRE_QUICKBOOKS_CLIENT_ID: ['ASPIRE_QUICKBOOKS_CLIENT_ID', 'QUICKBOOKS_CLIENT_ID'],
    ASPIRE_QUICKBOOKS_CLIENT_SECRET: ['ASPIRE_QUICKBOOKS_CLIENT_SECRET', 'QUICKBOOKS_CLIENT_SECRET'],
    ASPIRE_GUSTO_CLIENT_ID: ['ASPIRE_GUSTO_CLIENT_ID', 'GUSTO_CLIENT_ID'],
    ASPIRE_GUSTO_CLIENT_SECRET: ['ASPIRE_GUSTO_CLIENT_SECRET', 'GUSTO_CLIENT_SECRET'],
    ASPIRE_ZOOM_API_KEY: ['ASPIRE_ZOOM_API_KEY', 'ZOOM_API_KEY'],
    ASPIRE_ZOOM_API_SECRET: ['ASPIRE_ZOOM_API_SECRET', 'ZOOM_API_SECRET'],
  };
  for (const [target, candidates] of Object.entries(directMappings)) {
    const value = candidates
      .flatMap((name) => [existingBackend[name], existingDesktop[name]])
      .find(Boolean);
    if (value) backendUpdates[target] = value;
  }
  await writeAtomic(backendEnvPath, updateDotenv(originalBackend, backendUpdates));

  const requiredDesktop = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'DATABASE_URL', 'ORCHESTRATOR_URL'];
  const requiredBackend = ['ASPIRE_SUPABASE_URL', 'ASPIRE_SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_JWT_SECRET'];
  return {
    backupCreated,
    desktop: Object.fromEntries(requiredDesktop.map((key) => [key, 'SET'])),
    backend: Object.fromEntries(requiredBackend.map((key) => [key, 'SET'])),
  };
}

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--supabase-status') options.statusPath = path.resolve(argv[++index]);
    else if (token === '--backend') options.backendDir = path.resolve(argv[++index]);
    else if (token === '--env') options.desktopEnvPath = path.resolve(argv[++index]);
    else throw new Error(`Unknown argument: ${token}`);
  }
  return options;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  const summary = await configureRuntime({
    desktopEnvPath: args.desktopEnvPath ?? path.resolve('.env.local'),
    statusPath: args.statusPath,
    backendDir: args.backendDir,
  });
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
}
