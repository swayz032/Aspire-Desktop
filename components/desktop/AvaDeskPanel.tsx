import React, { useMemo, useState, useEffect, useRef, useCallback } from 'react';
import { trackInteraction } from '@/lib/interactionTelemetry';
import { buildAvaVideoFrameDoc } from '@/lib/anam-iframe';
import { View, Text, StyleSheet, Pressable, TextInput, ScrollView, Platform, Animated, Linking, Alert, Image, ImageBackground } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '@/constants/tokens';
import { segmentedToggleStyles } from '@/components/ui/segmentedToggleStyles';
import { ShimmeringText } from '@/components/ui/ShimmeringText';
import { useVoice, type VoiceDiagnosticEvent } from '@/hooks/useVoice';
import { useSupabase, useTenant } from '@/providers';
import {
  type FileAttachment,
  ThinkingIndicator,
  MessagePartRenderer,
} from '@/components/chat';
import { resolvePublicAssetUrl } from '@/lib/publicAssetUrl';
import { playConnectionSound, playSuccessSound } from '@/lib/soundEffects';
import { PageErrorBoundary } from '@/components/PageErrorBoundary';
import { isLocalSyntheticAuthBypass } from '@/lib/supabaseRuntime';
import { useAvaChat } from '@/hooks/useAvaChat';
import { useAvaPresentsContext } from '@/contexts/AvaPresentsContext';
import { stripLegalSuffixes } from '@/lib/businessName';
import type { UIMessage } from 'ai';

type AvaMode = 'voice' | 'video';
type VideoConnectionState = 'idle' | 'connecting' | 'connected';

export type AvaDepthSession = {
  voiceActive: boolean;
  voiceStarting: boolean;
  voiceSpeaking: boolean;
  getVoiceLevel: () => number;
  videoState: VideoConnectionState;
  videoFrame: React.ReactNode;
  videoCutout: boolean;
  feedback: string;
  onTalk: () => void;
  onVideo: () => void;
};

type AvaDeskPanelProps = { renderDepth?: (session: AvaDepthSession) => React.ReactNode };

const PROPERTY_ARTIFACT_TYPES = new Set([
  'LandlordPropertyPack',
  'PropertyFactPack',
  'RentCompPack',
  'PermitContextPack',
  'NeighborhoodDemandBrief',
  'ScreeningComplianceBrief',
  'InvestmentOpportunityPack',
]);

function hasStrongPropertySignals(record: any): boolean {
  if (!record || typeof record !== 'object') return false;
  const address = record.normalized_address || record.address;
  const addressOk = typeof address === 'string' && address.trim() !== '' && address.toLowerCase() !== 'unknown address';
  const hasCoreNumeric =
    typeof record.beds === 'number' ||
    typeof record.baths === 'number' ||
    typeof record.living_sqft === 'number' ||
    typeof record.year_built === 'number' ||
    typeof record.tax_market_value === 'number' ||
    typeof record.property_value === 'number';
  return addressOk && hasCoreNumeric;
}

/**
 * Local Camera Preview Component (FaceTime style)
 * Requests camera permission and renders a small local video stream.
 */
function LocalCameraPreview() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;

    let stream: MediaStream | null = null;

    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ 
          video: { width: 320, height: 240, facingMode: 'user' },
          audio: false 
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setHasPermission(true);
      } catch (err) {
        console.warn('Camera preview permission denied or unavailable', err);
        setHasPermission(false);
      }
    }

    startCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  if (Platform.OS !== 'web') return null;

  return (
    <View style={styles.localPreviewContainer}>
      {hasPermission === false ? (
        <View style={styles.localPreviewPlaceholder}>
          <Ionicons name="videocam-off" size={16} color={Colors.text.tertiary} />
        </View>
      ) : (
        <video
          ref={videoRef as any}
          className="aspire-live-video"
          autoPlay
          playsInline
          muted
          controls={false}
          disablePictureInPicture
          disableRemotePlayback
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            borderRadius: 8,
            backgroundColor: '#000',
            transform: [{ scaleX: -1 }] as any, // Mirror effect
          }}
        />
      )}
      <View style={styles.localPreviewOverlay} />
    </View>
  );
}



function AvaOrbVideoInline({ size = 320 }: { size?: number }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const orbSrc = resolvePublicAssetUrl('ava-orb.mp4');

  useEffect(() => {
    if (Platform.OS === 'web') {
      const style = document.createElement('style');
      style.textContent = `
        video.ava-orb-video::-webkit-media-controls,
        video.ava-orb-video::-webkit-media-controls-enclosure,
        video.ava-orb-video::-webkit-media-controls-panel,
        video.ava-orb-video::-webkit-media-controls-start-playback-button,
        video.ava-orb-video::-webkit-media-controls-overlay-play-button {
          display: none !important;
          -webkit-appearance: none !important;
          opacity: 0 !important;
          pointer-events: none !important;
        }
        video.ava-orb-video::-moz-media-controls { display: none !important; }
        video.ava-orb-video { object-fit: contain; }
      `;
      document.head.appendChild(style);

      const vid = videoRef.current;
      if (vid) {
        vid.muted = true;
        vid.loop = true;
        vid.playsInline = true;
        vid.play().catch(() => {});
      }

      return () => { document.head.removeChild(style); };
    }
  }, []);

  if (Platform.OS !== 'web') return null;

  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <video
        ref={videoRef as any}
        className="ava-orb-video aspire-live-video"
        src={orbSrc}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        controls={false}
        disablePictureInPicture
        disableRemotePlayback
        style={{
          width: size,
          height: size,
          objectFit: 'contain',
          background: 'transparent',
        }}
      />
      <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 10, background: 'transparent' }} />
    </div>
  );
}



function AvaDeskPanelInner({ renderDepth }: AvaDeskPanelProps) {
  const [mode, setMode] = useState<AvaMode>('voice');
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [isConversing, setIsConversing] = useState(false);
  const [videoState, setVideoState] = useState<VideoConnectionState>('idle');
  const [connectionStatus, setConnectionStatus] = useState('');
  const [anamSessionToken, setAnamSessionToken] = useState<string | null>(null);
  const [videoCutout, setVideoCutout] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceStarting, setVoiceStarting] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [latestVoiceDiagnostic, setLatestVoiceDiagnostic] = useState<VoiceDiagnosticEvent | null>(null);
  const avaPresents = useAvaPresentsContext();
  const runTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const connectingAnim = useRef(new Animated.Value(0)).current;
  const voiceLineAnim = useRef(new Animated.Value(1)).current;
  const scrollRef = useRef<ScrollView>(null);
  const connectionTimeouts = useRef<ReturnType<typeof setTimeout>[]>([]);
  const dotPulseAnim = useRef(new Animated.Value(1)).current;

  /** Show a voice/video error banner that auto-clears after 5s */
  const showVoiceError = useCallback((msg: string) => {
    setVoiceError(msg);
    setTimeout(() => setVoiceError(null), 5000);
  }, []);

  // Tenant context for voice requests (Law #6: Tenant Isolation)
  const { suiteId, session } = useSupabase();
  const { tenant } = useTenant();
  const [bootstrapIdentity, setBootstrapIdentity] = useState<{
    businessName?: string;
    ownerName?: string;
    suiteDisplayId?: string;
    officeDisplayId?: string;
  } | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem('aspire.bootstrap.identity');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      setBootstrapIdentity({
        businessName: parsed.businessName || undefined,
        ownerName: parsed.ownerName || undefined,
        suiteDisplayId: parsed.suiteDisplayId || undefined,
        officeDisplayId: parsed.officeDisplayId || undefined,
      });
    } catch {
      // Ignore malformed cache.
    }
  }, []);
  const suiteDisplayId = tenant?.displayId || bootstrapIdentity?.suiteDisplayId || '';
  const officeDisplayId = tenant?.officeDisplayId || bootstrapIdentity?.officeDisplayId || '';
  const resolvedBusinessNameRaw = tenant?.businessName || bootstrapIdentity?.businessName || 'Your Company';
  const resolvedBusinessName = stripLegalSuffixes(resolvedBusinessNameRaw) || resolvedBusinessNameRaw;
  const companyPillLabel = resolvedBusinessName;
  const resolvedOwnerName = tenant?.ownerName || bootstrapIdentity?.ownerName || '';
  
  const avaProfileFallback = useMemo(() => {
    const ownerName = resolvedOwnerName.trim();
    const nameParts = ownerName ? ownerName.split(/\s+/) : [];
    const firstName = nameParts[0] || '';
    const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';
    
    // Determine salutation based on gender if available
    let salutation = 'Mr.';
    if (tenant?.gender?.toLowerCase() === 'female') salutation = 'Ms.';
    
    return {
      ownerName: ownerName || undefined,
      firstName: firstName || undefined,
      lastName: lastName || undefined,
      salutation: salutation,
      businessName: resolvedBusinessName || undefined,
      industry: tenant?.industry || undefined,
      gender: tenant?.gender || undefined,
      hasCamera: true,
    };
  }, [resolvedBusinessName, resolvedOwnerName, tenant?.industry, tenant?.gender]);

  // Server-served iframe URL. Replaces the prior srcDoc approach which
  // failed to execute scripts in production browsers (likely COEP
  // credentialless + dynamic import() restrictions on srcDoc contexts).
  // The server route /api/anam/iframe-page returns the same HTML
  // (buildAvaVideoFrameDoc) but as a normal same-origin document, which
  // sidesteps every srcDoc-specific browser quirk. The token is
  // internal-only and short-lived (1hr); profile is a small JSON of
  // greeting context (no secrets).
  const avaVideoFrameSrc = useMemo(() => {
    if (!anamSessionToken) return null;
    if (videoCutout) return '/ava-depth-test.html';
    const tokenParam = encodeURIComponent(anamSessionToken);
    const profileParam = encodeURIComponent(JSON.stringify(avaProfileFallback || {}));
    // Wave 3: pass suite_id so the server can embed it in the iframe HTML for
    // the pending-cards poll (server-side show_cards backstop). suite_id is a
    // non-secret UUID — safe to include in the URL query string.
    const suiteParam = suiteId ? `&suite_id=${encodeURIComponent(suiteId)}` : '';
    return `/api/anam/iframe-page?token=${tokenParam}&profile=${profileParam}${suiteParam}`;
  }, [anamSessionToken, avaProfileFallback, suiteId, videoCutout]);

  // Kept temporarily for any legacy references; new path uses src= above.
  const avaVideoFrameDoc = useMemo(
    () => (anamSessionToken ? buildAvaVideoFrameDoc(anamSessionToken, avaProfileFallback) : null),
    [anamSessionToken, avaProfileFallback],
  );
  void avaVideoFrameDoc; // mark intentionally unused — kept only to avoid ripple imports

  const [authorityQueue, setAuthorityQueue] = useState<any[]>([]);

  const handleStructuredCards = useCallback((data: { artifact_type: string; records: any[]; summary: string; confidence?: any; card_cache_id?: string; total_count?: number; _records_cached?: boolean; _card_cache_id?: string }) => {
    if (avaPresents.visible) return;
    const artifactType = data.artifact_type;
    const incomingRecords = Array.isArray(data.records) ? data.records : [];
    const likelyProperty = PROPERTY_ARTIFACT_TYPES.has(artifactType);
    const sparseProperty = likelyProperty && !hasStrongPropertySignals(incomingRecords[0]);

    // Server slims invoke_adam responses to display-essential fields and caps
    // at 25 records (see agentToolRoutes.ts records-slim logic). Each slim
    // record has enough fields to render directly. Hydration is only needed
    // if total_count > what we received (i.e., the 25-record cap was hit) AND
    // a suite session is available to authenticate the cache fetch.
    const hasMoreInCache = (
      typeof data.total_count === 'number' && data.total_count > incomingRecords.length
    );

    // MVEO Layer 1 — fire tool-chain integrity beacon. Server cron looks for
    // invoke_adam receipts that returned records with NO matching beacon
    // within 10s, surfaces those as 'show_cards skipped' incidents.
    // Best-effort: failure to beacon must not block card render.
    const fireBeacon = async () => {
      try {
        const beaconCorrelationId = data._card_cache_id || data.card_cache_id || '';
        if (!session?.access_token) return;
        await fetch('/api/telemetry/show-cards-fired', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            invoke_correlation_id: beaconCorrelationId,
            artifact_type: artifactType,
            record_count: typeof data.total_count === 'number' ? data.total_count : incomingRecords.length,
          }),
        });
      } catch {
        // best-effort telemetry, do not surface
      }
    };

    const show = (records: Record<string, unknown>[]) => {
      avaPresents.showCards({
        artifactType,
        records,
        summary: data.summary ?? '',
        confidence: data.confidence as { status: 'verified' | 'partial' | 'unverified'; score: number } | null | undefined,
      });
      void fireBeacon();
    };

    const needsHydration = sparseProperty || hasMoreInCache;

    if (!needsHydration || !suiteId) {
      show(incomingRecords);
      return;
    }

    (async () => {
      try {
        const resp = await fetch(`/api/card-data/latest?suite_id=${encodeURIComponent(suiteId)}`);
        if (resp.ok) {
          const cached = await resp.json();
          if (Array.isArray(cached?.records) && cached.records.length > 0) {
            show(cached.records);
            return;
          }
        }
      } catch {
        // fall through to raw records
      }
      show(incomingRecords);
    })();
  }, [avaPresents, suiteId, session?.access_token]);

  // Ref to break circular dependency: useVoice needs appendLocalMessage, 
  // but appendLocalMessage needs setMessages from useAvaChat, 
  // and useAvaChat usually needs avaVoice from useVoice.
  const appendLocalMessageRef = useRef<(role: 'user' | 'assistant', content: string) => void>(() => {});

  // Orchestrator-routed voice: STT → Orchestrator → TTS (Law #1: Single Brain)
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const videoStateRef = useRef(videoState);
  videoStateRef.current = videoState;

  const avaVoice = useVoice({
    agent: 'ava',
    suiteId: suiteId ?? undefined,
    userId: session?.user?.id,
    accessToken: session?.access_token,
    userProfile: tenant ? {
      ownerName: tenant.ownerName,
      businessName: tenant.businessName,
      industry: tenant.industry ?? undefined,
      teamSize: tenant.teamSize ?? undefined,
      industrySpecialty: tenant.industrySpecialty ?? undefined,
      businessGoals: tenant.businessGoals ?? undefined,
      painPoint: tenant.painPoint ?? undefined,
      preferredChannel: tenant.preferredChannel ?? undefined,
    } : undefined,
    onStatusChange: (voiceStatus) => {
      setIsSessionActive(voiceStatus !== 'idle' && voiceStatus !== 'error');
    },
    onTranscript: (text: string) => {
      // Show user speech in chat panel for visibility
      if (text.trim()) appendLocalMessageRef.current('user', text);
    },
    onResponse: (text: string) => {
      // Show agent response in chat panel
      if (text.trim()) {
        appendLocalMessageRef.current('assistant', text);
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
      }
    },
    onError: (error) => {
      console.error('Ava voice error:', error);
      setIsSessionActive(false);
      // Classify and surface the error to the user
      const msg = error.message || String(error);
      if (/auth_required/i.test(msg)) {
        showVoiceError('Session expired. Please sign in again.');
      } else if (/circuit_open/i.test(msg)) {
        showVoiceError('Ava Brain is warming back up. Try again in a few seconds.');
      } else if (/orchestrator_timeout|timeout/i.test(msg)) {
        showVoiceError('Ava took too long to respond. Please try again.');
      } else if (/autoplay|not allowed|play\(\)/i.test(msg)) {
        showVoiceError('Tap anywhere on the page, then try again.');
      } else if (/permission|denied|not found.*microphone|getUserMedia/i.test(msg)) {
        showVoiceError('Microphone access denied. Check browser permissions.');
      } else if (/tts|voice.*unavailable|synthesis|elevenlabs/i.test(msg)) {
        showVoiceError('Voice unavailable — responses shown in chat.');
      } else {
        showVoiceError(msg.length > 80 ? msg.slice(0, 80) + '...' : msg);
      }
    },
    onShowCards: handleStructuredCards,
    onDiagnostic: (diag) => {
      setLatestVoiceDiagnostic(diag);
      if (diag.stage === 'autoplay') {
        showVoiceError(`Audio blocked by browser. Tap voice again to retry. Trace: ${diag.traceId}`);
      }
    },
  });

  const avaChatResult = useAvaChat({
    avaVoice, 
    onResponseText: (_text) => {
      // Anam hosted embed handles TTS internally — no SDK talk() needed
    },
    onStructuredResults: handleStructuredCards,
    extraBody: {
      pendingApprovals: authorityQueue.length,
      approvalSummary: authorityQueue.slice(0, 3).map((p: unknown) => (p as Record<string, string>).title || (p as Record<string, string>).type || 'Approval'),
    },
  });

  const { messages, setMessages, sendMessage } = avaChatResult;

  // Append a local message to the chat display (voice transcripts, file uploads, approvals)
  const appendLocalMessage = useCallback((role: 'user' | 'assistant', content: string) => {
    setMessages((prev: any[]) => [
      ...prev,
      {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role,
        content,
        parts: [{ type: 'text' as const, text: content }],
        createdAt: new Date(),
      },
    ]);
  }, [setMessages]);

  // Sync the ref
  appendLocalMessageRef.current = appendLocalMessage;

  const handleCompanyPillPress = useCallback(async () => {
    if (latestVoiceDiagnostic?.stage === 'autoplay') {
      const replayed = await avaVoice.replayLastAudio();
      if (replayed) return;
    }
    if (avaVoice.isActive) {
      avaVoice.endSession();
    } else {
      try {
        await avaVoice.startSession();
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        console.error('Failed to start Ava voice session:', msg);
        if (/auth_required/i.test(msg)) {
          showVoiceError('Session expired. Please sign in again.');
        } else if (/circuit_open/i.test(msg)) {
          showVoiceError('Ava Brain is warming back up. Try again in a few seconds.');
        } else if (/permission|denied|getUserMedia/i.test(msg)) {
          showVoiceError('Microphone access denied. Check browser permissions.');
        } else {
          showVoiceError(`Voice session failed: ${msg.length > 60 ? msg.slice(0, 60) + '...' : msg}`);
        }
      }
    }
  }, [avaVoice, showVoiceError, latestVoiceDiagnostic]);

  useEffect(() => {
    if (isSessionActive) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.08, duration: 1200, useNativeDriver: false }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: false }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isSessionActive]);

  useEffect(() => {
    if (videoState === 'connecting') {
      Animated.loop(
        Animated.timing(connectingAnim, { toValue: 1, duration: 1500, useNativeDriver: false })
      ).start();
    } else {
      connectingAnim.setValue(0);
    }
  }, [videoState]);

  // Use refs to avoid stale closures in animation loop callbacks
  const isConversingRef = useRef(isConversing);
  isConversingRef.current = isConversing;

  useEffect(() => {
    if (isConversing) {
      const randomPulse = () => {
        const duration = 150 + Math.random() * 300;
        const toValue = 0.4 + Math.random() * 0.6;
        Animated.sequence([
          Animated.timing(voiceLineAnim, { toValue, duration, useNativeDriver: false }),
          Animated.timing(voiceLineAnim, { toValue: 1, duration: duration * 0.8, useNativeDriver: false }),
        ]).start(() => {
          if (isConversingRef.current) randomPulse();
        });
      };
      randomPulse();
    } else {
      voiceLineAnim.setValue(1);
    }
  }, [isConversing]);

  useEffect(() => {
    return () => {
      connectionTimeouts.current.forEach(clearTimeout);
      connectionTimeouts.current = [];
    };
  }, []);

  const isAvaSpeaking = avaVoice.status === 'speaking';
  const isAvaSpeakingRef = useRef(isAvaSpeaking);
  isAvaSpeakingRef.current = isAvaSpeaking;

  useEffect(() => {
    if (isAvaSpeaking) {
      setIsConversing(true);
      const pulseAnimation = () => {
        Animated.sequence([
          Animated.timing(dotPulseAnim, { toValue: 1.8, duration: 200, useNativeDriver: false }),
          Animated.timing(dotPulseAnim, { toValue: 1, duration: 200, useNativeDriver: false }),
        ]).start(() => {
          if (isAvaSpeakingRef.current) pulseAnimation();
        });
      };
      pulseAnimation();
    } else {
      setIsConversing(false);
      dotPulseAnim.setValue(1);
    }
  }, [isAvaSpeaking]);

  const clearConnectionTimeouts = useCallback(() => {
    connectionTimeouts.current.forEach(clearTimeout);
    connectionTimeouts.current = [];
  }, []);

  // Stable key for the Anam iframe — generated once per connect attempt and reset on
  // disconnect. Prevents the iframe from remounting when anamSessionToken is re-minted
  // mid-session (e.g. after a profile change or token refresh) — Bug 1 fix.
  const anamConnectionIdRef = useRef<string | null>(null);
  const avaVideoFrameRef = useRef<HTMLIFrameElement>(null);
  useEffect(() => () => { anamConnectionIdRef.current = null; }, []);

  // Centralised Ava disconnect — resets connectionId so the next connect
  // mints a fresh iframe key, while the current session's mid-session token
  // re-mints never caused a remount (connectionId was stable).
  const disconnectAva = useCallback((status?: string) => {
    clearConnectionTimeouts();
    anamConnectionIdRef.current = null;
    setAnamSessionToken(null);
    setVideoCutout(false);
    setVideoState('idle');
    if (status !== undefined) setConnectionStatus(status);
  }, [clearConnectionTimeouts]);

  const handleConnectToAva = useCallback(async () => {
    if (videoState !== 'idle') return;
    // Mint a stable connection ID for this session lifecycle.
    // Remains constant even if anamSessionToken is refreshed internally.
    const connectionId = typeof crypto !== 'undefined'
      ? crypto.randomUUID()
      : `conn-${Date.now()}`;
    anamConnectionIdRef.current = connectionId;
    trackInteraction('agent_connect', 'ava-desk-panel', { mode: 'video', agent: 'ava' });
    clearConnectionTimeouts();
    setVideoState('connecting');
    setConnectionStatus('Connecting to Ava...');
    playConnectionSound();
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`;
      // 15s budget for the session-mint fetch. Without this, a stalled
      // Supabase pooler or Anam token mint masquerades as "stuck connecting".
      const fetchAbort = (typeof AbortSignal !== 'undefined' && (AbortSignal as any).timeout)
        ? (AbortSignal as any).timeout(15000)
        : undefined;
      const resp = await fetch('/api/anam/session', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          persona: 'ava',
          ...(renderDepth ? { surface: 'depth' } : {}),
          profile: avaProfileFallback,
        }),
        signal: fetchAbort,
      });
      if (!resp.ok) {
        let detail = '';
        try {
          const j = await resp.json();
          detail = j?.error || j?.message || '';
        } catch { /* non-JSON body */ }
        throw new Error(`Session ${resp.status}${detail ? ': ' + detail : ''}`);
      }
      const data = await resp.json();
      if (anamConnectionIdRef.current !== connectionId) return;
      if (!data.sessionToken) throw new Error('No session token returned');
      setVideoCutout(data.presentation === 'depth-test-cutout');
      setAnamSessionToken(data.sessionToken);
      setConnectionStatus('Starting Ava video...');
      const ironTokenTs = Date.now();
      connectionTimeouts.current.push(setTimeout(() => {
        // 40s outer timeout. By now we should have heard:
        //   1. 'iframe_alive' (script started)  → confirms iframe runs JS
        //   2. 'connected' OR 'error'           → confirms SDK reached terminal state
        // If neither, something deeper is wrong (CSP/COEP/sandbox, dynamic
        // import blocked, postMessage isolation, etc.). Log for diagnosis.
        // eslint-disable-next-line no-console
        console.error('[AvaDeskPanel] 40s connect timeout — iframe never reached connected/error state. Check console for [AvaIframe] logs and iframe_alive beacon.', { tokenAgeMs: Date.now() - ironTokenTs });
        disconnectAva('Connect failed: video did not start within 40s');
      }, 40000));
    } catch (err) {
      if (anamConnectionIdRef.current !== connectionId) return;
      const reason = err instanceof Error
        ? (err.name === 'TimeoutError' ? 'session mint timed out (15s)' : err.message)
        : 'unknown error';
      disconnectAva(`Connect failed: ${reason}`);
    }
  }, [avaProfileFallback, clearConnectionTimeouts, disconnectAva, renderDepth, videoState, session?.access_token]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const handleMessage = (event: MessageEvent) => {
      if (!avaVideoFrameRef.current || event.source !== avaVideoFrameRef.current.contentWindow || event.data?.source !== 'ava-anam-frame') return;
      if (event.data.type === 'iframe_alive') {
        // Diagnostic only — confirms iframe script started executing.
        // Logged so we can prove the script ran if a hang occurs after.
        // eslint-disable-next-line no-console
        console.log('[AvaDeskPanel] iframe_alive received', event.data.ts);
        return;
      }
      if (event.data.type === 'connected') {
        clearConnectionTimeouts();
        setVideoState('connected');
        setConnectionStatus('');
        playSuccessSound();
        return;
      }
      if (event.data.type === 'error') {
        const stage = event.data.stage ? ` [${event.data.stage}]` : '';
        const msg = event.data.message ? `: ${event.data.message}` : '';
        disconnectAva(`Connect failed${stage}${msg}`.slice(0, 240));
        return;
      }
      if (event.data.type === 'closed') {
        const label = event.data.codeLabel || event.data.code;
        disconnectAva(label ? `Session ended (${label})` : 'Session ended');
        return;
      }
      // Voice-driven end_session: Ava called the client tool because the
      // user signaled goodbye. The iframe has already scheduled its own
      // stopStreaming() at +1.8s; we just flip UI state immediately so
      // the user sees confirmation. handleEndSession is idempotent —
      // the subsequent CONNECTION_CLOSED postMessage will be a no-op.
      if (event.data.type === 'end_session_requested') {
        trackInteraction('agent_disconnect', 'ava-desk-panel', { agent: 'ava', reason: event.data.payload?.reason || 'user_voice' });
        disconnectAva('');
        return;
      }
      if (event.data.type === 'show_cards') {
        const payload = event.data.payload || {};
        if (payload && typeof payload === 'object') {
          // Wave 3: source field distinguishes server-auto-emit from brain-emitted.
          // Both paths route through handleStructuredCards identically — the source
          // is logged for telemetry only (Law #1: no decision logic here).
          const renderSource: string = typeof payload.source === 'string' ? payload.source : 'brain';
          console.info('[AvaDeskPanel] show_cards received', {
            source: renderSource,
            artifact_type: String(payload.artifact_type || ''),
            record_count: Array.isArray(payload.records) ? payload.records.length : 0,
            cache_id: payload._card_cache_id || payload.card_cache_id || '',
          });
          handleStructuredCards({
            artifact_type: String(payload.artifact_type || ''),
            records: Array.isArray(payload.records) ? payload.records : [],
            summary: String(payload.summary || ''),
            confidence: payload.confidence,
            card_cache_id: payload.card_cache_id || payload._card_cache_id,
          });
        }
        return;
      }
      if (event.data.type === 'tool_call_failed') {
        const msg = String(event.data?.payload?.errorMessage || '').trim();
        if (msg) {
          showVoiceError(msg.length > 120 ? `${msg.slice(0, 120)}...` : msg);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [clearConnectionTimeouts, disconnectAva, handleStructuredCards, showVoiceError]);

  const handleEndSession = useCallback(() => {
    trackInteraction('agent_disconnect', 'ava-desk-panel', { agent: 'ava' });
    disconnectAva('');
  }, [disconnectAva]);

  const voiceStatusLabel = useMemo(() => {
    if (!isSessionActive) return companyPillLabel || 'Tap to start';
    if (avaVoice.status === 'speaking') return 'Ava is speaking...';
    if (avaVoice.status === 'thinking') return 'Thinking...';
    return 'Listening...';
  }, [isSessionActive, avaVoice.status, companyPillLabel]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (messages.length > 0) {
      requestAnimationFrame(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      });
    }
  }, [messages.length]);

  // Show thinking indicator when submitted but no reasoning/text chunks yet
  const hasPendingChat = avaChatResult.status === 'submitted';

  useEffect(() => {
    return () => {
      runTimers.current.forEach(clearTimeout);
    };
  }, []);

  // W6: Approve-then-execute — chains approval into orchestrator resume, surfaces narration in chat
  const approveAndExecute = useCallback(async (approvalId: string) => {
    setIsConversing(true);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`;

      const res = await fetch(`/api/authority-queue/${approvalId}/approve`, {
        method: 'POST',
        headers,
      });

      if (!res.ok) throw new Error(`Approve returned ${res.status}`);
      const data = await res.json();
      const narrationText = data.narration || data.user_message || (data.executed ? 'Approved and executed successfully.' : 'Approved. Execution will follow.');
      appendLocalMessage('assistant', narrationText);
    } catch {
      appendLocalMessage('assistant', 'Approval failed. Please try again from the Authority Queue.');
    } finally {
      setIsConversing(false);
    }
  }, [session?.access_token, appendLocalMessage]);

  // Text chat send — routes through ElevenLabs agent (same as voice, unified pipeline)
  const onSend = useCallback(() => {
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setChatInput('');

    // Add user message to chat UI immediately
    appendLocalMessage('user', trimmed);

    // Send through ElevenLabs agent if session is active, otherwise fall back to LangGraph
    if (avaVoice.isActive) {
      avaVoice.sendText(trimmed);
    } else {
      // Fallback: send through LangGraph if no ElevenLabs session
      sendMessage({ text: trimmed });
    }
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  }, [chatInput, sendMessage, avaVoice, appendLocalMessage]);

  const videoFrame = Platform.OS === 'web' && avaVideoFrameSrc ? (
    <div style={{
      position: 'absolute', inset: 0, zIndex: videoState === 'connected' ? 2 : 0,
      overflow: 'hidden', borderRadius: videoCutout ? 0 : 12,
    }}>
      <iframe
        ref={avaVideoFrameRef}
        key={anamConnectionIdRef.current ?? anamSessionToken}
        title="Ava video"
        src={avaVideoFrameSrc}
        onLoad={videoCutout ? () => {
          avaVideoFrameRef.current?.contentWindow?.postMessage(
            { source: 'aspire-depth', type: 'start', sessionToken: anamSessionToken },
            window.location.origin,
          );
        } : undefined}
        allow="microphone; camera; autoplay; display-capture; encrypted-media"
        style={{
          width: '100%', height: '100%', border: '0', display: 'block', backgroundColor: videoCutout ? 'transparent' : '#000',
          opacity: videoState === 'connected' ? 1 : 0,
          transition: 'opacity 0.5s ease-in',
        }}
      />
    </div>
  ) : null;

  if (renderDepth) return <>{renderDepth({
    voiceActive: avaVoice.isActive,
    voiceStarting,
    voiceSpeaking: avaVoice.status === 'speaking',
    getVoiceLevel: avaVoice.getInputVolume ?? (() => 0),
    videoState,
    videoFrame,
    videoCutout,
    feedback: voiceError || connectionStatus || (voiceStarting ? 'Connecting to Ava…' : avaVoice.isActive ? voiceStatusLabel : ''),
    onTalk: async () => {
      if (voiceStarting || videoState !== 'idle') return;
      if (avaVoice.isActive) {
        avaVoice.endSession();
        return;
      }
      setConnectionStatus('');
      setVoiceStarting(true);
      try {
        await handleCompanyPillPress();
      } finally {
        setVoiceStarting(false);
      }
    },
    onVideo: () => {
      if (voiceStarting || avaVoice.isActive) return;
      if (videoState !== 'idle') {
        handleEndSession();
        return;
      }
      setVoiceError(null);
      void handleConnectToAva();
    },
  })}</>;

  return (
    <View style={styles.card} testID="ava-desk-panel">
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.title} testID="ava-desk-title">Ava Desk</Text>
        </View>
        <View style={segmentedToggleStyles.track}>
          <TabButton label="Voice with Ava" icon="mic" active={mode === 'voice'} onPress={() => { trackInteraction('agent_mode_switch', 'ava-desk-panel', { mode: 'voice' }); setMode('voice'); }} testID="ava-voice-tab" />
          <TabButton label="Video with Ava" icon="videocam" active={mode === 'video'} onPress={() => { trackInteraction('agent_mode_switch', 'ava-desk-panel', { mode: 'video' }); setMode('video'); }} />
        </View>
      </View>

      <View style={[styles.surfaceContainer, mode === 'video' && videoState === 'connected' && styles.surfaceContainerExpanded]}>
        {/* Voice/Video error banner â€" surfaces errors that were previously swallowed */}
        {voiceError && (
          <Pressable
            onPress={() => setVoiceError(null)}
            style={{
              backgroundColor: 'rgba(239,68,68,0.15)',
              borderLeftWidth: 3,
              borderLeftColor: '#EF4444',
              paddingHorizontal: 12,
              paddingVertical: 8,
              marginHorizontal: 12,
              marginTop: 4,
              borderRadius: 8,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Ionicons name="alert-circle" size={16} color="#EF4444" />
            <Text style={{ color: '#FCA5A5', fontSize: 12, flex: 1 }}>{voiceError}</Text>
            <Ionicons name="close" size={14} color="#FCA5A5" />
          </Pressable>
        )}
        {mode === 'voice' ? (
          <View style={styles.voiceSurface}>
            <View style={styles.voiceHeader}>
              <Pressable 
                style={[
                  styles.companyPill,
                  isSessionActive && styles.companyPillActive,
                ]} 
                onPress={handleCompanyPillPress}
                testID="ava-company-pill"
              >
                <Animated.View 
                  style={[
                    styles.onlineDot,
                    isSessionActive && styles.onlineDotActive,
                    { 
                      transform: [{ scale: dotPulseAnim }],
                    },
                    isAvaSpeaking && Platform.OS === 'web' && {
                      boxShadow: '0 0 12px #3B82F6, 0 0 24px #3B82F6, 0 0 36px rgba(59,130,246,0.6)',
                    },
                  ]}
                />
                <Text style={styles.companyName} testID="ava-company-pill-text">
                  {avaVoice.isActive ? 'Talking with Ava...' : companyPillLabel}
                </Text>
              </Pressable>
            </View>

            <View style={styles.orbWrap}>
              {Platform.OS === 'web' ? (
                <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                  <AvaOrbVideoInline size={320} />
                </Animated.View>
              ) : (
                <View style={styles.orbPlaceholderLarge}>
                  <Ionicons name="sparkles" size={80} color={Colors.accent.cyan} />
                </View>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.videoSurface}>
            {/* Anam iframe — loads hidden, fades in when SDK fires SESSION_READY.
                Gate on `avaVideoFrameSrc` (NOT just anamSessionToken) so the
                iframe NEVER mounts without a real src. The previous
                `src={avaVideoFrameSrc || undefined}` made React omit the src
                attribute when avaVideoFrameSrc was momentarily null during
                render transitions — Chrome treated that as src="" and
                CSP-blocked it with "Framing '' violates frame-src" on every
                page load of the home page (production 2026-05-18). */}
            {videoFrame}
            
            {/* FaceTime style local camera preview */}
            {videoState === 'connected' && mode === 'video' && (
              <>
                <LocalCameraPreview />
                <Pressable 
                  style={styles.exitSessionBtn} 
                  onPress={handleEndSession}
                >
                  <Ionicons name="log-out-outline" size={24} color="#fff" />
                </Pressable>
              </>
            )}
            
            {videoState !== 'connected' ? (
              <ImageBackground
                source={{ uri: 'https://images.unsplash.com/photo-1497366216548-37526070297c?q=80&w=800' }}
                style={styles.videoIdleContainer}
                imageStyle={{ opacity: 0.25 }}
              >
                <LinearGradient
                  colors={['rgba(0,0,0,0.6)', 'transparent']}
                  style={styles.videoIdleVignetteTop}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                />
                <LinearGradient
                  colors={['transparent', Colors.background.primary]}
                  style={styles.videoIdleVignetteBottom}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                />
                <View style={styles.videoIdleCenter}>
                  {videoState === 'connecting' ? (
                    <>
                      <Animated.View style={[styles.connectingRing, { transform: [{ rotate: connectingAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]}>
                        <View style={styles.connectingRingInner} />
                      </Animated.View>
                      <View style={styles.avaAvatarIdle}>
                        <Ionicons name="videocam" size={32} color={Colors.accent.cyan} />
                      </View>
                      {Platform.OS === 'web' ? (
                        <ShimmeringText
                          text={connectionStatus}
                          duration={2}
                          color={Colors.text.muted}
                          shimmerColor={Colors.accent.cyan}
                          style={{ fontSize: 14, fontWeight: '500', marginTop: 16 }}
                        />
                      ) : (
                        <Text style={styles.connectionStatusText}>{connectionStatus}</Text>
                      )}
                    </>
                  ) : (
                    <>
                      <View style={styles.avaAvatarIdleGlow}>
                        <View style={styles.avaAvatarIdle}>
                          <Ionicons name="videocam" size={32} color={Colors.accent.cyan} />
                        </View>
                      </View>
                      <Text style={styles.videoIdleTitle}>Video with Ava</Text>
                      <Text style={styles.videoIdleSubtitle}>Start a face-to-face session</Text>
                      <Pressable style={styles.connectBtn} onPress={handleConnectToAva}>
                        <Ionicons name="videocam" size={18} color="#fff" />
                        <Text style={styles.connectBtnText}>Connect to Ava</Text>
                      </Pressable>
                      {connectionStatus ? (
                        <Text style={styles.connectionStatusText}>{connectionStatus}</Text>
                      ) : null}
                    </>
                  )}
                </View>
              </ImageBackground>
            ) : null}
          </View>
        )}
      </View>

      {isConversing && (
        <Animated.View 
          style={[
            styles.divider, 
            { 
              backgroundColor: Colors.accent.cyan,
              height: 2,
              transform: [{ scaleY: voiceLineAnim }],
              ...(Platform.OS === 'web' ? {
                boxShadow: '0 0 10px #3B82F6, 0 0 20px #3B82F6, 0 0 30px rgba(59,130,246,0.6)',
              } : {}),
            }
          ]} 
        />
      )}

        <View style={styles.chatDock}>
        <ScrollView 
          ref={scrollRef}
          style={styles.chatScroll}
          contentContainerStyle={styles.chatContent}
          showsVerticalScrollIndicator={false}
        >
          {messages.map((msg) => (
            <MessagePartRenderer key={msg.id} message={msg} agent="ava" />
          ))}
          {hasPendingChat && (
            <ThinkingIndicator
              agent="ava"
              text="Ava is thinking..."
              style={{ marginTop: 4, marginBottom: 8 }}
            />
          )}
        </ScrollView>

        <View style={styles.inputRow}>
          <Pressable style={styles.attachBtn} onPress={() => {
            if (Platform.OS === 'web') {
              const fileInput = document.createElement('input');
              fileInput.type = 'file';
              fileInput.accept = '.pdf,.docx,.xlsx,.png,.jpg,.jpeg,.csv';
              fileInput.onchange = async (e: any) => {
                const file = e.target?.files?.[0];
                if (!file) return;
                appendLocalMessage('user', `Attached: ${file.name}`);
                try {
                  const formData = new FormData();
                  formData.append('file', file);
                  formData.append('suite_id', suiteId || '');
                  const headers: Record<string, string> = {};
                  if (session?.access_token) headers['Authorization'] = `Bearer ${session.access_token}`;
                  const resp = await fetch('/v1/tools/analyze-document', { method: 'POST', headers, body: formData });
                  if (resp.ok) {
                    const result = await resp.json();
                    const preview = result.extracted_text || 'Document received but text extraction is pending.';
                    appendLocalMessage('assistant', `I received ${file.name}. ${preview}`);
                  } else {
                    appendLocalMessage('assistant', `I received ${file.name} but could not analyze it right now. I have it saved for review.`);
                  }
                } catch {
                  appendLocalMessage('assistant', `I received ${file.name} but had trouble processing it. It has been saved.`);
                }
              };
              fileInput.click();
            }
          }}>
            <Ionicons name="attach" size={20} color={Colors.text.secondary} />
          </Pressable>
          <TextInput
            value={chatInput}
            onChangeText={setChatInput}
            placeholder="Message Ava..."
            placeholderTextColor={Colors.text.tertiary}
            style={styles.input}
            onSubmitEditing={onSend}
            returnKeyType="send"
          />
          <Pressable style={styles.sendBtn} onPress={onSend}>
            <Ionicons name="arrow-up" size={18} color="#fff" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function TabButton({ label, icon, active, onPress, testID }: { label: string; icon: keyof typeof Ionicons.glyphMap; active: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable onPress={onPress} style={[segmentedToggleStyles.option, active && segmentedToggleStyles.selectedOption]} testID={testID}>
      <Ionicons name={icon} size={14} color={active ? Colors.accent.cyan : Colors.text.tertiary} />
      <Text style={[segmentedToggleStyles.label, active && segmentedToggleStyles.selectedLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2C2C2E',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#1C1C1E',
    flex: 1,
    minHeight: 0,
  } as any,
  header: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1C1C1E',
    zIndex: 10,
  },
  headerLeft: {},
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text.primary,
    letterSpacing: 0.2,
  },
  surfaceContainer: {
    height: 360,
    position: 'relative',
    overflow: 'hidden',
    flexShrink: 0,
  },
  surfaceContainerExpanded: {
    flex: 1,
    height: 'auto',
  } as any,
  voiceSurface: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  voiceHeader: {
    alignSelf: 'stretch',
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  companyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: '#242426',
    borderRadius: 20,
    cursor: 'pointer',
    ...(Platform.OS === 'web' ? {
      transition: 'all 0.2s ease',
    } : {}),
  } as any,
  companyPillActive: {
    backgroundColor: 'rgba(59,130,246,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.5)',
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 0 16px rgba(59,130,246,0.3)',
    } : {}),
  } as any,
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3B82F6',
  },
  onlineDotActive: {
    backgroundColor: '#3B82F6',
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 0 8px #3B82F6',
    } : {}),
  } as any,
  companyName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
  },
  orbWrap: { 
    alignItems: 'center', 
    justifyContent: 'center',
    gap: 8,
  },
  orbPlaceholder: {
    width: 200,
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 100,
    backgroundColor: 'rgba(59,130,246,0.08)',
  },
  orbPlaceholderLarge: {
    width: 200,
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 140,
    backgroundColor: 'rgba(59,130,246,0.08)',
  },
  listeningText: {
    fontSize: 16,
    color: '#A1A1AA',
    fontWeight: '500',
  },
  listeningTextClose: {
    fontSize: 16,
    color: '#A1A1AA',
    fontWeight: '500',
    marginTop: 12,
  },
  voiceControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2C2C2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  endCallBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ef4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startCallBtn: {
    backgroundColor: '#22c55e',
  },
  floatingMicOrb: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(59,130,246,0.15)',
    borderWidth: 2,
    borderColor: 'rgba(59,130,246,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 8,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 0 20px rgba(59,130,246,0.3), 0 0 40px rgba(59,130,246,0.15)',
    } : {}),
  } as any,
  floatingMicOrbActive: {
    backgroundColor: Colors.accent.cyan,
    borderColor: Colors.accent.cyan,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 0 20px rgba(59,130,246,0.6), 0 0 40px rgba(59,130,246,0.4)',
    } : {}),
  } as any,
  videoSurface: {
    flex: 1,
    position: 'relative',
  },
  videoBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  videoOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  videoHeader: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  sessionBadge: {
    paddingVertical: 4,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(59,130,246,0.3)',
    borderRadius: 4,
  },
  sessionBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#3B82F6',
    letterSpacing: 0.5,
  },
  liveIndicators: {
    flexDirection: 'row',
    gap: 12,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#22c55e',
  },
  liveText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#22c55e',
  },
  recordingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  recordingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ef4444',
  },
  avaAvatarWrap: {
    alignItems: 'center',
    gap: 8,
  },
  avaAvatarRing: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 3,
    borderColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  avaAvatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#1a3a5c',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avaAvatarText: {
    fontSize: 32,
    fontWeight: '700',
    color: '#3B82F6',
  },
  avaName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    marginTop: 4,
  },
  avaStatus: {
    fontSize: 14,
    fontWeight: '600',
    color: '#22c55e',
  },
  videoCompanyInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  videoCompanyText: {
    fontSize: 13,
    color: '#D4D4D8',
  },
  videoControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
  controlBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#343436',
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border.subtle,
  },
  chatDock: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    minHeight: 0,
  } as any,
  chatScroll: {
    flex: 1,
    paddingHorizontal: 16,
    ...(Platform.OS === 'web' ? {
      scrollbarWidth: 'none',
    } : {}),
  } as any,
  chatContent: {
    paddingTop: 16,
    paddingBottom: 8,
    gap: 12,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border.subtle,
    backgroundColor: Colors.background.secondary,
  },
  attachBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 16,
    color: Colors.text.primary,
    backgroundColor: Colors.background.tertiary,
    fontSize: 13,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.accent.cyan,
  },
  anamContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000',
    overflow: 'hidden',
  },
  endSessionBtn: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    borderRadius: 20,
  },
  endSessionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  videoIdleContainer: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  } as any,
  videoIdleVignetteTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 80,
  },
  videoIdleVignetteBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 100,
  },
  videoIdleCenter: {
    alignItems: 'center',
    gap: 16,
    zIndex: 10,
  },
  avaAvatarIdle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(59,130,246,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(59,130,246,0.3)',
  },
  avaAvatarIdleGlow: {
    padding: 8,
    borderRadius: 48,
    backgroundColor: 'rgba(59,130,246,0.05)',
  },
  videoIdleTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.text.primary,
    marginTop: 8,
  },
  videoIdleSubtitle: {
    fontSize: 13,
    color: Colors.text.tertiary,
  },
  connectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: Colors.accent.cyan,
    borderRadius: 24,
    marginTop: 8,
  },
  connectBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  connectingRing: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: 'transparent',
    borderTopColor: Colors.accent.cyan,
    borderRightColor: 'rgba(59,130,246,0.3)',
  },
  connectingRingInner: {
    width: '100%',
    height: '100%',
  },
  connectionStatusText: {
    fontSize: 14,
    color: Colors.accent.cyan,
    fontWeight: '500',
    marginTop: 16,
  },
  localPreviewContainer: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    width: 80,
    height: 110,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.accent.cyan,
    overflow: 'hidden',
    backgroundColor: '#000',
    zIndex: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  localPreviewPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1C1C1E',
  },
  localPreviewOverlay: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(59,130,246,0.05)',
  },
  exitSessionBtn: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(59,130,246,0.25)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 40,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 4px 12px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.2)',
      backdropFilter: 'blur(8px)',
    } : {}),
  } as any,
});

export function AvaDeskPanel(props: AvaDeskPanelProps = {}) {
  return (
    <PageErrorBoundary pageName="ava-desk-panel">
      <AvaDeskPanelInner {...props} />
    </PageErrorBoundary>
  );
}
