import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const RECOVERY_BUCKETS = new Set(['blueprint-raw-pdfs', 'blueprint-thumbnails']);
const SKIPPED_DIRECTORIES = new Set([
  '.claude',
  '.git',
  '.npm-cache',
  '.pytest_cache',
  '.ruff_cache',
  '.scratch',
  '.serena',
  '.superpowers',
  '_archive',
  'node_modules',
]);

function normalizeDigest(value) {
  return String(value ?? '')
    .trim()
    .replace(/^sha256:/i, '')
    .replaceAll('"', '')
    .toLowerCase();
}

function uniquePayloads(files) {
  const payloads = new Map();
  for (const file of files) {
    const identity = normalizeDigest(file.sha256) || `path:${file.path}`;
    const existing = payloads.get(identity);
    if (!existing || file.path.localeCompare(existing.path) < 0) {
      payloads.set(identity, file);
    }
  }
  return [...payloads.values()].sort((left, right) => left.path.localeCompare(right.path));
}

export function buildRecoveryManifest(objects, localFiles) {
  const filesBySize = new Map();
  for (const file of localFiles) {
    const size = Number(file.size);
    const current = filesBySize.get(size) ?? [];
    current.push(file);
    filesBySize.set(size, current);
  }

  const mappings = [];
  const missing = [];
  const ambiguous = [];

  for (const object of objects) {
    const bucket = object.bucket;
    const objectPath = object.path;
    const size = Number(object.size);
    const candidates = filesBySize.get(size) ?? [];
    const expectedContentHash = normalizeDigest(object.contentHash);
    const expectedEtag = normalizeDigest(object.etag);

    let selected;
    let evidence;

    if (expectedContentHash) {
      selected = candidates.find(
        (candidate) => normalizeDigest(candidate.sha256) === expectedContentHash,
      );
      if (selected) evidence = 'content-sha256';
    }

    if (!selected && expectedEtag && !expectedEtag.includes('-')) {
      selected = candidates.find(
        (candidate) => normalizeDigest(candidate.md5) === expectedEtag,
      );
      if (selected) evidence = 'etag-md5';
    }

    if (!selected) {
      const payloads = uniquePayloads(candidates);
      if (payloads.length === 1) {
        [selected] = payloads;
        evidence = 'unique-size';
      } else if (payloads.length > 1) {
        ambiguous.push({
          bucket,
          objectPath,
          size,
          candidatePayloads: payloads.length,
        });
        continue;
      }
    }

    if (!selected) {
      missing.push({ bucket, objectPath, size });
      continue;
    }

    mappings.push({
      bucket,
      objectPath,
      localPath: selected.path,
      evidence,
      size,
    });
  }

  return { mappings, missing, ambiguous };
}

function parseDotEnv(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"'))
      || (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }
  return values;
}

async function hashFile(filePath) {
  const sha256 = createHash('sha256');
  const md5 = createHash('md5');
  await new Promise((resolve, reject) => {
    const stream = createReadStream(filePath);
    stream.on('data', (chunk) => {
      sha256.update(chunk);
      md5.update(chunk);
    });
    stream.on('error', reject);
    stream.on('end', resolve);
  });
  return { sha256: sha256.digest('hex'), md5: md5.digest('hex') };
}

async function collectCandidates(directory, targetSizes, output) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name)) {
        await collectCandidates(entryPath, targetSizes, output);
      }
      continue;
    }
    if (!/\.(pdf|png)$/i.test(entry.name)) continue;
    try {
      const details = await stat(entryPath);
      if (targetSizes.has(details.size)) {
        output.push({ path: entryPath, size: details.size });
      }
    } catch {
      // A concurrently removed cache file is not a recovery candidate.
    }
  }
}

function readArgument(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function atomicJsonWrite(outputPath, value) {
  await mkdir(path.dirname(outputPath), { recursive: true });
  const temporaryPath = `${outputPath}.${process.pid}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  await rename(temporaryPath, outputPath);
}

async function main() {
  const envPath = path.resolve(readArgument('--env') ?? '.env.local');
  const outputPath = path.resolve(
    readArgument('--output')
      ?? path.join(process.env.LOCALAPPDATA, 'AspireLocal', 'recovery-manifest.json'),
  );
  const env = parseDotEnv(await readFile(envPath, 'utf8'));
  if (!env.DATABASE_URL) {
    throw new Error(`DATABASE_URL is missing from ${envPath}`);
  }

  const { default: pg } = await import('pg');
  const client = new pg.Client({
    connectionString: env.DATABASE_URL,
    connectionTimeoutMillis: 10_000,
    ssl: { rejectUnauthorized: false },
  });

  let objects;
  try {
    await client.connect();
    await client.query('SET default_transaction_read_only = on');
    const result = await client.query(`
      SELECT
        o.bucket_id AS bucket,
        o.name AS path,
        (o.metadata->>'size')::bigint AS size,
        o.metadata->>'eTag' AS etag,
        p.content_hash AS "contentHash"
      FROM storage.objects o
      LEFT JOIN public.blueprint_projects p
        ON o.bucket_id = 'blueprint-raw-pdfs'
       AND p.pdf_storage_path = o.name
      WHERE o.bucket_id IN ('blueprint-raw-pdfs', 'blueprint-thumbnails')
        AND o.metadata ? 'size'
        AND (o.metadata->>'size') ~ '^[0-9]+$'
      ORDER BY o.bucket_id, o.name
    `);
    objects = result.rows.filter((object) => RECOVERY_BUCKETS.has(object.bucket));
  } finally {
    await client.end().catch(() => {});
  }

  const targetSizes = new Set(objects.map((object) => Number(object.size)));
  const workspaceRoot = path.resolve(process.cwd(), '..');
  const roots = [
    path.join(homedir(), 'Desktop'),
    path.join(homedir(), 'Documents'),
    path.join(homedir(), 'Downloads'),
    path.join(homedir(), 'OneDrive'),
    workspaceRoot,
  ].filter((root, index, all) => existsSync(root) && all.indexOf(root) === index);

  const candidates = [];
  for (const root of roots) {
    await collectCandidates(root, targetSizes, candidates);
  }
  candidates.sort((left, right) => left.path.localeCompare(right.path));

  const hashedCandidates = [];
  for (let index = 0; index < candidates.length; index += 4) {
    const batch = candidates.slice(index, index + 4);
    const hashedBatch = await Promise.all(batch.map(async (candidate) => ({
      ...candidate,
      ...(await hashFile(candidate.path)),
    })));
    hashedCandidates.push(...hashedBatch);
  }

  const recovery = buildRecoveryManifest(objects, hashedCandidates);
  const bucketCounts = Object.fromEntries(
    [...RECOVERY_BUCKETS].map((bucket) => [bucket, {
      objects: objects.filter((object) => object.bucket === bucket).length,
      mapped: recovery.mappings.filter((mapping) => mapping.bucket === bucket).length,
      missing: recovery.missing.filter((item) => item.bucket === bucket).length,
      ambiguous: recovery.ambiguous.filter((item) => item.bucket === bucket).length,
    }]),
  );
  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    source: 'restricted-supabase-direct-postgres-read-only',
    bucketCounts,
    ...recovery,
  };
  await atomicJsonWrite(outputPath, manifest);

  console.log(`Recovery manifest written: ${outputPath}`);
  for (const [bucket, counts] of Object.entries(bucketCounts)) {
    console.log(
      `${bucket}: objects=${counts.objects} mapped=${counts.mapped} missing=${counts.missing} ambiguous=${counts.ambiguous}`,
    );
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main().catch((error) => {
    console.error(`Recovery manifest failed: ${error.message}`);
    process.exitCode = 1;
  });
}
