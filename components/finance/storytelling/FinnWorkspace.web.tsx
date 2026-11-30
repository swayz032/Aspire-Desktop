import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  X,
  CircleDot,
  CircleAlert,
  CircleCheck,
  FileText,
  UsersRound,
  BookOpen,
  Landmark,
  Workflow,
} from "lucide-react";
import {
  activityForTab,
  activityPresentation,
  matchesStory,
  type ActivityItem,
  type FinanceWorkspaceSources,
} from "./financeWorkspaceData";
import type { FinanceStoryId } from "./financeStoryData";
import { financeTeamPortrait } from "./financeTeamPortraits";
const participantName = (raw: string) => financeTeamPortrait(raw)?.name || raw;
function TeamPictures({ agents }: { agents: string[] }) {
  const portraits = agents
    .map(financeTeamPortrait)
    .filter((p): p is NonNullable<typeof p> => p !== null);
  return (
    <span
      className="finance-team-pictures"
      aria-label={`Recorded participants: ${agents.map(participantName).join(", ")}`}
    >
      {portraits.slice(0, 3).map((p) => (
        <img
          key={p.id}
          src={p.src}
          width={30}
          height={30}
          alt={p.name}
          title={p.name}
          loading="lazy"
          decoding="async"
        />
      ))}
    </span>
  );
}
const taskIcon = (state: string, size = 18) => {
  const Icon =
    state === "completed"
      ? CircleCheck
      : state === "attention"
        ? CircleAlert
        : CircleDot;
  return <Icon size={size} aria-hidden="true" />;
};
const tabs = [
  { id: "progress", name: "Active", short: "Active", Icon: CircleDot },
  {
    id: "attention",
    name: "Needs Attention",
    short: "Attention",
    Icon: CircleAlert,
  },
  { id: "completed", name: "Completed", short: "Completed", Icon: CircleCheck },
] as const;
type WorkspaceTab = (typeof tabs)[number]["id"];
export function FinnWorkspace({
  sources,
  story,
  onNavigate,
  onPreviewChange,
  proactiveStatus,
}: {
  sources: FinanceWorkspaceSources;
  story: FinanceStoryId | null;
  onNavigate: (route: string) => void;
  onPreviewChange?: (preview: boolean) => void;
  proactiveStatus?: React.ReactNode;
}) {
  const [tab, setTab] = useState<WorkspaceTab>("completed"),
    [opened, setOpened] = useState<string | null>(null),
    [visible, setVisible] = useState(12);
  const dialog = useRef<HTMLDialogElement>(null);
  const filtered = activityForTab(sources.activity, tab).sort(
    (a, b) => Number(matchesStory(b, story)) - Number(matchesStory(a, story)),
  );
  const selectedCache = useRef<ActivityItem | null>(null);
  const currentSelection = sources.activity.find(
    (item) => `${item.source}:${item.id}` === opened,
  );
  if (currentSelection) selectedCache.current = currentSelection;
  const selected =
    currentSelection ||
    (opened &&
    selectedCache.current &&
    `${selectedCache.current.source}:${selectedCache.current.id}` === opened
      ? selectedCache.current
      : null);

  useEffect(() => {
    if (opened && dialog.current && !dialog.current.open)
      dialog.current.showModal();
    else if (!opened) dialog.current?.close();
  }, [opened]);
  const isPreview = sources.mode === "preview";
  const reliable = !sources.loading && !sources.activityError;
  const choose = (id: WorkspaceTab) => {
    setTab(id);
    setVisible(12);
  };
  return (
    <section
      className="finn-workspace finance-compact-workspace"
      aria-label="Finn Workspace"
      aria-describedby={
        isPreview ? "finance-workspace-preview-label" : undefined
      }
      data-mode={isPreview ? "preview" : "live"}
    >
      <header className="finance-workspace-heading">
        <div className="finance-ops-heading">
          <img
            className="finance-workspace-portrait"
            src="/finance-workspace/team/finn-centered-96.webp"
            width={36}
            height={36}
            alt="Finn"
          />
          <h2 title={isPreview ? "Sample task preview" : undefined}>
            Finn Workspace
          </h2>
        </div>
        {proactiveStatus}
      </header>
      {isPreview && (
        <span id="finance-workspace-preview-label" className="finance-sr-only">
          Sample task preview. These tasks are fictional and have not been
          performed.
        </span>
      )}
      <div
        className="finance-work-tabs"
        role="tablist"
        aria-label="Work status"
      >
        {tabs.map(({ id, name, short, Icon }, index) => (
          <button
            key={id}
            id={`work-tab-${id}`}
            aria-label={name}
            role="tab"
            aria-controls="finance-work-items"
            aria-selected={tab === id}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => choose(id)}
            onKeyDown={(e) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
                return;
              e.preventDefault();
              const next =
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? 2
                    : (index + (e.key === "ArrowRight" ? 1 : 2)) % 3;
              choose(tabs[next].id);
              document.getElementById(`work-tab-${tabs[next].id}`)?.focus();
            }}
          >
            <Icon size={16} aria-hidden="true" />
            <span className="finance-task-tab-name">{short}</span>
            <span className="finance-task-tab-count">
              {reliable
                ? activityForTab(sources.activity, id).length
                : "\u2014"}
            </span>
          </button>
        ))}
      </div>
      <div
        id="finance-work-items"
        role="tabpanel"
        aria-labelledby={`work-tab-${tab}`}
        aria-busy={sources.loading}
        className="finance-work-items"
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.scrollHeight - el.scrollTop - el.clientHeight < 100)
            setVisible((n) => Math.min(filtered.length, n + 12));
        }}
      >
        {sources.loading ? (
          <div className="finance-ops-empty">
            {taskIcon("active", 28)}
            <p>Checking your team's work...</p>
          </div>
        ) : sources.activityError && sources.activity.length === 0 ? (
          <div className="finance-ops-empty" role="status">
            {taskIcon("attention", 28)}
            <p>{sources.activityError}</p>
          </div>
        ) : !filtered.length ? (
          <div className="finance-ops-empty">
            {taskIcon(
              tab === "completed"
                ? "completed"
                : tab === "attention"
                  ? "attention"
                  : "active",
              56,
            )}
            <p>
              {
                {
                  completed: "No completed work in the recent history.",
                  progress: "No work reported as running.",
                  attention: "No recent review requests.",
                  all: "Your team's work will appear here.",
                }[tab]
              }
            </p>
          </div>
        ) : null}
        {!sources.loading &&
          filtered.slice(0, visible).map((item) => {
            const presentation = activityPresentation(item);
            const DomainIcon = /invoice|payment/.test(item.type)
              ? FileText
              : /payroll|employee/.test(item.type)
                ? UsersRound
                : /book|reconcil/.test(item.type)
                  ? BookOpen
                  : /tax/.test(item.type)
                    ? Landmark
                    : Workflow;
            return (
              <article
                key={`${item.source}:${item.id}`}
                className="finance-work-item"
                data-status={item.status}
              >
                <button
                  className="finance-ops-row"
                  aria-label="View details"
                  aria-haspopup="dialog"
                  onClick={() => setOpened(`${item.source}:${item.id}`)}
                >
                  {item.agents.some(
                    (agent) => financeTeamPortrait(agent) !== null,
                  ) ? (
                    <TeamPictures agents={item.agents} />
                  ) : (
                    <span className="finance-work-icon">
                      <DomainIcon size={19} aria-hidden="true" />
                    </span>
                  )}
                  <span className="finance-ops-row-copy">
                    <strong>{presentation.title}</strong>
                    <span>
                      {item.agents.length > 0
                        ? `${item.agents.map(participantName).join(" + ")} / `
                        : ""}
                      {presentation.status}
                      {item.createdAt
                        ? ` / ${new Date(item.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
                        : ""}
                    </span>
                  </span>
                  <ArrowUpRight size={17} />
                </button>
              </article>
            );
          })}
      </div>
      {!isPreview &&
        !sources.loading &&
        sources.activity.length === 0 &&
        onPreviewChange && (
          <button
            type="button"
            className="finance-preview-link"
            onClick={() => onPreviewChange(true)}
          >
            Preview example tasks <ArrowUpRight size={15} />
          </button>
        )}
      {typeof document !== "undefined" &&
        createPortal(
          <dialog
            ref={dialog}
            className="finance-task-dialog"
            aria-labelledby="finance-task-title"
            onCancel={() => setOpened(null)}
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpened(null);
            }}
          >
            {selected && (
              <>
                <header>
                  <span>Work details</span>
                  <button
                    aria-label="Close work details"
                    onClick={() => setOpened(null)}
                  >
                    <X size={20} />
                  </button>
                </header>
                <h2 id="finance-task-title">
                  {activityPresentation(selected).title}
                </h2>
                {selected.demo && (
                  <p className="finance-dialog-preview-label">
                    Fictional preview. This work has not been performed.
                  </p>
                )}
                <span className="finance-dialog-status">
                  {activityPresentation(selected).status}
                </span>
                <p>
                  {selected.description ||
                    activityPresentation(selected).description}
                </p>
                {selected.agents.length > 0 && (
                  <div className="finance-dialog-team">
                    <TeamPictures agents={selected.agents} />
                    <p>{selected.agents.map(participantName).join(" + ")}</p>
                  </div>
                )}
                {selected.createdAt && (
                  <time dateTime={selected.createdAt}>
                    {new Date(selected.createdAt).toLocaleString()}
                  </time>
                )}
                {selected.demoSteps && (
                  <ol className="finance-preview-steps">
                    {selected.demoSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                )}
                {selected.demo ? (
                  <p className="finance-preview-readonly">
                    Read-only preview. Nothing can be sent, approved, paid, or
                    changed here.
                  </p>
                ) : (
                  <div className="finance-task-actions">
                    {selected.artifactUrl && (
                      <a
                        href={selected.artifactUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open recorded output <ArrowUpRight size={16} />
                      </a>
                    )}
                    <button
                      onClick={() => {
                        dialog.current?.close();
                        setOpened(null);
                        onNavigate(
                          selected.source === "approval"
                            ? "/session/authority"
                            : "/receipts",
                        );
                      }}
                    >
                      {selected.source === "approval"
                        ? "Review decision"
                        : "Open receipt history"}
                      <ArrowUpRight size={16} />
                    </button>
                  </div>
                )}
                {!selected.demo && (
                  <details>
                    <summary>Technical details</summary>
                    <p>{selected.title}</p>
                    <p>
                      Source: {selected.source} / {selected.recordedStatus}
                    </p>
                    <p>Record: {selected.id}</p>
                    {selected.evidenceIds &&
                      selected.evidenceIds.length > 1 && (
                        <p>
                          Supporting receipts: {selected.evidenceIds.join(", ")}
                        </p>
                      )}
                    {!selected.agents.length && (
                      <p>Responsible agent was not specified.</p>
                    )}
                  </details>
                )}
              </>
            )}
          </dialog>,
          document.body,
        )}
    </section>
  );
}
