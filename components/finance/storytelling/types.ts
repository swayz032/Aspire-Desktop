import type { ReactNode } from "react";
import type { FinnFinancePreview } from "../../../lib/proactive/financeAnalysis";
import type { FinanceWorkspaceSources } from "./financeWorkspaceData";
import type {
  FinanceSnapshot,
  FinanceStageId,
  FinanceStoryId,
} from "./financeStoryData";
export interface FinanceStoryExperienceProps {
  activityScope?: string;
  workspacePreview?: boolean;
  onWorkspacePreviewChange?: (preview: boolean) => void;
  onPreviewReady?: (preview: FinnFinancePreview) => void;
  callTest?: { onClick?: () => void };
  proactiveStatus?: ReactNode;
  sources?: FinanceWorkspaceSources;
  stage: FinanceStageId;
  story: FinanceStoryId | null;
  snapshot: FinanceSnapshot | null;
  loading: boolean;
  error: string | null;
  voiceActive: boolean;
  voiceError: string | null;
  onStageChange: (stage: FinanceStageId) => void;
  onStoryChange: (story: FinanceStoryId | null) => void;
  onVoice: () => void;
  onVideo: () => void;
  onChat: (prompt?: string) => void;
  onRetry: () => void;
  onNavigate: (route: string) => void;
}
