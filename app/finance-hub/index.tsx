import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { View } from "react-native";
import { useRouter, useLocalSearchParams, type Href } from "expo-router";
import { AuthorityQueueDrawer } from "@/components/AuthorityQueueDrawer";
import { FinanceHubShell } from "@/components/finance/FinanceHubShell";
import { PageErrorBoundary } from "@/components/PageErrorBoundary";
import { FinnChatModal } from "@/components/finance/FinnChatModal";
import { FinnDeskOverlay } from "@/components/finance/FinnDeskOverlay";
import FinanceStoryExperience from "@/components/finance/storytelling/FinanceStoryExperience";
import {
  FINANCE_STAGES,
  normalizeFinanceSnapshot,
  buildFinnStoryContext,
  type FinanceStageId,
  type FinanceStoryId,
  type FinanceSnapshot,
} from "@/components/finance/storytelling/financeStoryData";
import { useSupabase, useTenant } from "@/providers";
import { useAuthFetch } from "@/lib/authenticatedFetch";
import { isLocalSyntheticAuthBypass } from "@/lib/supabaseRuntime";
import { useVoice } from "@/hooks/useVoice";
import { trackInteraction } from "@/lib/interactionTelemetry";

import { useFinanceWorkspaceSources } from "@/components/finance/storytelling/useFinanceWorkspaceSources";
import { isProactiveLabHost, useProactiveReview } from "@/components/proactive/ProactiveProvider";
import { financeVoiceContext } from "@/components/proactive/ReviewPresentation";
import { FINANCE_STORIES } from "@/components/finance/storytelling/financeStoryData";

function FinanceHubContent() {
  const { sources } = useFinanceWorkspaceSources();
  const router = useRouter();
  const {workspacePreview:previewParam, reviewStory, askFinn}=useLocalSearchParams<{workspacePreview?:string; reviewStory?:string; askFinn?:string}>();
  const workspacePreview=previewParam==="1";
  const { authenticatedFetch } = useAuthFetch();
  const { suiteId, session } = useSupabase();
  const { tenant } = useTenant();
  const proactive = useProactiveReview();
  const { registerFinnVoice, setFinanceVideo } = proactive;
  const [stage, setStage] = useState<FinanceStageId>("money");
  const [story, setStory] = useState<FinanceStoryId | null>(null);
  const [snapshot, setSnapshot] = useState<FinanceSnapshot | null>(null);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [showChat, setShowChat] = useState(false),
    [chatDraft, setChatDraft] = useState("");
  const [showVideo, setShowVideo] = useState(false);
  const [briefingVoice, setBriefingVoice] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);
  const readyBriefing = proactive.state?.task.status === 'ready' ? proactive.state.task.briefing : null;
  const screenContext = useMemo(
    () => [
      buildFinnStoryContext(stage, story, snapshot),
      workspacePreview ? "Finance Hub is displaying fictional sample figures. They do not authorize any work." : "",
      readyBriefing && (workspacePreview || proactive.showingBriefing || briefingVoice) ? financeVoiceContext(readyBriefing) : "",
    ].filter(Boolean).join(" "),
    [stage, story, snapshot, workspacePreview, readyBriefing, proactive.showingBriefing, briefingVoice],
  );
  const finnVoice = useVoice({
    agent: "finn",
    screenContext,
    suiteId: suiteId ?? undefined,
    accessToken: session?.access_token,
    userProfile: tenant
      ? {
          ownerName: tenant.ownerName,
          businessName: tenant.businessName,
          industry: tenant.industry ?? undefined,
          teamSize: tenant.teamSize ?? undefined,
        }
      : undefined,
    onError: () =>
      setVoiceError("Finn voice could not connect. Retry voice or use chat."),
  });
  const fetchData = useCallback(async () => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setError(null);
    setSnapshot(null);
    if (isLocalSyntheticAuthBypass()) {
      setLoading(false);
      setError(
        "Local preview: financial sources are unavailable. No demo balances are shown.",
      );
      return;
    }
    try {
      const response = await authenticatedFetch("/api/finance/snapshot", {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("source_unavailable");
      const data = normalizeFinanceSnapshot(await response.json());
      if (!data) throw new Error("invalid_snapshot");
      if (controller.signal.aborted) return;
      setSnapshot(data);
      if (!data.connected || !data.generatedAt)
        setError(
          "Connect and sync your financial sources to see verified figures.",
        );
    } catch {
      if (!controller.signal.aborted)
        setError(
          "Financial sources could not be loaded. Review connections or retry.",
        );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [authenticatedFetch]);
  useEffect(() => {
    void fetchData();
    return () => activeRequest.current?.abort();
  }, [fetchData]);
  useEffect(() => {
    const selectedStory = FINANCE_STORIES.find(item => item.id === reviewStory);
    if (workspacePreview && selectedStory) {
      setStage(selectedStory.stage);
      setStory(selectedStory.id);
    }
  }, [reviewStory, workspacePreview]);
  useEffect(() => {
    if (askFinn === "1") {
      setChatDraft("What should I watch for in cash this week?");
      setShowChat(true);
    }
  }, [askFinn]);
  const voice = async (forBriefing = false) => {
    setVoiceError(null);
    trackInteraction("mic_toggle", "finn-voice-pill", {
      agent: "finn",
      active: !finnVoice.isActive,
    });
    if (finnVoice.isActive) {
      finnVoice.endSession();
      setBriefingVoice(false);
      return;
    }
    setBriefingVoice(forBriefing);
    try {
      await finnVoice.startSession();
    } catch {
      setVoiceError("Finn voice could not connect. Retry voice or use chat.");
    }
  };
  const chat = (prompt?: string) => {
    setChatDraft(prompt ?? "");
    setShowChat(true);
    trackInteraction("agent_connect", "finn-chat-pill", {
      agent: "finn",
      mode: "chat",
    });
  };
  const latestVoice = useRef(voice);
  latestVoice.current = voice;
  const voiceControls = useRef(finnVoice);
  voiceControls.current = finnVoice;
  useEffect(() => registerFinnVoice({
    toggle: forBriefing => void latestVoice.current(forBriefing),
    end: () => { voiceControls.current.endSession(); setBriefingVoice(false); },
    mute: muted => voiceControls.current.setMuted(muted),
    getMicLevel: finnVoice.getInputVolume,
    active: finnVoice.isActive, status: finnVoice.status, error: voiceError,
  }), [registerFinnVoice, finnVoice.isActive, finnVoice.status, finnVoice.getInputVolume, voiceError]);
  useEffect(() => {
    setFinanceVideo(showVideo);
    return () => setFinanceVideo(false);
  }, [setFinanceVideo, showVideo]);
  return (
    <>
      <FinanceHubShell>
        <View testID="smoke-finance-hub-root">
          <FinanceStoryExperience
            workspacePreview={workspacePreview}
            onPreviewReady={proactive.onFinanceReady}
            callTest={isProactiveLabHost() && session ? { onClick: proactive.testIncomingCall } : undefined}
            proactiveStatus={proactive.state?.task.status === 'analyzing'
              ? <span className="finance-review-progress" role="status">Finn is reviewing your finances</span>
              : undefined}
            onWorkspacePreviewChange={preview=>router.replace((preview?"/finance-hub?workspacePreview=1":"/finance-hub") as Href)}
            activityScope={suiteId??"unauthenticated"}
            sources={sources}
            stage={stage}
            story={story}
            snapshot={snapshot}
            loading={loading}
            error={error}
            voiceError={voiceError}
            voiceActive={finnVoice.isActive}
            onStageChange={setStage}
            onStoryChange={setStory}
            onVoice={() => void voice()}
            onVideo={() => {
              setShowVideo(true);
              trackInteraction("agent_connect", "finn-video-pill", {
                agent: "finn",
                mode: "video",
              });
            }}
            onChat={chat}
            onRetry={() => void fetchData()}
            onNavigate={(route) => router.push(route as Href)}
          />
        </View>
      </FinanceHubShell>
      <AuthorityQueueDrawer
        title="Finance Authority Queue"
        accentColor={FINANCE_STAGES.find((chapter) => chapter.id === stage)?.color}
      />
      <FinnChatModal
        visible={showChat}
        onClose={() => setShowChat(false)}
        initialDraft={chatDraft}
        screenContext={screenContext}
      />
      {showVideo && (
        <FinnDeskOverlay
          visible={showVideo}
          onClose={() => setShowVideo(false)}
          initialTab="video"
        />
      )}
    </>
  );
}
export default function FinanceHubIndex() {
  return (
    <PageErrorBoundary pageName="finance-hub">
      <FinanceHubContent />
    </PageErrorBoundary>
  );
}
