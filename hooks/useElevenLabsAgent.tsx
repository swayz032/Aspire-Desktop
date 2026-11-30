// [STATUS: v1] — Drives V1 ElevenLabs Conversational AI sessions. NOT used for V2 Anam personas.
/**
 * useElevenLabsAgent — ElevenLabs Conversational AI Hook (SDK v1.0)
 *
 * Wraps the ElevenLabs React SDK v1.0 `useConversation` hook with Aspire's
 * voice interface. Requires `ElevenLabsAgentProvider` wrapper in the component tree.
 *
 * v1.0 features used:
 * - ConversationProvider with controlled mute state
 * - useConversation for session management
 * - sendMultimodalMessage for rich content
 * - sendContextualUpdate for background context injection
 * - connectionDelay for mobile audio mode settling
 * - useWakeLock for preventing device sleep
 *
 * Flow: Mic → ElevenLabs Agent (managed session) → Speaker
 *
 * Law #1: The agent's LLM is configured server-side; client is a transport layer.
 * Law #3: Fail closed — missing signed URL or config errors set status to 'error'.
 * Law #6: Tenant isolation via suite_id in dynamic variables.
 * Law #9: API key stays server-side — client uses signed URLs only.
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  ConversationProvider,
  useConversation,
  useRawConversation,
  type ConversationStatus,
} from '@elevenlabs/react';
import { devLog, devWarn, devError } from '@/lib/devLog';
import { Sentry } from '@/lib/sentry';
import { reportProviderError } from '@/lib/providerErrorReporter';
import type { AgentName } from '@/lib/elevenlabs';
import { getTimeOfDay } from '@/lib/elevenlabs-agents';
// browserAudioUnlock removed — ElevenLabs SDK v1.0 handles its own audio unlock
import { supabase } from '@/lib/supabase';

const AUTH_COOLDOWN_MS = 60_000;
const CARD_FETCH_TIMEOUT_MS = 8_000;
const sessionOwners = new WeakMap<() => void, object>();
const PROPERTY_ARTIFACT_TYPES = new Set([
  'LandlordPropertyPack',
  'PropertyFactPack',
  'RentCompPack',
  'PermitContextPack',
  'NeighborhoodDemandBrief',
  'ScreeningComplianceBrief',
  'InvestmentOpportunityPack',
]);
const TOOL_ARTIFACT_TYPES = new Set([
  'PriceComparison',
  'EstimateResearchPack',
]);

class AgentSessionHttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function fetchCardDataById(cacheId: string, suiteId?: string): Promise<{ records: any[]; artifactType?: string } | null> {
  if (!suiteId) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CARD_FETCH_TIMEOUT_MS);
  try {
    const resp = await fetch(`/api/card-data/${encodeURIComponent(cacheId)}?suite_id=${encodeURIComponent(suiteId)}`, { signal: controller.signal });
    if (!resp.ok) return null;
    const data = await resp.json();
    if (!Array.isArray(data?.records) || data.records.length === 0) return null;
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeAddressKey(v: unknown): string {
  if (typeof v !== 'string') return '';
  return v.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function recordAddressKey(record: any): string {
  return normalizeAddressKey(record?.normalized_address || record?.address || '');
}

function isPlaceholderValue(v: unknown): boolean {
  if (v == null) return true;
  if (typeof v !== 'string') return false;
  const s = v.trim().toLowerCase();
  return s === '' || s === 'n/a' || s === 'na' || s === 'unknown' || s === 'unknown address' || s === 'none';
}

function hasStrongPropertySignals(record: any): boolean {
  if (!record || typeof record !== 'object') return false;
  const addressOk = !isPlaceholderValue(record.normalized_address || record.address);
  const hasCoreNumeric =
    typeof record.beds === 'number' ||
    typeof record.baths === 'number' ||
    typeof record.living_sqft === 'number' ||
    typeof record.year_built === 'number' ||
    typeof record.tax_market_value === 'number' ||
    typeof record.property_value === 'number';
  return addressOk && hasCoreNumeric;
}

function hasStrongToolSignals(records: any[]): boolean {
  if (!Array.isArray(records) || records.length === 0) return false;

  const hasCompleteProduct = records.some((record) => {
    if (!record || typeof record !== 'object' || record.card_kind === 'store_summary') return false;
    const hasName = typeof record.product_name === 'string' && record.product_name.trim().length > 0;
    const hasPrice = typeof record.price === 'number' && Number.isFinite(record.price);
    const hasUrl = typeof record.url === 'string' && record.url.trim().length > 0;
    const hasImage =
      (typeof record.image_url === 'string' && record.image_url.trim().length > 0) ||
      (typeof record.thumbnail === 'string' && record.thumbnail.trim().length > 0);
    return hasName && hasPrice && hasUrl && hasImage;
  });

  if (!hasCompleteProduct) return false;

  const hasHomeDepotProducts = records.some((record) => {
    if (!record || typeof record !== 'object') return false;
    return record.card_kind !== 'store_summary' && String(record.retailer || '').toLowerCase() === 'home depot';
  });

  if (!hasHomeDepotProducts) return true;

  const storeSummary = records.find((record) => record?.card_kind === 'store_summary');
  if (!storeSummary || typeof storeSummary !== 'object') return false;

  const requiredStoreFields = ['store_name', 'address', 'phone', 'website'] as const;
  return requiredStoreFields.every((field) => {
    const value = storeSummary[field];
    return typeof value === 'string' && value.trim().length > 0;
  });
}

async function autoRefetchPropertyCards(payload: {
  artifactType: string;
  suiteId?: string;
  record?: any;
}): Promise<{ records: any[]; artifactType?: string; cacheId?: string } | null> {
  if (!payload.suiteId) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const resp = await fetch('/api/card-data/refetch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        artifact_type: payload.artifactType,
        suite_id: payload.suiteId,
        seed_record: payload.record || {},
      }),
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    if (!Array.isArray(data?.records) || data.records.length === 0) return null;
    return { records: data.records, artifactType: data.artifactType, cacheId: data.cacheId };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Re-export VoiceStatus so consumers can import from either hook
export type VoiceStatus = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

export interface UseElevenLabsAgentOptions {
  agent: AgentName;
  suiteId?: string;
  userId?: string;
  accessToken?: string;
  userProfile?: {
    ownerName?: string;
    businessName?: string;
    salutation?: string;
    lastName?: string;
    industry?: string;
  };
  onTranscript?: (text: string) => void;
  onResponse?: (text: string) => void;
  onStatusChange?: (status: VoiceStatus) => void;
  onError?: (error: Error) => void;
  onShowDraft?: (draftId: string, type: string, summary: string) => void;
  onShowReceipt?: (receiptId: string) => void;
  onNavigate?: (path: string) => void;
  onShowNotification?: (message: string, type: 'success' | 'warning' | 'error') => void;
  /** Called when Adam research results should be displayed as visual cards. */
  onShowCards?: (data: { artifact_type: string; records: any[]; summary: string; confidence?: any; card_cache_id?: string }) => void;
}

export interface UseElevenLabsAgentReturn {
  status: VoiceStatus;
  startSession: () => Promise<void>;
  endSession: () => Promise<void>;
  isMuted: boolean;
  setMuted: (muted: boolean) => void;
  getInputVolume: () => number;
  transcript: string;
  lastResponse: string;
  sendTextMessage: (text: string) => void;
  /** v1.0: Send contextual update to agent (background info, not shown to user) */
  sendContextualUpdate: (text: string) => void;
  isSessionActive: boolean;
  /** v1.0: Whether the agent is currently speaking */
  isSpeaking: boolean;
  /** v1.0: Whether the agent is currently listening */
  isListening: boolean;
  /** v1.0: Send feedback on the conversation */
  canSendFeedback: boolean;
  sendFeedback: (like: boolean) => void;
}

/**
 * Maps ElevenLabs SDK v1.0 status to our VoiceStatus.
 */
function mapStatus(elStatus: ConversationStatus, mode?: 'speaking' | 'listening'): VoiceStatus {
  switch (elStatus) {
    case 'disconnected':
      return 'idle';
    case 'connecting':
      return 'thinking';
    case 'connected':
      return mode === 'speaking' ? 'speaking' : 'listening';
    case 'error':
      return 'error';
    default:
      return 'idle';
  }
}

/**
 * Fetches a signed URL from the server for a secure agent session.
 */
async function fetchSignedUrl(
  agent: AgentName,
  accessToken?: string,
): Promise<{ signed_url: string; dynamic_variables?: Record<string, string | number | boolean> }> {
  const doFetch = async (token?: string) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12_000);
    try {
      return await fetch('/api/elevenlabs/agent-session', {
        method: 'POST',
        headers,
        body: JSON.stringify({ agent }),
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('Voice service timed out. Please try again.');
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  };

  let resp = await doFetch(accessToken);

  // If JWT expired, refresh once and retry.
  if (resp.status === 401 || resp.status === 403) {
    try {
      const { data } = await supabase.auth.refreshSession();
      const refreshedToken = data.session?.access_token;
      if (refreshedToken) {
        resp = await doFetch(refreshedToken);
      }
    } catch (_e) {
      // fall through to structured error below
    }
  }

  if (!resp.ok) {
    const body = await resp.text().catch(() => '');
    throw new AgentSessionHttpError(resp.status, `Agent session request failed: HTTP ${resp.status} — ${body}`);
  }

  const data = await resp.json();
  if (!data.signed_url) throw new Error('Server returned no signed_url');
  return data;
}

// ── Provider Component ────────────────────────────────────────────────────

/**
 * ElevenLabsAgentProvider — wraps children with ConversationProvider.
 * Must be placed in the component tree above any useElevenLabsAgent consumer.
 *
 * v1.0 requirement: useConversation needs ConversationProvider ancestor.
 */
export function ElevenLabsAgentProvider({ children }: { children: React.ReactNode }) {
  // ElevenLabs SDK v1.0 handles browser audio unlock internally via
  // ConversationProvider — no manual unlock listeners needed.

  return (
    <ConversationProvider
      connectionDelay={{
        android: 3000,
        ios: 500,
        default: 0,
      }}
      useWakeLock={true}
    >
      {children}
    </ConversationProvider>
  );
}

// ── Hook ──────────────────────────────────────────────────────────────────

export function useElevenLabsAgent(options: UseElevenLabsAgentOptions): UseElevenLabsAgentReturn {
  const {
    agent,
    suiteId,
    userId,
    accessToken,
    userProfile,
    onTranscript,
    onResponse,
    onStatusChange,
    onError,
    onShowDraft,
    onShowReceipt,
    onNavigate,
    onShowNotification,
    onShowCards,
  } = options;

  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('idle');
  const [isSessionActiveState, setIsSessionActiveState] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [lastResponse, setLastResponse] = useState('');

  // Refs to avoid stale closures
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;
  const onResponseRef = useRef(onResponse);
  onResponseRef.current = onResponse;
  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const onShowDraftRef = useRef(onShowDraft);
  onShowDraftRef.current = onShowDraft;
  const onShowReceiptRef = useRef(onShowReceipt);
  onShowReceiptRef.current = onShowReceipt;
  const onNavigateRef = useRef(onNavigate);
  onNavigateRef.current = onNavigate;
  const onShowNotificationRef = useRef(onShowNotification);
  onShowNotificationRef.current = onShowNotification;
  const onShowCardsRef = useRef(onShowCards);
  onShowCardsRef.current = onShowCards;
  const accessTokenRef = useRef(accessToken);
  accessTokenRef.current = accessToken;
  const authBlockedUntilRef = useRef(0);

  const sessionActiveRef = useRef(false);
  const owner = useRef({});
  const connectedRef = useRef(false);
  const sessionAttempt = useRef(0);
  const manuallyMuted = useRef(false);
  const pendingContext = useRef<string | null>(null);
  const pendingMessages = useRef<string[]>([]);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startSessionRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    authBlockedUntilRef.current = 0;
  }, [accessToken]);

  // ensureMicrophoneReady removed — ElevenLabs SDK v1.0 acquires the mic
  // internally. Pre-acquiring via getUserMedia then stopping tracks causes
  // hardware audio contention and crackling on some browsers/devices.

  const updateStatus = useCallback((newStatus: VoiceStatus) => {
    setVoiceStatus(prev => {
      if (prev === newStatus) return prev;
      onStatusChangeRef.current?.(newStatus);
      return newStatus;
    });
  }, []);

  const handleError = useCallback((error: Error) => {
    devError(`[ElevenLabsAgent] Error for agent "${agent}":`, error.message);
    reportProviderError({ provider: 'elevenlabs', action: 'agent_session', error, component: 'useElevenLabsAgent' });
    Sentry.addBreadcrumb({ category: 'voice', message: 'ElevenLabs agent error', level: 'error', data: { agent, error: error.message } });
    Sentry.captureException(error, { tags: { voice_agent: agent, provider: 'elevenlabs' } });
    updateStatus('error');
    onErrorRef.current?.(error);
  }, [agent, updateStatus]);

  // Client tools
  const clientTools = useRef({
    show_draft: async (params: { draft_id: string; type: string; summary: string }) => {
      devLog(`[ElevenLabsAgent] show_draft:`, params);
      onShowDraftRef.current?.(params.draft_id, params.type, params.summary);
      return JSON.stringify({ shown: true, draft_id: params.draft_id });
    },
    show_receipt: async (params: { receipt_id: string }) => {
      devLog(`[ElevenLabsAgent] show_receipt:`, params);
      onShowReceiptRef.current?.(params.receipt_id);
      return JSON.stringify({ shown: true, receipt_id: params.receipt_id });
    },
    navigate: async (params: { path: string }) => {
      devLog(`[ElevenLabsAgent] navigate:`, params);
      onNavigateRef.current?.(params.path);
      return JSON.stringify({ navigated: true, path: params.path });
    },
    show_notification: async (params: { message: string; type: 'success' | 'warning' | 'error' }) => {
      devLog(`[ElevenLabsAgent] show_notification:`, params);
      onShowNotificationRef.current?.(params.message, params.type);
      return JSON.stringify({ shown: true });
    },
    show_cards: async (params: { artifact_type: string; records: any[]; summary: string; confidence?: any; card_cache_id?: string }) => {
      devLog(`[ElevenLabsAgent] show_cards:`, params.artifact_type, `${params.records?.length ?? 0} records`);
      let finalRecords = Array.isArray(params.records) ? params.records : [];
      let artifactType = typeof params.artifact_type === 'string' ? params.artifact_type : '';
      let cacheSource = 'llm_records';
      const incomingCacheId =
        typeof params.card_cache_id === 'string' && params.card_cache_id.trim()
          ? params.card_cache_id.trim()
          : undefined;
      const requestedAddressKey = recordAddressKey(finalRecords[0]);
      const requestedPropertyFlow = PROPERTY_ARTIFACT_TYPES.has(artifactType);

      // Prefer deterministic cache-id fetch.
      let cached: { records: any[]; artifactType?: string } | null = null;
      if (incomingCacheId) {
        cached = await fetchCardDataById(incomingCacheId, suiteId);
        if (cached) {
          finalRecords = cached.records;
          if (cached.artifactType) artifactType = cached.artifactType;
          cacheSource = 'cache_id';
          devLog(`[ElevenLabsAgent] show_cards: loaded ${cached.records.length} full records using cache id`);
        } else {
          devWarn(`[ElevenLabsAgent] PROPERTY_CARD_CACHE_MISS: show_cards cache_id miss (${incomingCacheId})`);
        }
      }

      // Fallback to latest cache only when safe.
      const shouldTryLatest =
        !cached &&
        // Never use suite "latest" as a blind recovery path for property cards.
        // Property lookups must be tied to the requested address (cache_id match,
        // or explicit address match) to avoid cross-query record bleed.
        (!requestedPropertyFlow || requestedAddressKey !== '');
      if (shouldTryLatest) {
        const latest = await fetchCardDataById('latest', suiteId);
        if (latest) {
          const latestArtifact = latest.artifactType || artifactType;
          const latestAddressKey = recordAddressKey(latest.records?.[0]);
          const latestIsSafeForProperty =
            !PROPERTY_ARTIFACT_TYPES.has(latestArtifact) ||
            (requestedAddressKey !== '' && latestAddressKey !== '' && latestAddressKey === requestedAddressKey);
          if (latestIsSafeForProperty) {
            finalRecords = latest.records;
            if (latest.artifactType) artifactType = latest.artifactType;
            cacheSource = 'latest';
            devLog(`[ElevenLabsAgent] show_cards: loaded ${latest.records.length} full records from latest cache`);
          } else {
            devWarn(`[ElevenLabsAgent] PROPERTY_CARD_CACHE_MISS: skipped latest cache due to property address mismatch`);
          }
        }
      }

      // THREAT-004: Validate payload before rendering (Law #3: fail closed)
      if (!artifactType) {
        devLog(`[ElevenLabsAgent] show_cards BLOCKED: missing artifact_type`);
        return JSON.stringify({ shown: false, reason: 'invalid_artifact_type' });
      }
      if (!Array.isArray(finalRecords) || finalRecords.length === 0) {
        devLog(`[ElevenLabsAgent] show_cards BLOCKED: empty records`);
        return JSON.stringify({ shown: false, reason: 'empty_records' });
      }

      const likelyPropertyFlow = PROPERTY_ARTIFACT_TYPES.has(artifactType);
      let resolvedCacheId = incomingCacheId;
      const sparsePropertyPayload = likelyPropertyFlow && !hasStrongPropertySignals(finalRecords[0]);
      if (sparsePropertyPayload) {
        devWarn(`[ElevenLabsAgent] show_cards: sparse property payload detected, attempting auto-refetch`);
        const refetched = await autoRefetchPropertyCards({
          artifactType,
          suiteId,
          record: finalRecords?.[0],
        });
        if (refetched) {
          finalRecords = refetched.records;
          if (refetched.artifactType) artifactType = refetched.artifactType;
          if (refetched.cacheId) resolvedCacheId = refetched.cacheId;
          cacheSource = 'auto_refetch';
          devLog(`[ElevenLabsAgent] show_cards: auto-refetch recovered ${refetched.records.length} records`);
        } else {
          devWarn(`[ElevenLabsAgent] PROPERTY_RENDER_FALLBACK: property data unavailable after auto-refetch`);
          finalRecords = [{
            normalized_address: finalRecords?.[0]?.normalized_address || finalRecords?.[0]?.address || 'Unknown Address',
            address: finalRecords?.[0]?.address || finalRecords?.[0]?.normalized_address || 'Unknown Address',
            _cardSection: 'overview',
            _sectionLabel: 'Property Overview',
            summary: 'Property data unavailable right now. Please retry in a moment.',
          }];
          cacheSource = 'fallback_unavailable';
        }
      }

      const likelyToolFlow = TOOL_ARTIFACT_TYPES.has(artifactType);
      const sparseToolPayload = likelyToolFlow && !hasStrongToolSignals(finalRecords);
      if (sparseToolPayload) {
        devWarn(`[ElevenLabsAgent] TOOL_RENDER_FALLBACK: tool data incomplete, fail-closed fallback`);
        finalRecords = [{
          card_kind: 'error',
          retailer: 'Home Depot',
          product_name: 'Tool data unavailable',
          summary: 'Tool and store data are incomplete right now. Please retry in a moment.',
        }];
        cacheSource = 'fallback_tool_unavailable';
      }

      // Keep broader card sets for research artifacts while still capping payload size.
      const maxCardRecords =
        PROPERTY_ARTIFACT_TYPES.has(artifactType) || TOOL_ARTIFACT_TYPES.has(artifactType) || artifactType === 'HotelShortlist'
          ? 50
          : 20;
      const safeRecords = finalRecords.slice(0, maxCardRecords);
      // Cap summary length
      const safeSummary = typeof params.summary === 'string' ? params.summary.slice(0, 500) : '';

      onShowCardsRef.current?.({
        artifact_type: artifactType,
        records: safeRecords,
        summary: safeSummary,
        confidence: params.confidence,
        card_cache_id: resolvedCacheId,
      });
      devLog(`[ElevenLabsAgent] show_cards telemetry`, {
        artifactType,
        count: safeRecords.length,
        source: cacheSource,
      });
      return JSON.stringify({ shown: true, count: safeRecords.length, source: cacheSource });
    },
  }).current;

  // v1.0 useConversation — must be inside ConversationProvider
  const conversation = useConversation({
    clientTools,
    onConnect: ({ conversationId }) => {
      if (!sessionActiveRef.current) return;
      connectedRef.current = true;
      devLog(`[ElevenLabsAgent] Connected: ${conversationId} (agent: ${agent})`);
      Sentry.addBreadcrumb({ category: 'voice', message: 'ElevenLabs session connected', level: 'info', data: { agent, conversationId } });
      reconnectAttemptsRef.current = 0;
      updateStatus('listening');
    },
    onDisconnect: (details) => {
      if (!sessionActiveRef.current) return;
      releaseOwnership();
      connectedRef.current = false;
      devLog(`[ElevenLabsAgent] Disconnected:`, details.reason);
      Sentry.addBreadcrumb({ category: 'voice', message: 'ElevenLabs session disconnected', level: 'info', data: { agent, reason: details.reason } });
      sessionActiveRef.current = false;
      setIsSessionActiveState(false);

      if (details.reason === 'error' && reconnectAttemptsRef.current < 3) {
        // Auto-reconnect with exponential backoff (1s, 2s, 4s)
        const attempt = reconnectAttemptsRef.current;
        const delayMs = Math.min(1000 * Math.pow(2, attempt), 4000);
        reconnectAttemptsRef.current = attempt + 1;
        devLog(`[ElevenLabsAgent] Auto-reconnect attempt ${attempt + 1}/3 in ${delayMs}ms`);
        updateStatus('thinking');
        reconnectTimerRef.current = setTimeout(() => {
          // startSession is defined below — use the ref pattern to avoid stale closure
          void startSessionRef.current?.().catch(() => {});
        }, delayMs);
      } else {
        updateStatus('idle');
        if (details.reason === 'error') {
          handleError(new Error(`Session disconnected: ${'message' in details ? details.message : 'unknown error'}`));
        }
      }
    },
    onError: (message: string) => {
      if (sessionActiveRef.current) handleError(new Error(message));
    },
    onMessage: (payload) => {
      if (!sessionActiveRef.current) return;
      if (payload.role === 'user') {
        setTranscript(payload.message);
        onTranscriptRef.current?.(payload.message);
      } else if (payload.role === 'agent') {
        setLastResponse(payload.message);
        onResponseRef.current?.(payload.message);
      }
    },
    onStatusChange: ({ status: sdkStatus }) => {
      if (!sessionActiveRef.current) return;
      if (sdkStatus === 'disconnected' && !connectedRef.current) {
        releaseOwnership();
        pendingContext.current = null;
        pendingMessages.current = [];
        sessionActiveRef.current = false;
        setIsSessionActiveState(false);
        handleError(new Error('Voice could not connect. Check microphone access and try again.'));
        return;
      }
      const mapped = mapStatus(sdkStatus as ConversationStatus, conversation.mode);
      updateStatus(mapped);
    },
    onModeChange: ({ mode }) => {
      if (sessionActiveRef.current && connectedRef.current) {
        updateStatus(mode === 'speaking' ? 'speaking' : 'listening');
      }
    },
  });
  const sdkEndSession = conversation.endSession;
  const sdkSetMuted = conversation.setMuted;
  const sdkSendMessage = conversation.sendUserMessage;
  const sdkSendContext = conversation.sendContextualUpdate;
  const rawConversation = useRawConversation();
  const isConnected = isSessionActiveState && rawConversation !== null && conversation.status === 'connected';
  const releaseOwnership = useCallback(() => {
    if (sessionOwners.get(sdkEndSession) !== owner.current) return false;
    sessionOwners.delete(sdkEndSession);
    return true;
  }, [sdkEndSession]);

  const startSession = useCallback(async () => {
    if (sessionActiveRef.current) return;
    if (sessionOwners.has(sdkEndSession) || rawConversation !== null) {
      const error = new Error('Another voice session is already in progress.');
      handleError(error);
      throw error;
    }

    if (Date.now() < authBlockedUntilRef.current) {
      const waitSeconds = Math.ceil((authBlockedUntilRef.current - Date.now()) / 1000);
      handleError(new Error(`Authentication expired. Please re-authenticate and retry in ${waitSeconds}s.`));
      return;
    }

    const attempt = ++sessionAttempt.current;
    sessionOwners.set(sdkEndSession, owner.current);
    try {
      sessionActiveRef.current = true;
      setIsSessionActiveState(true);
      updateStatus('thinking');
      Sentry.addBreadcrumb({ category: 'voice', message: 'ElevenLabs session starting', level: 'info', data: { agent } });

      // ElevenLabs SDK v1.0 manages its own AudioContext, mic acquisition,
      // and browser autoplay unlock via ConversationProvider. Pre-acquiring the
      // mic via getUserMedia or creating AudioContexts before the SDK causes
      // hardware audio contention and crackling artifacts. Let the SDK handle it.

      const { signed_url, dynamic_variables: serverVars } = await fetchSignedUrl(agent, accessTokenRef.current);
      if (attempt !== sessionAttempt.current || !sessionActiveRef.current) return;

      const ownerName = userProfile?.ownerName || '';
      const lastName = userProfile?.lastName || ownerName.trim().split(' ').pop() || '';

      const dynamicVariables: Record<string, string | number | boolean> = {
        suite_id: suiteId || '',
        user_id: userId || '',
        salutation: userProfile?.salutation || (lastName ? 'Mr.' : ''),
        last_name: lastName,
        owner_name: ownerName,
        business_name: userProfile?.businessName || '',
        industry: userProfile?.industry || '',
        time_of_day: getTimeOfDay(),
        current_date: new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
        // Defense-in-depth default for tool-required vars (Pass D fix 2026-05-12).
        // Tiffany Front Desk tools declare `called_number` as required; this
        // satisfies the EL precondition even when the server enrichment is
        // unavailable. Server payload (serverVars) overrides if present.
        called_number: '',
        ...serverVars,
      };

      await conversation.startSession({
        signedUrl: signed_url,
        dynamicVariables,
        ...(userId ? { userId } : {}),
        // No TTS/agent overrides — server-side agent config controls voice settings.
        // Passing stability/similarityBoost causes "Override for field not allowed by config" disconnect.
      });

      devLog(`[ElevenLabsAgent] Session started for agent "${agent}"`);
    } catch (err) {
      if (attempt !== sessionAttempt.current) return;
      releaseOwnership();
      pendingContext.current = null;
      pendingMessages.current = [];
      sessionActiveRef.current = false;
      setIsSessionActiveState(false);
      if (err instanceof AgentSessionHttpError && (err.status === 401 || err.status === 403)) {
        authBlockedUntilRef.current = Date.now() + AUTH_COOLDOWN_MS;
      }
      const error = err instanceof Error ? err : new Error(String(err));
      handleError(error);
      throw error;
    }
  }, [agent, suiteId, userId, userProfile, conversation, rawConversation, releaseOwnership, sdkEndSession, updateStatus, handleError]);

  // Keep ref in sync for reconnect callback (avoids stale closure in onDisconnect)
  startSessionRef.current = startSession;

  const endSession = useCallback(async () => {
    // Stop an owned stream or pending connection, including during teardown.
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    reconnectAttemptsRef.current = 0;
    sessionAttempt.current++;
    sessionActiveRef.current = false;
    connectedRef.current = false;
    manuallyMuted.current = false;
    pendingContext.current = null;
    pendingMessages.current = [];
    try {
      if (releaseOwnership()) sdkEndSession();
      setIsSessionActiveState(false);
      updateStatus('idle');
      Sentry.addBreadcrumb({ category: 'voice', message: 'ElevenLabs session ended', level: 'info', data: { agent } });
      devLog(`[ElevenLabsAgent] Session ended for agent "${agent}"`);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      devError('[ElevenLabsAgent] Error ending session:', error.message);
      sessionActiveRef.current = false;
      setIsSessionActiveState(false);
      updateStatus('idle');
    }
  }, [agent, releaseOwnership, sdkEndSession, updateStatus]);

  const sendTextMessage = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !sessionActiveRef.current) return;
    if (isConnected) sdkSendMessage(trimmed);
    else pendingMessages.current.push(trimmed);
  }, [sdkSendMessage, isConnected]);

  // v1.0: Send background context to agent (not shown to user)
  const sendContextualUpdate = useCallback((text: string) => {
    if (!sessionActiveRef.current) return;
    if (isConnected) sdkSendContext(text);
    else pendingContext.current = text;
  }, [sdkSendContext, isConnected]);

  useEffect(() => {
    if (!isConnected) return;
    const context = pendingContext.current;
    const messages = pendingMessages.current;
    pendingContext.current = null;
    pendingMessages.current = [];
    if (context) sdkSendContext(context);
    messages.forEach(message => sdkSendMessage(message));
  }, [isConnected, sdkSendContext, sdkSendMessage]);

  const setMuted = useCallback((muted: boolean) => {
    manuallyMuted.current = muted;
    if (isConnected) sdkSetMuted(muted || (typeof document !== 'undefined' && document.hidden));
  }, [isConnected, sdkSetMuted]);

  // Mute mic when tab is hidden, unmute when visible (prevents background capture)
  useEffect(() => {
    if (typeof document === 'undefined' || !isConnected) return;
    const handleVisibility = () => {
      if (!sessionActiveRef.current) return;
      sdkSetMuted(document.hidden || manuallyMuted.current);
    };
    handleVisibility();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isConnected, sdkSetMuted]);

  // The SDK's action is stable. Its aggregate conversation object changes on every render.
  useEffect(() => {
    return () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      sessionAttempt.current++;
      sessionActiveRef.current = false;
      connectedRef.current = false;
      if (releaseOwnership()) sdkEndSession();
    };
  }, [releaseOwnership, sdkEndSession]);

  return {
    status: voiceStatus,
    startSession,
    endSession,
    isMuted: conversation.isMuted,
    setMuted,
    getInputVolume: conversation.getInputVolume,
    transcript,
    lastResponse,
    sendTextMessage,
    sendContextualUpdate,
    isSessionActive: isSessionActiveState,
    isSpeaking: conversation.isSpeaking,
    isListening: conversation.isListening,
    canSendFeedback: conversation.canSendFeedback,
    sendFeedback: conversation.sendFeedback,
  };
}
