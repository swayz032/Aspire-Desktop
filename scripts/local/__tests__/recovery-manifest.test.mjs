import assert from 'node:assert/strict';
import test from 'node:test';

import { buildRecoveryManifest } from '../recovery-manifest.mjs';

test('maps an object when file size identifies one unique payload', () => {
  const result = buildRecoveryManifest(
    [{ bucket: 'raw', path: 'suite/job/raw.pdf', size: 42, etag: null }],
    [{ path: 'C:/files/a.pdf', size: 42, sha256: 'abc', md5: '111' }],
  );

  assert.deepEqual(result.mappings, [
    {
      bucket: 'raw',
      objectPath: 'suite/job/raw.pdf',
      localPath: 'C:/files/a.pdf',
      evidence: 'unique-size',
      size: 42,
    },
  ]);
  assert.equal(result.missing.length, 0);
  assert.equal(result.ambiguous.length, 0);
});

test('treats duplicate local paths with the same payload as one candidate', () => {
  const result = buildRecoveryManifest(
    [{ bucket: 'raw', path: 'suite/job/raw.pdf', size: 42, etag: null }],
    [
      { path: 'C:/files/a.pdf', size: 42, sha256: 'abc', md5: '111' },
      { path: 'D:/copies/a.pdf', size: 42, sha256: 'abc', md5: '111' },
    ],
  );

  assert.equal(result.mappings.length, 1);
  assert.equal(result.mappings[0].evidence, 'unique-size');
});

test('prefers an exact storage etag over another same-size payload', () => {
  const result = buildRecoveryManifest(
    [{ bucket: 'thumbs', path: 'suite/job/page-1.png', size: 42, etag: '222' }],
    [
      { path: 'C:/files/a.png', size: 42, sha256: 'abc', md5: '111' },
      { path: 'C:/files/b.png', size: 42, sha256: 'def', md5: '222' },
    ],
  );

  assert.equal(result.mappings.length, 1);
  assert.equal(result.mappings[0].localPath, 'C:/files/b.png');
  assert.equal(result.mappings[0].evidence, 'etag-md5');
});

test('refuses ambiguous same-size payloads without stronger evidence', () => {
  const result = buildRecoveryManifest(
    [{ bucket: 'raw', path: 'suite/job/raw.pdf', size: 42, etag: null }],
    [
      { path: 'C:/files/a.pdf', size: 42, sha256: 'abc', md5: '111' },
      { path: 'C:/files/b.pdf', size: 42, sha256: 'def', md5: '222' },
    ],
  );

  assert.equal(result.mappings.length, 0);
  assert.equal(result.ambiguous.length, 1);
  assert.equal(result.missing.length, 0);
});

test('reports cloud-only objects as missing without inventing a mapping', () => {
  const result = buildRecoveryManifest(
    [{ bucket: 'raw', path: 'suite/job/raw.pdf', size: 42, etag: null }],
    [],
  );

  assert.equal(result.mappings.length, 0);
  assert.deepEqual(result.missing, [
    { bucket: 'raw', objectPath: 'suite/job/raw.pdf', size: 42 },
  ]);
});
