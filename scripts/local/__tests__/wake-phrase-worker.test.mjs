import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import test from 'node:test';
import { tsImport } from 'tsx/esm/api';

test('a resampled microphone peak cannot disable the wake detector', async (t) => {
  const messages = [];
  const previousSelf = globalThis.self;
  const worker = { postMessage: ({ type }) => messages.push(type) };
  globalThis.self = worker;
  t.after(() => {
    if (previousSelf === undefined) delete globalThis.self;
    else globalThis.self = previousSelf;
  });
  t.mock.method(globalThis, 'fetch', async url => {
    const asset = new URL('../../../public/wake-phrase/' + basename(url.pathname), import.meta.url);
    return new Response(await readFile(asset));
  });
  await tsImport('../../wake-phrase-worker.ts', import.meta.url);
  await worker.onmessage({ data: { type: 'start', includeAva: true } });
  assert.deepEqual(messages, ['ready']);

  const samples = new Float32Array(1600);
  samples.set([1.00043, -1.00043]);
  await worker.onmessage({ data: { type: 'audio', samples, sampleRate: 16000 } });
  assert.deepEqual(messages, ['ready'], 'one peak must not send the listener into fallback');
});
