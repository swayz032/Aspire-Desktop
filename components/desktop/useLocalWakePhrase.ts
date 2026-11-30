import { useEffect, useRef, useState } from 'react';
import type { WakeAgent, WakeMicRelease, WakeScope } from './useAvaWakePhrase';

type WakeState = 'loading' | 'listening' | 'needs-gesture' | 'blocked' | 'fallback';
type WorkerMessage = { type: 'ready' | 'error' } | { type: 'wake'; agent: WakeAgent };

export function useLocalWakePhrase(
  enabled: boolean, scope: WakeScope, onWake: (agent: WakeAgent) => void, micRelease: WakeMicRelease, debug: boolean,
) {
  const [state, setState] = useState<WakeState>('loading');
  const [attempt, setAttempt] = useState(0);
  const wake = useRef(onWake);
  wake.current = onWake;
  const resumeAudio = useRef<(() => void) | null>(null);
  const diagnostics = useRef({ modelReady: false, level: 0 });
  const useBrowserFallback = state === 'fallback';

  useEffect(() => {
    if (!enabled || useBrowserFallback) return;
    diagnostics.current = { modelReady: false, level: 0 };
    setState('loading');
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode || !window.Worker) {
      setState('fallback');
      return;
    }

    let context: AudioContext | undefined;
    let capture: AudioWorkletNode | undefined;
    let streamRequest: Promise<MediaStream | null> | undefined;
    let worker: Worker | undefined;
    let releasePromise: Promise<boolean> | undefined;
    let modelTimeout: number | undefined;
    const startup = new AbortController();

    const release = () => {
      if (releasePromise) return releasePromise;
      window.clearTimeout(modelTimeout);
      startup.abort();
      worker?.terminate();
      if (capture) capture.port.onmessage = null;
      resumeAudio.current = null;
      const stopCapture = streamRequest?.then(stream => {
        stream?.getTracks().forEach(track => track.stop());
      }, () => {});
      releasePromise = Promise.allSettled([stopCapture, context?.close()]).then(() => true);
      return releasePromise;
    };
    micRelease.current = release;

    function fail(next: 'blocked' | 'fallback') {
      if (releasePromise) return;
      void release().then(() => {
        if (micRelease.current === release) setState(next);
      });
    }

    async function requestMicrophone() {
      let lastError: unknown;
      // The previous voice session can close just before the browser releases its microphone.
      for (const delay of [0, 250, 600]) {
        if (delay) await new Promise(resolve => window.setTimeout(resolve, delay));
        if (releasePromise) return null;
        try {
          return await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true } });
        } catch (error) {
          if (!(error instanceof DOMException) || error.name !== 'NotReadableError') throw error;
          lastError = error;
        }
      }
      throw lastError;
    }

    async function listen() {
      try {
        const audio = new AudioContext({ sampleRate: 16000 });
        context = audio;
        let connected = false;
        const updateState = () => {
          if (releasePromise) return;
          setState(audio.state !== 'running' ? 'needs-gesture' : connected ? 'listening' : 'loading');
        };
        audio.onstatechange = updateState;
        resumeAudio.current = () => void audio.resume().then(updateState, () => fail('fallback'));
        updateState();
        await audio.audioWorklet.addModule('/wake-phrase/capture-worklet.js');
        if (releasePromise) return;
        streamRequest = requestMicrophone();
        const stream = await streamRequest;
        if (releasePromise || !stream) return;
        capture = new AudioWorkletNode(audio, 'aspire-wake-phrase', { channelCount: 1 });
        capture.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
          if (debug) {
            const rms = Math.sqrt(data.reduce((sum, sample) => sum + sample * sample, 0) / data.length);
            diagnostics.current.level = Math.max(rms, diagnostics.current.level * 0.85);
          }
          worker?.postMessage({ type: 'audio', samples: data, sampleRate: audio.sampleRate }, [data.buffer]);
        };
        audio.createMediaStreamSource(stream).connect(capture).connect(audio.destination);
        connected = true;
        updateState();
      } catch (error) {
        fail(error instanceof DOMException && ['NotAllowedError', 'NotFoundError', 'NotReadableError'].includes(error.name)
          ? 'blocked' : 'fallback');
      }
    }

    async function startDetector() {
      try {
        const response = await fetch('/wake-phrase/runtime.json', { cache: 'no-cache', signal: startup.signal });
        if (!response.ok) throw new Error('Wake runtime unavailable');
        const { version } = await response.json();
        if (typeof version !== 'string' || !/^[a-f0-9]{16}$/.test(version)) throw new Error('Invalid wake runtime');
        if (releasePromise) return;
        worker = new Worker(`/vendor/wake-phrase/${version}/worker.js`, { type: 'module' });
        worker.onerror = () => fail('fallback');
        worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
          if (releasePromise) return;
          if (data.type === 'ready') {
            diagnostics.current.modelReady = true;
            window.clearTimeout(modelTimeout);
          } else if (data.type === 'wake') {
            void release().then(() => {
              if (micRelease.current === release) wake.current(data.agent);
            });
          } else {
            fail('fallback');
          }
        };
        worker.postMessage({ type: 'start', includeAva: scope === 'both' });
        void listen();
      } catch {
        fail('fallback');
      }
    }
    modelTimeout = window.setTimeout(() => fail('fallback'), 12000);
    void startDetector();

    return () => {
      if (micRelease.current === release) micRelease.current = null;
      void release();
    };
  }, [attempt, debug, enabled, micRelease, scope, useBrowserFallback]);

  return {
    state,
    diagnostics,
    enable: () => resumeAudio.current?.(),
    retry: () => {
      setState('loading');
      setAttempt(value => value + 1);
    },
  };
}
