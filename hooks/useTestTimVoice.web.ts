/**
 * Test Tim voice session for the Service Hub (Magic Canvas V1.1 — development only, NOT production Tim).
 *
 * Enabled only when EXPO_PUBLIC_TEST_TIM=true at build time; production builds leave it off.
 * The local server mints a private signed URL (key stays server-side) and hosts the four synthetic
 * fixture tools; the two canvas tools go through the registered Magic Canvas engine and fail closed
 * with CANVAS_UNAVAILABLE until a canvas is mounted. Nothing here can write, buy, call or send.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Conversation, type Conversation as ConversationSession } from '@elevenlabs/client';
import { useAuthFetch } from '@/lib/authenticatedFetch';
import { composeCanvasScene, dispatchCanvasCommand, leadCanvasScene, onOwnerAction, readCanvasContext } from '@/lib/magicCanvas/canvasBridge';

export const TEST_TIM_ENABLED = process.env.EXPO_PUBLIC_TEST_TIM === 'true';

export type TestTimVoiceState = 'idle' | 'connecting' | 'listening' | 'speaking';

const DATA_TOOLS = [
  'get_operations_snapshot', 'get_project_detail', 'get_demo_research', 'preview_delay',
  'preview_crew_move', 'preview_schedule_change',
] as const;
const TOOL_TIMEOUT_MS = 5_000;

/** Agenda items the owner has already heard (proactive Tim leads with what is new). Per browser, never sent anywhere else. */
const LAST_HEARD_KEY = 'aspire.testTim.lastHeard.v1';
const AGENDA_ID = /^[a-z_]+:[A-Za-z0-9:_|-]{1,80}$/;
const cleanIds = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && AGENDA_ID.test(v)).slice(0, 20) : [];
function readLastHeard(): string[] {
  try { return cleanIds(JSON.parse(window.localStorage.getItem(LAST_HEARD_KEY) ?? '[]')); } catch { return []; }
}
/** Greetings Tim used lately on this browser, so the next one is fresh (spec P1-TIM §3.2). Never sent anywhere else. */
const GREETINGS_KEY = 'aspire.testTim.greetings.v1';
function readRecentGreetings(): string[] {
  try { const v = JSON.parse(window.localStorage.getItem(GREETINGS_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length <= 120).slice(-6) : []; } catch { return []; }
}
function rememberGreeting(g: string): void {
  try { window.localStorage.setItem(GREETINGS_KEY, JSON.stringify([...readRecentGreetings(), g].slice(-6))); } catch { /* storage blocked: greetings may repeat */ }
}
function saveLastHeard(ids: string[]): void {
  try { window.localStorage.setItem(LAST_HEARD_KEY, JSON.stringify(cleanIds(ids))); } catch { /* storage blocked: Tim simply re-reads the full agenda next time */ }
}

/** Same words the server uses when it can't build the agenda — Tim still opens warmly, never with a question. */
const FALLBACK_BRIEFING = {
  greeting: 'Hi! Give me a second.',
  orient_line: 'I’m still pulling up today’s picture.',
  briefing_line: 'Hi! Give me a second — I’m still pulling up today’s picture.',
  agenda: '{"items":[],"onTrack":[],"allGood":false}',
  directory: '{"jobs":[],"crews":[],"records":[]}',
};
type LeadScene = { intent: string; projectId: string };
type SessionResponse = {
  signedUrl?: string; maxSeconds?: number; error?: string;
  dynamicVariables?: { greeting?: unknown; orient_line?: unknown; briefing_line?: unknown; agenda?: unknown; directory?: unknown };
  lead?: { itemId?: string; scene?: LeadScene | null; jobId?: string } | null;
  agendaIds?: unknown;
};

const SESSION_ERRORS: Record<string, string> = {
  TEST_TIM_CREDENTIAL_MISSING: 'Test Tim’s ElevenLabs credential isn’t set up on this PC.',
  TEST_TIM_CREDENTIAL_UNREADABLE: 'Test Tim’s ElevenLabs credential couldn’t be read on this PC.',
  TEST_TIM_NOT_PROVISIONED: 'Test Tim’s agent isn’t provisioned yet.',
  TEST_TIM_LOOPBACK_ONLY: 'Test Tim only runs on this PC’s local server.',
  TEST_TIM_PROVIDER_UNAVAILABLE: 'ElevenLabs didn’t accept the session. Try again shortly.',
  TEST_TIM_PROVIDER_TIMEOUT: 'ElevenLabs took too long to respond. Try again.',
};

export function useTestTimVoice(active: boolean) {
  const { authenticatedFetch } = useAuthFetch();
  const [state, setState] = useState<TestTimVoiceState>('idle');
  const [error, setError] = useState<string | null>(null);
  const session = useRef<ConversationSession | null>(null);
  const pending = useRef<AbortController | null>(null);
  const hardStop = useRef<number | undefined>(undefined);
  const unfollow = useRef<(() => void) | null>(null);

  const stop = useCallback((message: string | null = null) => {
    pending.current?.abort();
    pending.current = null;
    window.clearTimeout(hardStop.current);
    unfollow.current?.();
    unfollow.current = null;
    const current = session.current;
    session.current = null;
    if (current) void current.endSession().catch(() => {});
    setState('idle');
    setError(message);
  }, []);

  const runDataTool = useCallback(async (name: (typeof DATA_TOOLS)[number], params: unknown) => {
    try {
      const response = await authenticatedFetch(`/api/dev/test-tim/tools/${name}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params && typeof params === 'object' ? params : {}),
        signal: AbortSignal.timeout(TOOL_TIMEOUT_MS),
      });
      const result = await response.json();
      // A successful crew-move preview becomes the cross-domain scene on the canvas (same engine numbers Tim speaks).
      if (name === 'preview_crew_move' && result?.status === 'ok' && params && typeof params === 'object') {
        const p = params as Record<string, unknown>;
        void composeCanvasScene({ kind: 'workforce_move', toProjectId: p.to_project_id, fromProjectId: p.from_project_id, workers: Number(p.workers) });
      }
      return JSON.stringify(result);
    } catch {
      return JSON.stringify({ status: 'error', code: 'TOOL_UNAVAILABLE' });
    }
  }, [authenticatedFetch]);

  const start = useCallback(async () => {
    if (!TEST_TIM_ENABLED || session.current || pending.current) return;
    setState('connecting');
    setError(null);
    const controller = new AbortController();
    pending.current = controller;
    try {
      const response = await authenticatedFetch('/api/dev/test-tim/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lastHeard: readLastHeard(), recentGreetings: readRecentGreetings() }),
        signal: controller.signal,
      });
      const data = (await response.json().catch(() => null)) as SessionResponse | null;
      if (controller.signal.aborted) return;
      if (!response.ok || typeof data?.signedUrl !== 'string') {
        stop(response.status === 404 ? 'Test Tim isn’t enabled on the local server.' :
          response.status === 401 ? 'Sign in again to talk with Tim.' :
          SESSION_ERRORS[data?.error ?? ''] ?? 'Test Tim couldn’t connect. Try again.');
        return;
      }

      const clientTools: Record<string, (params: Record<string, unknown>) => Promise<string>> = {
        get_canvas_context: async () => JSON.stringify(await readCanvasContext()),
        canvas_control: async (params) => JSON.stringify(await dispatchCanvasCommand(params ?? {})),
      };
      for (const name of DATA_TOOLS) clientTools[name] = (params) => runDataTool(name, params);

      // Declared before startSession: callbacks can fire before the promise resolves.
      let conversation: ConversationSession | null = null;
      const isCurrent = () => conversation !== null && session.current === conversation;
      const dv = data.dynamicVariables;
      const str = (v: unknown, fallback: string) => (typeof v === 'string' && v ? v : fallback);
      const dynamicVariables = {
        greeting: str(dv?.greeting, FALLBACK_BRIEFING.greeting),
        orient_line: str(dv?.orient_line, FALLBACK_BRIEFING.orient_line),
        briefing_line: str(dv?.briefing_line, FALLBACK_BRIEFING.briefing_line),
        agenda: str(dv?.agenda, FALLBACK_BRIEFING.agenda),
        directory: str(dv?.directory, FALLBACK_BRIEFING.directory),
      };
      rememberGreeting(dynamicVariables.greeting);
      conversation = await Conversation.startSession({
        signedUrl: data.signedUrl,
        connectionType: 'websocket',
        dynamicVariables,
        clientTools,
        onModeChange: ({ mode }) => { if (isCurrent()) setState(mode === 'speaking' ? 'speaking' : 'listening'); },
        onDisconnect: (details) => {
          if (isCurrent()) stop(details.reason === 'error' ? 'Test Tim disconnected unexpectedly.' : null);
        },
        onError: () => {
          if (isCurrent()) stop('Test Tim hit a connection error.');
        },
      });
      if (controller.signal.aborted) {
        void conversation.endSession().catch(() => {});
        return;
      }
      session.current = conversation;
      pending.current = null;
      setState('listening');
      // Proactive Tim: the canvas shows the item he opens with, and he follows the owner's own clicks.
      const lead = data.lead;
      if (lead?.jobId) void leadCanvasScene(lead.scene ?? { intent: 'open', projectId: lead.jobId });
      saveLastHeard(cleanIds(data.agendaIds));
      const live = conversation;
      unfollow.current = onOwnerAction((note) => { if (session.current === live) live.sendContextualUpdate(note); });
      // Mirrors the provider's max session length so a stuck socket can't keep billing.
      hardStop.current = window.setTimeout(() => stop('Test Tim’s session ended after an hour. Start a new one anytime.'),
        ((data.maxSeconds ?? 3_600) + 5) * 1_000);
    } catch (err) {
      if (controller.signal.aborted) return;
      const denied = err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
      stop(denied ? 'Allow microphone access to talk with Tim.' : 'Test Tim couldn’t connect. Try again.');
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }, [authenticatedFetch, runDataTool, stop]);

  const toggle = useCallback(() => {
    if (state === 'idle') void start();
    else stop();
  }, [start, state, stop]);

  // Leaving the surface or hiding the tab always ends the session and releases the microphone.
  useEffect(() => {
    if (!active) { stop(); return; }
    const onHidden = () => { if (document.visibilityState === 'hidden') stop(); };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, [active, stop]);

  useEffect(() => () => stop(), [stop]);

  const getOutputVolume = useCallback(() => session.current?.getOutputVolume() ?? 0, []);

  return { enabled: TEST_TIM_ENABLED, state, error, toggle, stop, getOutputVolume };
}
