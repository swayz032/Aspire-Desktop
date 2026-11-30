import { createAnamChromaRenderer } from './anam-green-screen.mjs';

const video = document.getElementById('ava-depth-source');
const canvas = document.getElementById('ava-depth-cutout');
const requestedPersona = new URLSearchParams(location.search).get('persona');
const persona = requestedPersona === 'finn' || requestedPersona === 'tim' ? requestedPersona : 'ava';
// Finn and Tim are green-screen avatars (chroma key, with a segmentation fallback); Ava uses her own chroma pass.
const greenScreen = persona !== 'ava';
const personaName = persona === 'finn' ? 'Finn' : persona === 'tim' ? 'Tim' : 'Ava';
if (greenScreen) canvas.setAttribute('aria-label', `Live ${personaName} avatar`);
let client;
let closeRenderer;
let started = false;
let stopped = false;
let frameId;
let videoFrame = false;

function post(type, detail = {}) {
  window.parent.postMessage({ source: `${persona}-anam-frame`, type, ...detail }, location.origin);
}

function hasGreenBackdrop() {
  const probe = document.createElement('canvas');
  probe.width = 16;
  probe.height = 12;
  const ctx = probe.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  ctx.drawImage(video, 0, 0, probe.width, probe.height);
  const pixels = ctx.getImageData(0, 0, probe.width, probe.height).data;
  let green = 0;
  let samples = 0;
  for (let y = 1; y < 7; y++) {
    for (const x of [1, 2, 13, 14]) {
      const index = (y * probe.width + x) * 4;
      const channel = pixels[index + 1];
      green += Number(channel > 90 && channel - Math.max(pixels[index], pixels[index + 2]) > 60);
      samples++;
    }
  }
  return green >= samples * .75;
}

function stop() {
  if (stopped) return;
  stopped = true;
  if (videoFrame) video.cancelVideoFrameCallback(frameId);
  else cancelAnimationFrame(frameId);
  closeRenderer?.();
  if (client) void Promise.resolve(client.stopStreaming()).catch(() => {});
}

function fail(message, stage, code) {
  if (stopped) return;
  stop();
  post('error', { stage: greenScreen ? stage : 'test video', message, code });
}

function smoothFinnPlayback() {
  // The pinned Anam SDK wraps the WebRTC connection in its streaming client.
  try {
    const peer = client.streamingClient?.getPeerConnection?.();
    for (const receiver of peer?.getReceivers() ?? []) {
      if (receiver.track && 'jitterBufferTarget' in receiver) receiver.jitterBufferTarget = 70;
    }
  } catch { /* The browser can still use its adaptive buffer. */ }
}

async function start(sessionToken) {
  let stage = 'setup';
  try {
    let render = greenScreen ? null : createAnamChromaRenderer(video, canvas);
    const { createClient, AnamEvent } = await import('/vendor/anam/4.12.0/index.js');
    if (stopped) return;
    client = createClient(sessionToken);
    client.addListener(AnamEvent.CONNECTION_CLOSED, code => {
      if (stopped) return;
      stop();
      post('closed', { code });
    });
    stage = 'stream';
    await client.streamToVideoElement(video.id);
    if (stopped) {
      await client.stopStreaming();
      return;
    }
    let firstFrame = true;
    let previousTime = -1;
    let preparingCutout = false;
    async function prepareFinnCutout() {
      if (hasGreenBackdrop()) {
        render = createAnamChromaRenderer(video, canvas, true);
        canvas.dataset.cutout = 'chroma';
        return;
      }
      const { createFinnRenderer } = await import('/finn-depth-mask.js?v=3');
      const renderer = await createFinnRenderer(video, canvas);
      if (stopped) {
        renderer.close();
        return;
      }
      closeRenderer = renderer.close;
      render = renderer.draw;
      canvas.dataset.cutout = 'segmentation';
    }
    const draw = () => {
      if (stopped) return;
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth && video.currentTime !== previousTime) {
        if (!render) {
          if (!preparingCutout) {
            preparingCutout = true;
            void prepareFinnCutout().catch(() => fail(`The browser could not initialize ${personaName}’s cutout.`, 'setup'));
          }
          schedule();
          return;
        }
        try {
          if (render() !== false) previousTime = video.currentTime;
        } catch {
          fail(`The browser could not render ${personaName}’s cutout.`, 'cutout');
          return;
        }
        if (firstFrame && previousTime !== -1) {
          firstFrame = false;
          if (greenScreen) smoothFinnPlayback();
          post('connected');
        }
      }
      schedule();
    };
    const schedule = () => {
      videoFrame = typeof video.requestVideoFrameCallback === 'function';
      frameId = videoFrame ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
    };
    draw();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The video connection failed.';
    const code = /sign up for a plan|payment required|active (subscription|plan)/i.test(message) ? 'plan_required' :
      error?.name === 'NotAllowedError' || /microphone.*(denied|permission)/i.test(message) ? 'microphone_blocked' : undefined;
    fail(message, stage, code);
  }
}

window.addEventListener('message', event => {
  const { source, type, sessionToken } = event.data ?? {};
  if (window.parent === window || event.source !== window.parent || event.origin !== location.origin || source !== 'aspire-depth') return;
  if (type === 'stop') {
    stop();
    return;
  }
  if (started || stopped || type !== 'start' || typeof sessionToken !== 'string' || !sessionToken) return;
  started = true;
  void start(sessionToken);
});
window.addEventListener('pagehide', stop, { once: true });
