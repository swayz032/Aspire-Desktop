/** Browser test fixture renders the actual production shell and Overview components.
 * Only authentication, router and communication boundaries are test doubles. */
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { FinanceHubShell } from "@/components/finance/FinanceHubShell";
import FinanceStoryExperience from "@/components/finance/storytelling/FinanceStoryExperience.web";
import {
  normalizeFinanceSnapshot,
  type FinanceStageId,
  type FinanceStoryId,
} from "@/components/finance/storytelling/financeStoryData";

function Fixture() {
  const [stage, setStage] = useState<FinanceStageId>("money"),
    [story, setStory] = useState<FinanceStoryId | null>(null),
    [voice, setVoice] = useState(false),
    [chat, setChat] = useState<string | null>(null),
    [video, setVideo] = useState(false);
  const [workspacePreview, setWorkspacePreview] = useState(() =>
    new URLSearchParams(location.search).has("task-preview"),
  );
  const sample = new URLSearchParams(location.search).has("fixture");
  const timestamp = new Date().toISOString();
  const snapshot = sample
    ? normalizeFinanceSnapshot({
        connected: true,
        demo: true,
        generatedAt: timestamp,
        chapters: {
          now: {
            cashAvailable: 125000,
            bankBalance: 100000,
            stripeAvailable: 25000,
            stripePending: 9000,
          },
          next: { expectedInflows7d: 50000, expectedOutflows7d: 30000 },
          month: { revenue: 200000, expenses: 120000, period: "Test month" },
          reconcile: { mismatchCount: 2 },
        },
        provenance: Object.fromEntries(
          [
            "cash_available",
            "expected_inflows",
            "expected_outflows",
            "revenue",
            "expenses",
            "reconciliation",
          ].map((k) => [k, { source: ["stripe"], lastSyncAt: timestamp }]),
        ),
        staleness: { stripe: { status: "fresh" } },
      })
    : null;
  return (
    <div style={{ height: "100dvh", display: "flex", flexDirection: "column" }}>
      <FinanceHubShell>
        <FinanceStoryExperience
          sources={{
            activity: sample
              ? [
                  {
                    id: "test-complete",
                    title: "Demo invoice follow-up receipt",
                    description: "Explicit test fixture result",
                    type: "invoice",
                    status: "completed",
                    recordedStatus: "SUCCEEDED",
                    createdAt: timestamp,
                    agents: ["finn", "eli"],
                    source: "receipt",
                    artifactUrl: null,
                  },
                  {
                    id: "test-running",
                    title: "Demo bookkeeping run",
                    description: "Explicit test fixture execution",
                    type: "books",
                    status: "running",
                    recordedStatus: "RUNNING",
                    createdAt: timestamp,
                    agents: ["finn"],
                    source: "receipt",
                    artifactUrl: null,
                  },
                  {
                    id: "test-approval",
                    title: "Demo payroll decision",
                    description: "Explicit test fixture approval",
                    type: "payroll",
                    status: "attention",
                    recordedStatus: "PENDING",
                    createdAt: timestamp,
                    agents: [],
                    source: "approval",
                    artifactUrl: null,
                  },
                  {
                    id: "test-queued",
                    title: "Demo financial sync queued",
                    description: "Explicit queued test fixture",
                    type: "sync",
                    status: "queued",
                    recordedStatus: "PENDING",
                    createdAt: timestamp,
                    agents: [],
                    source: "receipt",
                    artifactUrl: null,
                  },
                ]
              : [],
            events: sample
              ? [
                  {
                    id: "demo-event",
                    type: "payment_succeeded",
                    provider: "stripe",
                    occurredAt: timestamp,
                    amount: 50000,
                    currency: "USD",
                    status: "recorded",
                    dueAt: timestamp,
                  },
                ]
              : [],
            loading: false,
            activityError: sample ? null : "Test activity unavailable",
            timelineError: sample ? null : "Test timeline unavailable",
            truncated: false,
          }}
          workspacePreview={workspacePreview}
          onWorkspacePreviewChange={setWorkspacePreview}
          onPreviewReady={(preview) => {
            const fixture = document.documentElement.dataset;
            fixture.financePreviewReady = preview.id;
            fixture.financePreviewReadyCount = String(Number(fixture.financePreviewReadyCount ?? 0) + 1);
          }}
          stage={stage}
          story={story}
          snapshot={snapshot}
          loading={false}
          error={
            sample
              ? null
              : "Financial sources are unavailable in this isolated browser test."
          }
          voiceActive={voice}
          voiceError={null}
          onStageChange={setStage}
          onStoryChange={setStory}
          onVoice={() => setVoice((v) => !v)}
          onVideo={() => setVideo(true)}
          onChat={(prompt) => setChat(prompt ?? "Chat opened")}
          onRetry={() => {}}
          onNavigate={(route) => {
            document.documentElement.dataset.testRoute = route;
          }}
        />
        {chat && (
          <div role="dialog" aria-label="Test chat boundary">
            <textarea aria-label="Prepared request" defaultValue={chat} />
            <button onClick={() => setChat(null)}>Close test chat</button>
          </div>
        )}
        {video && (
          <div role="dialog" aria-label="Test video boundary">
            <button onClick={() => setVideo(false)}>Close test video</button>
          </div>
        )}
      </FinanceHubShell>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Fixture />);
