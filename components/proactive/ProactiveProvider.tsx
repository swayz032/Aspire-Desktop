import React, {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useSupabase, useTenant } from '@/providers';
import { getIncomingCallOverlayState, subscribeIncomingCallOverlay } from '@/lib/incomingCallOverlayStore';
import { getIncomingVideoCallState, subscribeIncomingVideoCall } from '@/lib/incomingVideoCallStore';
import { analyzeFinnFinancePreview, createFinnFinancePreview, type FinnFinanceFinding, type FinnFinancePreview } from '@/lib/proactive/financeAnalysis';
import { reviewSettings, type ReviewState } from '@/lib/proactive/review';
import { ReviewPresentation } from './ReviewPresentation';
import { reviewTab, useReviewWorkflow } from './useReviewWorkflow';

type FinnVoice = { toggle: (forBriefing: boolean) => void; end: () => void; mute: (muted: boolean) => void; active: boolean; status: string; error: string | null; getMicLevel?: () => number };
type ProactiveContextValue = {
  enabled: boolean;
  showingBriefing?: boolean;
  state: ReviewState | null;
  onFinanceReady?: (preview: FinnFinancePreview) => void;
  openBriefing: () => void;
  testIncomingCall?: () => void;
  acknowledge: () => void;
  registerFinnVoice: (voice: FinnVoice) => () => void;
  setFinanceVideo: (active: boolean) => void;
};

const noop = () => {};
const FinReview = createContext<ProactiveContextValue>({
  enabled: false, state: null, openBriefing: noop, acknowledge: noop, registerFinnVoice: () => noop, setFinanceVideo: noop,
});

export function useProactiveReview() {
  return useContext(FinReview);
}

export function isProactiveLabHost() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const loopback = ['localhost', '127.0.0.1', '[::1]'];
  try {
    const configuredAuth = new URL(process.env.EXPO_PUBLIC_SUPABASE_URL ?? '');
    return loopback.includes(window.location.hostname) && loopback.includes(configuredAuth.hostname);
  } catch {
    return false;
  }
}

const visible = () => typeof document !== 'undefined' &&
  document.visibilityState === 'visible' && document.hasFocus() && navigator.onLine;
const notAvailable = () => false;
const subscribePresence = (update: () => void) => {
  if (typeof window === 'undefined') return noop;
  const events = ['focus', 'blur', 'online', 'offline'];
  events.forEach(event => window.addEventListener(event, update));
  document.addEventListener('visibilitychange', update);
  return () => {
    events.forEach(event => window.removeEventListener(event, update));
    document.removeEventListener('visibilitychange', update);
  };
};

export function ProactiveProvider({ children }: { children: ReactNode }) {
  if (Platform.OS !== 'web') return <>{children}</>;
  return <WebProactiveProvider>{children}</WebProactiveProvider>;
}

function WebProactiveProvider({ children }: { children: ReactNode }) {
  const { session, suiteId } = useSupabase();
  const { tenant, isLoading: tenantLoading } = useTenant();
  const pathname = usePathname();
  const router = useRouter();
  const isFinance = pathname === '/finance-hub' || pathname.startsWith('/finance-hub/');
  const isOwner = tenant?.ownerEmail
    ? tenant.ownerEmail.trim().toLowerCase() === session?.user?.email?.trim().toLowerCase()
    : ['founder', 'owner'].includes(tenant?.role.toLowerCase() ?? '');
  const scope = !tenantLoading && isOwner && suiteId && session?.user.id ?
    `aspire.proactive.finance.v1:${suiteId}:${session.user.id}` : null;
  const localTest = isProactiveLabHost();
  const testScope = localTest && suiteId && session?.user.id ?
    `aspire.proactive.finance-call-test.v1:${suiteId}:${session.user.id}` : null;
  const [testingFor, setTestingFor] = useState<string | null>(null);
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const [finnVoice, setFinnVoice] = useState<FinnVoice | null>(null);
  const voiceActive = finnVoice?.active ?? false;
  const [financeVideo, setFinanceVideo] = useState(false);
  const voice = useRef<FinnVoice | null>(null);
  const available = useSyncExternalStore(subscribePresence, visible, notAvailable);
  const incomingCall = useSyncExternalStore(subscribeIncomingCallOverlay, getIncomingCallOverlayState, getIncomingCallOverlayState);
  const incomingVideo = useSyncExternalStore(subscribeIncomingVideoCall, getIncomingVideoCallState, getIncomingVideoCallState);
  const workspace = isFinance ? 'finance' : pathname === '/' ? 'home' : 'other';
  const busy = voiceActive || financeVideo || incomingCall.visible || incomingVideo.visible || pathname.startsWith('/session');
  const settings = useMemo(() => ({
    ...reviewSettings, timezone: tenant?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    ...(localTest ? { quietStart: 0, quietEnd: 0 } : {}),
  }), [localTest, tenant?.timezone]);
  const testSettings = useMemo(() => ({ ...settings, duration: 0 as const }), [settings]);
  const owner = { workspace, busy, available, tab: reviewTab } as const;
  const test = useReviewWorkflow(testScope, owner, testSettings);
  const ownTestCall = test.state?.call.status === 'ringing' && test.state.call.ownerTab === reviewTab;
  const testing = Boolean(isFinance && testScope && (ownTestCall ||
    (testingFor === testScope && test.state?.call.status === 'awaiting')));
  const { state, start, respond } = useReviewWorkflow(scope, { ...owner, busy: busy || testing }, settings);
  const testIncomingCall = testScope && isFinance && !busy && state?.call.status !== 'ringing' ? () => {
    setTestingFor(testScope);
    setOpenedFor(null);
    void test.start(() => {
      const preview = createFinnFinancePreview();
      return { id: preview.id, agent: 'finn', workspace: 'finance', briefing: analyzeFinnFinancePreview(preview) };
    }, true);
  } : undefined;

  const onFinanceReady = useCallback((preview: FinnFinancePreview) => {
    if (!scope || !isFinance) return;
    void start(() => ({ id: preview.id, agent: 'finn', workspace: 'finance', briefing: analyzeFinnFinancePreview(preview) }));
  }, [scope, isFinance, start]);
  const acknowledge = useCallback(() => { if (state?.notice?.unread) void respond('view'); }, [state?.notice?.unread, respond]);
  const openBriefing = useCallback(() => {
    if (!scope || state?.task.status !== 'ready') return;
    void respond('view');
    setOpenedFor(scope);
  }, [scope, state?.task.status, respond]);
  const onFinding = useCallback((finding: FinnFinanceFinding) => {
    setOpenedFor(null);
    const destination = finding.storyId
      ? `/finance-hub?workspacePreview=1&reviewStory=${encodeURIComponent(finding.storyId)}`
      : finding.route;
    router.push(destination as Href);
  }, [router]);
  const registerFinnVoice = useCallback((next: FinnVoice) => {
    voice.current = next;
    setFinnVoice(next);
    return () => {
      if (voice.current !== next) return;
      voice.current = null;
      setFinnVoice(null);
    };
  }, []);

  const beginVoice = useCallback(() => {
    if (voice.current) voice.current.toggle(true);
    else {
      setOpenedFor(null);
      router.push('/finance-hub' as Href);
    }
  }, [router]);
  const beginTestVoice = useCallback(() => voice.current?.toggle(false), []);
  const endVoice = useCallback(() => voice.current?.end(), []);
  const muteVoice = useCallback((muted: boolean) => voice.current?.mute(muted), []);
  const getMicLevel = useCallback(() => voice.current?.getMicLevel?.() ?? 0, []);

  useEffect(() => {
    if (!scope) setOpenedFor(null);
  }, [scope]);

  return <FinReview.Provider value={{
    enabled: Boolean(scope), state, onFinanceReady: scope ? onFinanceReady : undefined,
    testIncomingCall,
    showingBriefing: Boolean(scope && openedFor === scope),
    openBriefing, acknowledge, registerFinnVoice, setFinanceVideo,
  }}>
    {children}
    <ReviewPresentation state={state} canRing={isFinance && !busy && !testing && available} ringingAudio={settings.ringtone}
      open={Boolean(scope && openedFor === scope)}
      onClose={() => { setOpenedFor(null); void respond('complete'); }}
      onAction={action => void respond(action)} onFinding={onFinding}
      onVoice={isFinance ? beginVoice : undefined} onEndVoice={endVoice} onMute={muteVoice} voiceActive={voiceActive}
      getMicLevel={finnVoice?.getMicLevel ? getMicLevel : undefined}
      acceptVoice={isFinance && Boolean(finnVoice)} voiceStatus={finnVoice?.status} voiceError={finnVoice?.error}/>
    {testScope && (testingFor === testScope || ownTestCall || test.state?.call.status === 'accepted') && isFinance && <ReviewPresentation state={test.state}
      canRing={!busy && available && state?.call.status !== 'ringing'} ringingAudio={testSettings.ringtone}
      open={false} onClose={noop}
      onAction={action => void test.respond(action)} onFinding={onFinding}
      onVoice={beginTestVoice} onEndVoice={endVoice} onMute={muteVoice} acceptVoice voiceActive={voiceActive}
      getMicLevel={finnVoice?.getMicLevel ? getMicLevel : undefined}
      voiceStatus={finnVoice?.status} voiceError={finnVoice?.error}/>}
  </FinReview.Provider>;
}
