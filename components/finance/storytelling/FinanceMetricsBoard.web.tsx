import React, { useState } from "react";
import {
  Wallet,
  CalendarDays,
  FileText,
  TrendingUp,
  ArrowUpRight,
  SlidersHorizontal,
  ListChecks,
  ChartNoAxesCombined,
  Check,
  Clock3,
  CircleAlert,
} from "lucide-react";
import {
  buildIntelligenceModel,
  type BoardMetric,
} from "./financeIntelligenceModel";
import {
  FinanceBoardChart,
  FinanceBoardBreakdown,
  boardMoney,
} from "./FinanceBoardCharts.web";
import { FinancePlanningControls } from "./FinancePlanningControls.web";
import type { FinanceStory, FinanceSnapshot } from "./financeStoryData";
import type { FinanceWorkspaceSources } from "./financeWorkspaceData";
import { financeStoryPalette } from "./financeStoryTheme";
import { FINANCE_METRICS_CSS } from "./FinanceMetricsStyles";
const IconFor = {
  money: Wallet,
  records: FileText,
  calendar: CalendarDays,
  trend: TrendingUp,
};
function display(metric: BoardMetric) {
  return metric.value === null
    ? "\u2014"
    : typeof metric.value === "string"
      ? metric.value
      : metric.unit === "money"
        ? boardMoney(metric.value)
        : metric.unit === "percent"
          ? `${metric.value}%`
          : metric.value.toLocaleString();
}
export function FinanceMetricsBoard({
  story,
  snapshot,
  sources,
  error,
  loading,
  onRetry,
  onNavigate,
  children,
  preview = false,
  onPreviewChange,
  onBack,
}: {
  onBack: () => void;
  story: FinanceStory;
  snapshot: FinanceSnapshot | null;
  sources: FinanceWorkspaceSources;
  error: string | null;
  loading: boolean;
  onRetry: () => void;
  onNavigate: (route: string) => void;
  children: React.ReactNode;
  preview?: boolean;
  onPreviewChange?: (preview: boolean) => void;
}) {
  const model = buildIntelligenceModel(story.id, snapshot, sources, preview),
    [selected, setSelected] = useState<string | null>(null),
    [activeTab, setActiveTab] = useState("overview");
  const accent = financeStoryPalette(story.id)[0];
  const noLiveFigures =
      !preview && model.metrics.every((m) => m.value === null),
    actionId = `finance-actions-${story.id}`;
  return (
    <div
      className="finance-intelligence finance-metrics-board"
      data-intelligence-story={story.id}
      data-metrics-mode={preview ? "preview" : "live"}
      style={{ "--return-accent": accent, "--story-accent": accent, "--accent-ink": "#080c10" } as React.CSSProperties}
    >
      <style>{FINANCE_METRICS_CSS}</style>
      <header className="finance-board-heading">
        <div>
          <h2 tabIndex={-1} data-intelligence-heading>
            {story.title}
          </h2>
          <p>{story.description}</p>
        </div>
        <button
          className="finance-return-stories"
          type="button"
          onClick={onBack}
        >
          Back to Stories
        </button>
      </header>
      {noLiveFigures && (
        <div className="finance-board-connection" role="status">
          <span>
            {loading
              ? "Checking financial sources..."
              : "Connect a source to see your numbers."}
          </span>
          <div>
            <button onClick={onRetry}>Retry Sources</button>
            <button onClick={() => onNavigate("/finance-hub/connections")}>
              Review Connections
            </button>
            {onPreviewChange && (
              <button
                className="finance-board-preview-action"
                onClick={() => onPreviewChange(true)}
              >
                See sample figures <ArrowUpRight size={14} />
              </button>
            )}
          </div>
        </div>
      )}
      {(preview || snapshot?.demo) && (
        <span className="finance-board-demo-caption" role="note">Demo data</span>
      )}
      <div className="finance-primary-metrics">
        {model.metrics.map((metric) => {
          const Icon = IconFor[metric.icon];
          return (
            <article className="finance-board-card" key={metric.label}>
              <span className="finance-board-metric-label">
                <Icon size={16} />
                {metric.label}
              </span>
              <strong>{display(metric)}</strong>
              <small>
                {metric.value === null ? "Awaiting source" : metric.hint}
              </small>
            </article>
          );
        })}
      </div>
      <div className="finance-board-chart-grid">
        <section className="finance-board-card finance-story-switcher">
          <div className="finance-story-switcher-tabs" role="tablist" aria-label="Financial story views">
            {[
              { id: "overview", label: "Overview", Icon: ChartNoAxesCombined },
              { id: "details", label: "Details", Icon: FileText },
              ...(model.plan ? [{ id: "plan", label: "Plan", Icon: SlidersHorizontal }] : []),
              { id: "actions", label: "Next steps", Icon: ListChecks },
            ].map(({id, label, Icon}, index, tabs) => (
              <button key={id} id={`${actionId}-tab-${id}`} type="button" role="tab"
                aria-selected={activeTab === id} tabIndex={activeTab === id ? 0 : -1}
                aria-controls={`${actionId}-panel-${id}`} onClick={() => setActiveTab(id)}
                onKeyDown={(event) => {
                  let next = index;
                  if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
                  else if (event.key === "ArrowLeft") next = (index + tabs.length - 1) % tabs.length;
                  else if (event.key === "Home") next = 0;
                  else if (event.key === "End") next = tabs.length - 1;
                  else return;
                  event.preventDefault(); setActiveTab(tabs[next].id);
                  document.getElementById(`${actionId}-tab-${tabs[next].id}`)?.focus();
                }}><Icon size={16}/><span>{label}</span></button>
            ))}
          </div>
          <div role="tabpanel" id={`${actionId}-panel-overview`} aria-labelledby={`${actionId}-tab-overview`} hidden={activeTab !== "overview"}>
            <FinanceBoardChart key={`chart-${story.id}-${preview}`} model={model} />
          </div>
          <div role="tabpanel" id={`${actionId}-panel-details`} aria-labelledby={`${actionId}-tab-details`} hidden={activeTab !== "details"}>
      <div className="finance-board-bottom-grid">
        <section
          className="finance-board-card finance-board-items"
          aria-label={model.itemsTitle}
        >
          <header className="finance-chart-card-header">
            <h3>{model.itemsTitle}</h3>
            <img
              src={`/finance-metrics/${["week-ahead", "pay-team"].includes(story.id) ? "calendar" : "records"}-256.webp`}
              width={57}
              height={48}
              alt=""
            />
          </header>
          {model.items.length ? (
            model.items.slice(0, 4).map((item) => {
              const Status =
                item.status === "ready"
                  ? Check
                  : item.status === "review"
                    ? CircleAlert
                    : Clock3;
              return (
                <div key={item.id} className="finance-board-item">
                  <button
                    aria-expanded={selected === item.id}
                    onClick={() =>
                      setSelected(selected === item.id ? null : item.id)
                    }
                  >
                    <span className={`finance-board-item-icon ${item.status}`}>
                      <Status size={16} />
                    </span>
                    <span>
                      <strong>{item.label}</strong>
                      <small>{item.detail}</small>
                    </span>
                    <b>{item.value}</b>
                  </button>
                  {selected === item.id && (
                    <p>
                      {preview
                        ? "Sample item. Review the source workflow in the live application before taking action."
                        : "Open the existing source workspace to review this item and its permissions."}
                    </p>
                  )}
                </div>
              );
            })
          ) : (
            <div className="finance-board-items-placeholder">
              <FileText size={26} />
              <span>Source-backed items will appear here.</span>
            </div>
          )}
        </section>
      </div>
          </div>
          {model.plan && <div role="tabpanel" id={`${actionId}-panel-plan`} aria-labelledby={`${actionId}-tab-plan`} hidden={activeTab !== "plan"}>
      {model.plan && (
        <section className="finance-board-card finance-board-planning">
          <header className="finance-chart-card-header">
            <h3>
              {model.plan === "reserve"
                ? "Try your own reserve target"
                : "Compare your own purchase"}
            </h3>
            <span className="finance-board-small-tag">Your scenario</span>
          </header>
          <FinancePlanningControls
            key={story.id}
            growth={model.plan === "growth"}
          />
        </section>
      )}
          </div>}
          <div role="tabpanel" id={`${actionId}-panel-actions`} aria-labelledby={`${actionId}-tab-actions`} hidden={activeTab !== "actions"}>
            <div className="finance-board-actions" id={actionId}>{children}</div>
          </div>
        </section>
        <FinanceBoardBreakdown key={`breakdown-${story.id}-${preview}`} model={model} />
      </div>
    </div>
  );
}
