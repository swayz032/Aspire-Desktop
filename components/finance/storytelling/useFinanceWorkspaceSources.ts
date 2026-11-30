import { useCallback, useEffect, useRef, useState } from "react";
import { useSupabase } from "@/providers";
import { useAuthFetch } from "@/lib/authenticatedFetch";
import {
  EMPTY_WORKSPACE,
  normalizeActivity,
  mergeWorkActivity,
  normalizeEvents,
  type FinanceWorkspaceSources,
} from "./financeWorkspaceData";
export function useFinanceWorkspaceSources() {
  const { authenticatedFetch } = useAuthFetch();
  const { suiteId } = useSupabase();
  const sourceScope = useRef(suiteId);
  const [sources, setSources] =
    useState<FinanceWorkspaceSources>(EMPTY_WORKSPACE);
  const active = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setSources((previous) => ({
      ...previous,
      loading: previous.activity.length === 0,
    }));
    const [activity, timeline] = await Promise.allSettled([
      authenticatedFetch("/api/finance/activity", {
        signal: controller.signal,
      }).then(async (r) => {
        if (!r.ok) throw Error();
        return r.json();
      }),
      authenticatedFetch("/api/finance/timeline?range=30d&limit=100", {
        signal: controller.signal,
      }).then(async (r) => {
        if (!r.ok) throw Error();
        return r.json();
      }),
    ]);
    if (controller.signal.aborted) return;
    const a = activity.status === "fulfilled" ? activity.value : null,
      t = timeline.status === "fulfilled" ? timeline.value : null;
    setSources({
      activity: a
        ? mergeWorkActivity([
            ...normalizeActivity(a.tasks, "task"),
            ...normalizeActivity(a.receipts, "receipt"),
            ...normalizeActivity(a.approvals, "approval"),
          ])
        : [],
      events: normalizeEvents(t?.events),
      loading: false,
      activityError: !a
        ? "Work history is unavailable."
        : !a.receiptsAvailable || !a.approvalsAvailable || !a.tasksAvailable
          ? "Some work history sources are unavailable."
          : null,
      timelineError: !t ? "Financial event history is unavailable." : null,
      truncated:
        a?.truncated === true ||
        (typeof t?.total === "number" && t.total > 100),
    });
  }, [authenticatedFetch]);
  useEffect(() => {
    sourceScope.current = suiteId;
    setSources({ ...EMPTY_WORKSPACE, loading: true });
    void refresh();
    const timer = setInterval(() => {
      if (typeof document === "undefined" || !document.hidden) void refresh();
    }, 30000);
    return () => {
      clearInterval(timer);
      active.current?.abort();
    };
  }, [refresh, suiteId]);
  return {
    sources:
      sourceScope.current === suiteId
        ? sources
        : { ...EMPTY_WORKSPACE, loading: true },
    refresh,
  };
}
