import { createKeywordSpotter, initKWSModule, type KeywordSpotter } from '@sherpaw/kws/core';

const hey = ['▁HE', 'Y'];
// The tokenizer can split the greeting and name or hear them as a single word.
const finnGreetings = [hey, ['▁HE'], ['▁HI'], ['▁HIGH']];
const finn = {
  label: 'finn',
  score: 1.5,
  threshold: 0.20,
  matches: finnGreetings.flatMap(greeting => ['▁F', 'F'].flatMap(initial => [
    { tokens: [...greeting, initial, 'IN', 'N'] },
    { tokens: [...greeting, initial, 'IN'] },
  ])),
};
const ava = {
  label: 'ava',
  score: 1.5,
  matches: [hey, ['▁HE']].flatMap(greeting => ['▁A', 'A', '▁E', 'E'].map(initial => ({
    tokens: [...greeting, initial, 'V', 'A'],
  }))),
};
let detector: KeywordSpotter | undefined;
type AudioBlock = { samples: Float32Array; sampleRate: number };
const startupAudio: AudioBlock[] = [];
let initialized = false;
const preRollFrames = 20;
const preRoll: Float32Array[] = [];
let inSpeech = false;
let silentFrames = 0;

function detect(spotter: KeywordSpotter, samples: Float32Array, sampleRate: number) {
  const frameSize = Math.round(sampleRate / 100);
  for (let offset = 0; offset < samples.length; offset += frameSize) {
    const frame = samples.subarray(offset, offset + frameSize);
    let energy = 0;
    for (let i = 0; i < frame.length; i++) {
      // Web Audio resampling can overshoot full scale. The decoder rejects the whole block on one peak.
      const sample = Number.isFinite(frame[i]) ? Math.max(-1, Math.min(1, frame[i])) : 0;
      frame[i] = sample;
      energy += sample * sample;
    }
    const voiced = energy > frame.length * 0.009 ** 2;
    if (!inSpeech && !voiced) {
      preRoll.push(frame.slice());
      if (preRoll.length > preRollFrames) preRoll.shift();
      continue;
    }
    if (!inSpeech) {
      // Align the decoder to speech onset with 200 ms of pre-roll for soft consonants.
      const prefix = new Float32Array(preRollFrames * frameSize);
      preRoll.forEach((part, index) => prefix.set(part, (preRollFrames - preRoll.length + index) * frameSize));
      preRoll.length = 0;
      spotter.processAudio(prefix, sampleRate);
      inSpeech = true;
    }
    const [hit] = spotter.processAudio(frame, sampleRate);
    if (hit) return hit;
    silentFrames = voiced ? 0 : silentFrames + 1;
    if (silentFrames === 100) {
      spotter.reset();
      inSpeech = false;
      silentFrames = 0;
    }
  }
}

async function initialize(includeAva: boolean) {
  const [module, model, metadata] = await Promise.all([
    initKWSModule(),
    fetch(new URL('./preload.data', import.meta.url)),
    fetch(new URL('./preload.js.metadata', import.meta.url)),
  ]);
  if (!model.ok || !metadata.ok) throw new Error('Could not load wake model');
  const [bytes, { files }] = await Promise.all([
    model.arrayBuffer(),
    metadata.json() as Promise<{ files: { filename: string; start: number; end: number }[] }>,
  ]);
  for (const { filename, start, end } of files) {
    module.FS.writeFile(filename, new Uint8Array(bytes, start, end - start));
  }
  detector = createKeywordSpotter(module, {
    model: { encoder: '/encoder.onnx', decoder: '/decoder.onnx', joiner: '/joiner.onnx', tokens: '/tokens.txt' },
    keywords: includeAva ? [finn, ava] : [finn],
    maxActivePaths: 8,
  });
  initialized = true;
  self.postMessage({ type: 'ready' });
}

function receiveAudio({ samples, sampleRate }: AudioBlock) {
  if (!initialized) {
    // Keep the last three seconds in memory so a phrase spoken during startup still works.
    startupAudio.push({ samples, sampleRate });
    if (startupAudio.length > 30) startupAudio.shift();
    return;
  }
  if (!detector) return;
  const hit = detect(detector, samples, sampleRate);
  if (hit) {
    detector.dispose();
    detector = undefined;
    self.postMessage({ type: 'wake', agent: hit.label });
  }
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'start') {
      await initialize(data.includeAva);
      startupAudio.splice(0).forEach(receiveAudio);
    } else if (data.type === 'audio') {
      receiveAudio(data);
    }
  } catch {
    self.postMessage({ type: 'error' });
  }
};
