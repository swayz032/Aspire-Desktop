import { useCallback, useEffect, useRef, useState } from 'react';
import {
  advanceReview, beginReview, nextReviewWake, respondToReview,
  type ReviewAction, type ReviewEnvironment, type ReviewSettings, type ReviewState, type WorkspaceReady,
} from '@/lib/proactive/review';

export const reviewTab = Math.random().toString(36).slice(2);
type Change = (state: ReviewState | null) => ReviewState | null;

function read(key: string): ReviewState | null {
  try {
    const state = JSON.parse(localStorage.getItem(key) ?? 'null') as ReviewState | null;
    return state?.version === 1 && state.task && state.call && Array.isArray(state.log) ? state : null;
  } catch {
    return null;
  }
}

export function useReviewWorkflow(
  key: string | null,
  owner: ReviewEnvironment,
  settings: ReviewSettings,
  paused = false,
) {
  const [entry, setEntry] = useState<{ key: string; state: ReviewState | null }>();
  const state = entry?.key === key ? entry?.state ?? null : null;
  const environment = useRef({ owner, settings, paused });
  environment.current = { owner, settings, paused };

  const change = useCallback(async (update: Change) => {
    if (!key || typeof window === 'undefined') return;
    const apply = () => {
      const current = read(key);
      let next = update(current);
      if (next !== current) {
        try {
          if (next) localStorage.setItem(key, JSON.stringify(next));
          else localStorage.removeItem(key);
        } catch {
          next = current;
        }
      }
      setEntry(previous => previous?.key === key && previous.state === null && next === null ? previous : { key, state: next });
    };
    if (navigator.locks) await navigator.locks.request(key, apply);
    else apply();
  }, [key]);

  const tick = useCallback(() => change(current => {
    const latest = environment.current;
    return current && !latest.paused ? advanceReview(current, latest.owner, latest.settings, Date.now()) : current;
  }), [change]);

  useEffect(() => {
    if (!key) return;
    const refresh = (event: StorageEvent) => {
      if (event.key === key || event.key === null) setEntry({ key, state: read(key) });
    };
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [key]);

  useEffect(() => {
    void tick();
  }, [tick, owner.available, owner.busy, owner.workspace, paused, settings]);

  const dueAt = nextReviewWake(state);
  useEffect(() => {
    if (!key || paused || dueAt === undefined) return;
    const timer = window.setTimeout(() => void tick(), Math.max(0, dueAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [key, dueAt, paused, tick]);

  const start = useCallback((event: WorkspaceReady | (() => WorkspaceReady), replay = false, simulation?: Pick<typeof environment.current, 'owner' | 'settings'>) => change(current => {
    if (current && !replay) return current;
    const latest = environment.current;
    const now = Date.now();
    const { owner, settings } = simulation ?? latest;
    const next = beginReview(null, typeof event === 'function' ? event() : event, settings, now);
    if (!next) return current;
    return latest.paused ? next : advanceReview(next, owner, settings, now);
  }), [change]);

  const respond = useCallback((action: ReviewAction) => change(current =>
    current && respondToReview(current, action, reviewTab, Date.now())), [change]);
  const reset = useCallback(() => change(() => null), [change]);
  return { state, start, respond, reset };
}
