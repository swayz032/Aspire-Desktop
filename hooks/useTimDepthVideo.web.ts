/**
 * Tim's live Anam video for Aspire Depth surfaces (Service Hub Overview rail, homepage Depth card).
 *
 * Mints a depth-test session for persona `tim` (server fails closed when Tim is not the
 * configured Depth persona or is not set up), then drives the transparent cutout page
 * `/ava-depth-test.html?persona=tim` over postMessage. Stops whenever the surface goes inactive.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuthFetch } from '@/lib/authenticatedFetch';

export type TimVideoState = 'idle' | 'connecting' | 'connected';

const PLAN_REQUIRED = 'Anam requires an active plan to start Tim video.';
export const TIM_VIDEO_FRAME_SRC = '/ava-depth-test.html?persona=tim&v=1';

export function useTimDepthVideo(active: boolean) {
  const { authenticatedFetch } = useAuthFetch();
  const [state, setState] = useState<TimVideoState>('idle');
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const request = useRef<AbortController | null>(null);

  const release = useCallback(() => {
    request.current?.abort();
    request.current = null;
    frameRef.current?.contentWindow?.postMessage({ source: 'aspire-depth', type: 'stop' }, window.location.origin);
  }, []);

  const stop = useCallback((message: string | null = null) => {
    release();
    setState('idle');
    setToken(null);
    setError(message);
  }, [release]);

  // Leaving the surface always ends the live session.
  useEffect(() => {
    if (!active) stop();
    return () => { if (active) release(); };
  }, [active, release, stop]);

  useEffect(() => {
    if (!active || state === 'idle') return;
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow ||
          event.data?.source !== 'tim-anam-frame') return;
      if (event.data.type === 'connected') setState('connected');
      if (event.data.type === 'closed') stop();
      if (event.data.type === 'error') {
        const { code, stage } = event.data;
        stop(code === 'plan_required' ? PLAN_REQUIRED :
          code === 'microphone_blocked' ? 'Allow microphone access to start Tim video.' :
          stage === 'setup' || stage === 'cutout' ? 'Tim’s transparent video could not initialize.' :
          'Tim video could not connect. Try again.');
      }
    }
    const timeout = state === 'connecting'
      ? window.setTimeout(() => stop('Tim’s video took too long to connect. Try again.'), 40_000)
      : undefined;
    window.addEventListener('message', onMessage);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('message', onMessage);
    };
  }, [active, state, stop]);

  const toggle = useCallback(async () => {
    if (state !== 'idle' || request.current) {
      stop();
      return;
    }
    setState('connecting');
    setError(null);
    const controller = new AbortController();
    request.current = controller;
    try {
      const response = await authenticatedFetch('/api/anam/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ persona: 'tim', surface: 'depth' }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (!response.ok) {
        const other = data?.target === 'finn' ? 'Finn' : data?.target === 'ava' ? 'Ava' : null;
        stop(response.status === 402 || data?.anamStatus === 402 ? PLAN_REQUIRED :
          data?.error === 'DEPTH_ANAM_TEST_OTHER_PERSONA' ? `Depth test video is currently set to ${other ?? 'another persona'}.` :
          data?.error === 'DEPTH_ANAM_TEST_NOT_CONFIGURED' ? 'Tim’s video isn’t set up yet.' :
          response.status === 401 ? 'Sign in again to start Tim video.' : 'Tim video could not connect. Try again.');
        return;
      }
      if (typeof data?.sessionToken !== 'string' || !data.sessionToken) throw new Error('No session token');
      if (data.presentation === 'depth-test-cutout' && data.persona !== 'tim') {
        stop('The local video server must reload before it can use Tim’s avatar.');
        return;
      }
      setToken(data.sessionToken);
    } catch {
      if (!controller.signal.aborted) stop('Tim video could not connect. Try again.');
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, [authenticatedFetch, state, stop]);

  /** Hand the session token to the cutout frame once it has loaded. */
  const onFrameLoad = useCallback(() => {
    if (!token) return;
    frameRef.current?.contentWindow?.postMessage({ source: 'aspire-depth', type: 'start', sessionToken: token }, window.location.origin);
  }, [token]);

  return { state, token, error, frameRef, toggle, onFrameLoad, stop };
}
