import { useEffect, useRef, useState, type MutableRefObject } from 'react';

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onaudiostart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: {
    resultIndex: number;
    results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
  }) => void) | null;
  start: () => void;
  abort: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

export type WakeAgent = 'ava' | 'finn';
export type WakeScope = 'ava' | 'finn' | 'both';
export type WakeMicRelease = MutableRefObject<(() => Promise<boolean>) | null>;

const wakePhrases: Record<WakeScope, RegExp> = {
  ava: /\bhey[\s,]+(ava|eva)\b/i,
  finn: /\b(?:hey|hi)[\s,]*(finn?|fynn)\b/i,
  both: /\b(?:hey[\s,]+(ava|eva)|(?:hey|hi)[\s,]*(finn?|fynn))\b/i,
};

export function useAvaWakePhrase(available: boolean, scope: WakeScope, onWake: (agent: WakeAgent) => void, micRelease?: WakeMicRelease) {
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const wake = useRef(onWake);
  wake.current = onWake;

  useEffect(() => {
    if (!available) return;
    setError('');
    const browser = window as SpeechWindow;
    const SpeechRecognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Wake phrases are unavailable in this browser.');
      return;
    }

    const recognition = new SpeechRecognition();
    const allowFinn = scope !== 'ava';
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = allowFinn;
    recognition.maxAlternatives = allowFinn ? 4 : 1;
    let stopped = false;
    let running = false;
    let finishRelease: ((released: boolean) => void) | undefined;
    let pendingWake: WakeAgent | null = null;
    let captureRetries = 0;
    let restartDelay = 300;
    let restart: ReturnType<typeof setTimeout> | undefined;
    let handoffTimeout: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      try {
        recognition.start();
        running = true;
      } catch {
        stopped = true;
        setError('Could not start wake listening.');
      }
    };
    recognition.onresult = ({ results, resultIndex }) => {
      if (stopped || pendingWake) return;
      for (let index = resultIndex; index < results.length; index++) {
        const result = results[index];
        // Wake early only on a complete, unambiguous interim phrase.
        const transcripts = Array.from(result, ({ transcript }) => transcript.trim());
        const first = transcripts[0] ?? '';
        const name = result.isFinal
          ? transcripts.map(transcript => wakePhrases[scope].exec(transcript)?.slice(1).find(Boolean)).find(Boolean)
          : allowFinn ? /^(?:hey|hi)[\s,]*(finn?|fynn)[.!?]?$/i.exec(first)?.[1] : undefined;
        // Chrome can return these two guesses together for a short "Hey Finn".
        const matchesFinn = allowFinn && result.isFinal && /^(haven|hyphen)[.!?]?$/i.test(first) &&
          transcripts.some(transcript => /^hyphen[.!?]?$/i.test(transcript)) &&
          transcripts.some(transcript => /^hey[\s,]+friend[.!?]?$/i.test(transcript));
        if (name || matchesFinn) {
          pendingWake = name && /^(ava|eva)$/i.test(name) ? 'ava' : 'finn';
          handoffTimeout = setTimeout(() => {
            pendingWake = null;
            stopped = true;
            setError('The browser did not release the wake microphone.');
          }, 2500);
          recognition.abort();
          return;
        }
      }
    };
    recognition.onerror = ({ error: reason }) => {
      if (stopped || pendingWake || reason === 'no-speech' || reason === 'aborted') return;
      if (reason === 'audio-capture' && captureRetries < 3) {
        restartDelay = 300 * 2 ** captureRetries++;
        return;
      }
      stopped = true;
      setError(reason === 'not-allowed'
        ? 'Allow microphone access in your browser to use wake phrases.'
        : reason === 'audio-capture'
          ? 'Your browser could not access a microphone.'
          : 'The browser speech service could not start.');
    };
    recognition.onaudiostart = () => {
      captureRetries = 0;
      restartDelay = 300;
    };
    recognition.onend = () => {
      running = false;
      finishRelease?.(true);
      if (stopped) return;
      if (pendingWake) {
        const agent = pendingWake;
        pendingWake = null;
        stopped = true;
        clearTimeout(handoffTimeout);
        wake.current(agent);
        return;
      }
      restart = setTimeout(start, restartDelay);
    };
    const release = () => {
      stopped = true;
      clearTimeout(restart);
      clearTimeout(handoffTimeout);
      if (!running) return Promise.resolve(true);
      return new Promise<boolean>(resolve => {
        const timeout = setTimeout(() => finishRelease?.(false), 2500);
        finishRelease = released => {
          clearTimeout(timeout);
          finishRelease = undefined;
          resolve(released);
        };
        recognition.abort();
      });
    };
    if (micRelease) micRelease.current = release;
    start();

    return () => {
      stopped = true;
      clearTimeout(restart);
      clearTimeout(handoffTimeout);
      recognition.onresult = recognition.onerror = recognition.onaudiostart = null;
      if (micRelease?.current === release) micRelease.current = null;
      if (!finishRelease) {
        recognition.onend = null;
        recognition.abort();
      }
    };
  }, [available, scope, attempt, micRelease]);

  return { error: available ? error : '', retry: () => setAttempt(value => value + 1) };
}
