import React, { useEffect, useRef, useState } from 'react';
import { useConversationStatus } from '@elevenlabs/react';
import { usePathname, useSegments } from 'expo-router';
import { useVoice } from '@/hooks/useVoice';
import { useAvaDock, useSupabase, useTenant } from '@/providers';
import { VoicePoweredOrb } from './AvaWakeOrb.web';
import { useAvaWakePhrase, type WakeAgent, type WakeMicRelease, type WakeScope } from './useAvaWakePhrase';
import { useLocalWakePhrase } from './useLocalWakePhrase';

const excludedRoutes = new Set([
  '(auth)', '_dev', '+not-found', 'aspire-depth', 'book', 'call-room', 'data-retention', 'demo',
  'index', 'join', 'landing', 'privacy', 'session', 'sign', 'terms', 'voice-test',
]);

const styles = `
.aspire-wake-overlay {
  position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none;
  box-sizing: border-box; margin: 0; padding: 0; border: 0; background: transparent;
}
.aspire-wake-overlay[open] { display: grid; place-items: center; }
.aspire-wake-overlay::backdrop {
  background:
    linear-gradient(140deg, #d4d5d70e, transparent 44%),
    linear-gradient(180deg, #20212470, #191a1d89 65%, #111215a6);
  backdrop-filter: blur(9px) saturate(.72);
  -webkit-backdrop-filter: blur(9px) saturate(.72);
}
.aspire-wake-overlay .depth-ava-wake-orb { position: relative; width: min(540px, 88vw, 72dvh); aspect-ratio: 1; }
.aspire-wake-overlay .depth-ava-wake-orb::before {
  content: ''; position: absolute; inset: 15.5%; border-radius: 50%; border: 3px solid #73c7ff;
  background: #08090b; box-shadow: 0 0 17px #3b82f6, inset 0 0 19px #3b82f6;
}
.aspire-wake-overlay[data-agent="finn"] .depth-ava-wake-orb::before {
  border-color: #f5ad28; box-shadow: 0 0 17px #f5ad28, inset 0 0 19px #21ddb2;
}
.aspire-wake-overlay .depth-ava-wake-orb:has(canvas[data-ready="true"])::before { display: none; }
.aspire-wake-overlay .depth-ava-wake-orb canvas { width: 100%; height: 100%; display: block; }
.aspire-wake-status { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.aspire-wake-notice { position: fixed; z-index: 100; top: 80px; right: 16px; max-width: min(320px, calc(100vw - 32px)); padding: 14px; border: 1px solid #ffffff26; border-radius: 14px; background: #191a1d; color: #f4f4f6; font: 14px/1.4 system-ui, sans-serif; box-shadow: 0 8px 24px #0005; }
.aspire-wake-notice p { margin: 0 0 10px; }
.aspire-wake-notice button { margin-right: 8px; padding: 6px 10px; border-radius: 8px; border: 1px solid #ffffff26; background: #ffffff0d; color: inherit; cursor: pointer; }
.aspire-wake-notice button:last-child { color: #ffce70; }
.aspire-wake-connect-error { position: absolute; bottom: 12%; color: #f4f4f6; font: 15px system-ui, sans-serif; }
`;

const noInputLevel = () => 0;

function WakeSession({ screen, scope, micRelease }: { screen: string; scope: WakeScope; micRelease?: WakeMicRelease }) {
  const { session, suiteId } = useSupabase();
  const { tenant } = useTenant();
  const { dockState } = useAvaDock();
  const conversation = useConversationStatus();
  const [visible, setVisible] = useState(() => typeof document !== 'undefined' && !document.hidden);
  const [agent, setAgent] = useState<WakeAgent | null>(null);
  const lastDetected = useRef<WakeAgent | null>(null);
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);
  const requested = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const standaloneMic = useRef<(() => Promise<boolean>) | null>(null);
  const wakeMic = micRelease ?? standaloneMic;
  const voice = useVoice({
    agent: agent ?? 'ava',
    suiteId: tenant?.suiteId || suiteId || undefined,
    userId: session?.user?.id,
    accessToken: session?.access_token,
    userProfile: tenant ? {
      ownerName: tenant.ownerName,
      businessName: tenant.businessName,
      industry: tenant.industry ?? undefined,
    } : undefined,
    screenContext: `Workspace page: ${screen}`,
  });
  const stop = useRef(voice.endSession);
  stop.current = voice.endSession;
  const start = useRef(voice.startSession);
  start.current = voice.startSession;
  const open = agent !== null;
  const name = agent === 'finn' ? 'Finn' : 'Ava';
  const debug = scope !== 'ava' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('wakeDebug') === '1';
  const [, refreshDebug] = useState(0);
  const [preferBrowser, setPreferBrowser] = useState(false);

  function dismiss() {
    requested.current = false;
    stop.current();
    setAgent(null);
  }

  function beginWake(selectedAgent: WakeAgent) {
    requested.current = true;
    setFailed(false);
    setAgent(selectedAgent);
    setStarting(true);
  }

  const canListen = visible && !open && !starting && dockState === 'closed' &&
    (conversation.status === 'disconnected' || conversation.status === 'error');
  function onPhraseDetected(selectedAgent: WakeAgent) {
    lastDetected.current = selectedAgent;
    beginWake(selectedAgent);
  }

  const localWake = useLocalWakePhrase(canListen && scope !== 'ava' && !preferBrowser, scope, onPhraseDetected, wakeMic, debug);
  const useBrowser = scope === 'ava' || preferBrowser || localWake.state === 'fallback';
  const browserWake = useAvaWakePhrase(canListen && useBrowser, scope, onPhraseDetected, wakeMic);

  async function switchWakeListener() {
    const release = wakeMic.current?.();
    if (release && !await release) return;
    if (useBrowser) localWake.retry();
    setPreferBrowser(!useBrowser);
  }

  const manualAgent = scope === 'ava' ? 'ava' : 'finn';
  const manualName = manualAgent === 'ava' ? 'Ava' : 'Finn';
  async function talkManually() {
    const release = wakeMic.current?.();
    if (!release || await release) beginWake(manualAgent);
  }

  useEffect(() => {
    const handleVisibility = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    if (!debug) return;
    const timer = window.setInterval(() => refreshDebug(value => value + 1), 200);
    return () => window.clearInterval(timer);
  }, [debug]);

  useEffect(() => {
    if (!agent) return;
    const endSession = stop.current;
    void start.current().catch(() => {
      if (requested.current) setFailed(true);
    }).finally(() => {
      if (!requested.current) endSession();
      setStarting(false);
    });
  }, [agent]);

  useEffect(() => () => {
    if (requested.current) {
      requested.current = false;
      stop.current();
    }
  }, []);

  useEffect(() => {
    const modal = dialog.current;
    if (!open || !modal) return;
    modal.showModal();
    return () => { if (modal.open) modal.close(); };
  }, [open]);

  const error = failed || voice.status === 'error';
  useEffect(() => {
    if (!open || starting) return;
    if (error) {
      const timer = window.setTimeout(() => {
        requested.current = false;
        stop.current();
        setAgent(null);
      }, 3500);
      return () => window.clearTimeout(timer);
    }
    if (voice.status === 'idle') {
      requested.current = false;
      setAgent(null);
    }
  }, [open, starting, error, voice.status]);

  const enableRequired = !useBrowser && localWake.state === 'needs-gesture';
  const wakeError = !useBrowser && localWake.state === 'blocked' ? 'Allow microphone access in your browser to use Hey Finn.' : browserWake.error;
  const { modelReady, level } = localWake.diagnostics.current;
  const debugPanel = debug && (
    <aside className="aspire-wake-notice" aria-label="Finn wake diagnostics">
      <style>{styles}</style>
      <p>Listener {canListen ? useBrowser ? 'Chrome recognition' : localWake.state : 'paused'}</p>
      {!useBrowser && <>
        <p>Model {modelReady ? 'ready' : 'loading'}</p>
        <p>Microphone {level ? Math.round(20 * Math.log10(level)) + ' dBFS' : 'no signal'}</p>
      </>}
      <p>Detected {lastDetected.current || 'no wake phrase'}</p>
      <p>Voice {starting ? 'connecting' : voice.status}</p>
      {wakeError && <p role="status">{wakeError}</p>}
      {canListen && <>
        {enableRequired && <button type="button" onClick={localWake.enable}>Enable Hey Finn</button>}
        <button type="button" onClick={() => void switchWakeListener()}>
          {useBrowser ? 'Use device recognition' : 'Use Chrome recognition'}
        </button>
        <button type="button" onClick={() => void talkManually()}>Talk to Finn</button>
      </>}
    </aside>
  );
  if (!open) return debug ? debugPanel : canListen && (wakeError || enableRequired) ? (
    <aside className="aspire-wake-notice" aria-label={`Hey ${manualName}`}>
      <style>{styles}</style>
      <p role="status">{wakeError || 'Enable wake listening for this tab.'}</p>
      {enableRequired ? <button type="button" onClick={localWake.enable}>Enable Hey Finn</button>
        : <button type="button" onClick={useBrowser && (scope === 'ava' || preferBrowser) ? browserWake.retry : localWake.retry}>Retry listening</button>}
      <button type="button" onClick={() => void talkManually()}>Talk to {manualName}</button>
    </aside>
  ) : null;
  return (
    <dialog ref={dialog} className="aspire-wake-overlay" aria-label={`Hey ${name}`} data-agent={agent}
      aria-description="Press Escape or click the background to close."
      data-testid={`${agent}-wake-overlay`}
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}>
      <style>{styles}</style>
      {debugPanel}
      <VoicePoweredOrb palette={agent === 'finn' ? 'finn' : 'ava'} getLevel={voice.getInputVolume ?? noInputLevel} speaking={voice.status === 'speaking'} />
      <span className={error ? 'aspire-wake-connect-error' : 'aspire-wake-status'} role="status">
        {error ? `${name} could not connect.` : starting ? `Connecting to ${name}` : `${name} voice session active`}
      </span>
    </dialog>
  );
}

export function FinnWakeOverlay({ micRelease }: { micRelease: WakeMicRelease }) {
  return <WakeSession screen="/aspire-depth · Finance Hub" scope="finn" micRelease={micRelease} />;
}

export default function AvaWakeOverlay() {
  const pathname = usePathname();
  const segments = useSegments();
  const { session, suiteId, isLoading } = useSupabase();
  const { tenant } = useTenant();
  const route = segments.filter(segment => !segment.startsWith('(')).join('/');
  if (isLoading || !session || !route || pathname === '/' || excludedRoutes.has(segments[0] ?? '') || route === 'mic') return null;

  const inFinanceHub = route === 'finance-hub' || route.startsWith('finance-hub/');
  return <WakeSession key={`${session.user.id}:${tenant?.suiteId || suiteId}:${inFinanceHub ? 'finance-hub' : pathname}`}
    screen={pathname} scope={inFinanceHub ? 'both' : 'ava'} />;
}
