import React, {
  useMemo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import storyAssets from "../../../assets/finance-story/manifest.json";
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  Coins,
  MessageCircle,
  Mic,
  Sprout,
  Video,
} from "lucide-react";
import {
  FINANCE_STAGES,
  FINANCE_STORIES,
  getStoryFacts,
  getFinnStageSummary,
  type FinanceSnapshot,
  type FinanceStageId,
  type FinanceStoryId,
  type FinanceStory,
  type StoryAction,
} from "./financeStoryData";
import { FINANCE_STORY_CSS } from "./FinanceStoryStyles";
import type { FinanceStoryExperienceProps } from "./types";

import { RotatingFinanceWorkspace } from "./RotatingFinanceWorkspace.web";
import { FinanceIntelligence } from "./FinanceIntelligence.web";
import { FinnWorkspace } from "./FinnWorkspace.web";
import { EMPTY_WORKSPACE } from "./financeWorkspaceData";
import { FINANCE_WORKSPACE_CSS } from "./FinanceWorkspaceStyles";
import { createFinnFinancePreview, type FinnFinancePreview } from "../../../lib/proactive/financeAnalysis";

const storyImages = new Map(storyAssets.assets.map((asset) => [asset.id, asset]));
const photoVersion = (id: string) => id === "taxes" ? "golden-hour-desk" : "20261117";
const photo = (id: string, width = 1280) =>
  `/finance-story/${id}-${width}.webp?v=${photoVersion(id)}`;
const srcset = (id: string) =>
  storyImages.get(id)?.derivatives
    .map((asset) => `${asset.file}?v=${photoVersion(id)} ${asset.width}w`)
    .join(", ");
function formatDate(value: string | null) {
  if (!value) return "Source date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Source date unavailable"
    : date.toLocaleString();
}

const stageIcons = { money: Coins, attention: CircleAlert, future: Sprout };

export function FinanceStageNavigation({
  active,
  onSelect,
}: {
  active: FinanceStageId;
  onSelect: (id: FinanceStageId) => void;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  return (
    <nav className="finance-stage-pills" aria-label="Financial chapters">
      {FINANCE_STAGES.map((s, i) => {
        const Icon = stageIcons[s.id];
        return <button
          ref={(el) => {
            refs.current[i] = el;
          }}
          key={s.id}
          type="button"
          className="finance-stage-pill"
          aria-pressed={active === s.id}
          onClick={() => onSelect(s.id)}
          onKeyDown={(e) => {
            if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key))
              return;
            e.preventDefault();
            const n =
              e.key === "Home"
                ? 0
                : e.key === "End"
                  ? 2
                  : (i + (e.key === "ArrowRight" ? 1 : 2)) % 3;
            onSelect(FINANCE_STAGES[n].id);
            refs.current[n]?.focus({ preventScroll: true });
          }}
        >
          <Icon size={17} aria-hidden="true" />
          {s.label}
        </button>;
      })}
    </nav>
  );
}

export function FinanceStageHero({
  active,
  onSelect,
}: {
  active: FinanceStageId;
  onSelect: (id: FinanceStageId) => void;
}) {
  const stage = FINANCE_STAGES.find((s) => s.id === active)!;
  const [visited, setVisited] = useState<FinanceStageId[]>([active]);
  const [loaded, setLoaded] = useState<FinanceStageId[]>([]);
  const [displayed, setDisplayed] = useState<FinanceStageId>(active);
  useEffect(() => {
    if (loaded.includes(active)) setDisplayed(active);
  }, [active, loaded]);
  useEffect(() => {
    setVisited((prev) => (prev.includes(active) ? prev : [...prev, active]));
  }, [active]);
  const images = FINANCE_STAGES.filter(
    (s) => s.id === active || visited.includes(s.id),
  );
  return (
    <section
      className="finance-stage-hero"
      aria-label={stage.label}
      aria-roledescription="carousel"
    >
      {images.map((s) => (
        <img
          key={s.id}
          className="finance-stage-photo"
          data-active={s.id === displayed}
          onLoad={() =>
            setLoaded((prev) => (prev.includes(s.id) ? prev : [...prev, s.id]))
          }
          src={photo(s.image)}
          srcSet={srcset(s.image)}
          sizes="(max-width: 800px) 100vw, 75vw"
          alt=""
          width={1672}
          height={941}
          loading="eager"
          fetchPriority={s.id === active ? "high" : "low"}
          decoding="async"
        />
      ))}
      <div className="finance-stage-copy">
        <span className="finance-stage-label">{stage.label}</span>
        <span className="finance-stage-line" aria-hidden="true" />
        <div key={active} className="finance-stage-refresh">
          <h1>{stage.question}</h1>
          <p>{stage.description}</p>
        </div>
        <FinanceStageNavigation active={active} onSelect={onSelect} />
      </div>
    </section>
  );
}

export function FinnFinancePanel({
  callTest,
  stage,
  voiceActive,
  voiceError,
  onVoice,
  onVideo,
  onChat,
  snapshot,
  story,
  loading,
}: Pick<
  FinanceStoryExperienceProps,
  | "callTest"
  | "stage"
  | "voiceActive"
  | "voiceError"
  | "onVoice"
  | "onVideo"
  | "onChat"
  | "snapshot"
  | "story"
  | "loading"
>) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (!video.current) return;
      if (media.matches || document.hidden) video.current.pause();
      else video.current.play().catch(() => {});
    };
    sync();
    media.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      media.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return (
    <aside
      className="finance-finn-panel"
      data-context={stage}
      aria-label="Finn Financial Intelligence"
    >
      <div className="finance-finn-identity">
        <div className="finance-finn-orb">
          <video
            ref={video}
            src="/finn-3d-object.mp4"
            poster="/finance-story/finn-poster.jpg"
            muted
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
          />
        </div>
        <div>
          <h2>Finn</h2>
          <p>Finance Assistant</p>
        </div>
      </div>
      <details className="finance-finn-context">
        <summary>Financial context</summary>
        <p className="finance-finn-note">
          {story
            ? `Exploring ${FINANCE_STORIES.find((s) => s.id === story)?.title}. ${getStoryFacts(story, snapshot).notes[0] || "Review source coverage before deciding."}`
            : getFinnStageSummary(stage, snapshot, loading)}
        </p>
        {callTest && <button type="button" className="finance-context-test" disabled={!callTest.onClick} onClick={event => {
          event.currentTarget.closest('details')?.removeAttribute('open');
          callTest.onClick?.();
        }}>Test incoming call</button>}
      </details>
      <div className="finance-finn-actions">
        <button
          type="button"
          onClick={onVoice}
          aria-label={voiceActive ? "End voice session" : "Voice with Finn"}
          aria-pressed={voiceActive}
        >
          <Mic size={21} />
          <span>{voiceActive ? "End" : "Voice"}</span>
        </button>
        <button type="button" onClick={onVideo} aria-label="Video with Finn">
          <Video size={21} />
          <span>Video</span>
        </button>
        <button
          type="button"
          onClick={() => onChat()}
          aria-label="Chat with Finn"
        >
          <MessageCircle size={21} />
          <span>Chat</span>
        </button>
      </div>
      {voiceError && (
        <p className="finance-finn-note" role="alert">
          {voiceError}
        </p>
      )}
    </aside>
  );
}

export function FinanceStoryCard({
  story,
  onOpen,
}: {
  story: FinanceStory;
  onOpen: (id: FinanceStoryId) => void;
}) {
  return (
    <button
      type="button"
      className="finance-story-card"
      data-stage={story.stage}
      data-story={story.id}
      onClick={() => onOpen(story.id)}
    >
      <img
        src={photo(story.image, 640)}
        srcSet={srcset(story.image)}
        sizes="(max-width:520px) 85vw, (max-width:800px) 48vw, 34vw"
        alt=""
        loading="lazy"
        decoding="async"
        width={storyImages.get(story.image)?.width}
        height={storyImages.get(story.image)?.height}
        style={{ objectPosition: story.position }}
      />
      <div className="finance-story-caption">
        <div className="finance-story-text">
          <h3>{story.title}</h3>
          <p>{story.description}</p>
        </div>
        <span className="finance-story-arrow" aria-hidden="true">
          <ArrowRight size={20} />
        </span>
      </div>
    </button>
  );
}

export function FinanceStoryCollection({
  stage,
  onOpen,
}: {
  stage: FinanceStageId;
  onOpen: (id: FinanceStoryId) => void;
}) {
  const track = useRef<HTMLDivElement>(null),
    [page, setPage] = useState(0),
    [end, setEnd] = useState(false),
    [overflow, setOverflow] = useState(false);
  const stories = FINANCE_STORIES.filter((s) => s.stage === stage);
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    el.scrollLeft = 0;
    setPage(0);
    const measure = () => {
      setOverflow(el.scrollWidth > el.clientWidth + 3);
      setEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 3);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [stage]);
  const scroll = (direction: number) => {
    const el = track.current;
    if (el)
      el.scrollBy({
        left:
          direction *
          (el.firstElementChild?.getBoundingClientRect().width ??
            el.clientWidth),
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  };
  return (
    <section
      aria-label={`${FINANCE_STAGES.find((s) => s.id === stage)!.label} stories`}
    >
      <div className="finance-story-controls-slot">
      <div className="finance-story-controls" hidden={!overflow}>
        <span className={stories.length === 4 ? "" : "finance-sr-only"}>
          {stories.length} stories
        </span>
        <button
          type="button"
          aria-label="Previous stories"
          onClick={() => scroll(-1)}
          disabled={page === 0}
        >
          <ArrowLeft size={17} />
        </button>
        <button
          type="button"
          aria-label="Next stories"
          onClick={() => scroll(1)}
          disabled={end}
        >
          <ArrowRight size={17} />
        </button>
      </div>
      </div>
      <div
        ref={track}
        className="finance-story-track"
        aria-label="Financial story cards"
        onScroll={() => {
          const el = track.current;
          if (el) {
            setPage(el.scrollLeft);
            setEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 3);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            const buttons = Array.from(
                track.current?.querySelectorAll("button") ?? [],
              ),
              index = buttons.indexOf(
                document.activeElement as HTMLButtonElement,
              ),
              next = Math.max(
                0,
                Math.min(
                  buttons.length - 1,
                  index + (e.key === "ArrowRight" ? 1 : -1),
                ),
              );
            buttons[next]?.focus({ preventScroll: true });
            buttons[next]?.scrollIntoView({
              block: "nearest",
              inline: "nearest",
              behavior: "instant",
            });
          }
        }}
      >
        {stories.map((s) => (
          <FinanceStoryCard key={s.id} story={s} onOpen={onOpen} />
        ))}
      </div>
    </section>
  );
}

export function FinanceStoryDetail({
  story,
  snapshot,
  loading,
  onClose,
  onNavigate,
  onChat,
  compact = false,
  preview = false,
}: {
  story: FinanceStory;
  snapshot: FinanceSnapshot | null;
  loading: boolean;
  onClose: () => void;
  onNavigate: (route: string) => void;
  onChat: (prompt?: string) => void;
  compact?: boolean;
  preview?: boolean;
}) {
  const [step, setStep] = useState(1),
    [choice, setChoice] = useState<StoryAction | null>(null),
    heading = useRef<HTMLHeadingElement>(null);
  const data = getStoryFacts(story.id, snapshot);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [story.id, step]);
  return (
    <section
      className="finance-story-detail"
      aria-label={`${story.title} details`}
    >
      {!compact && (
        <button
          className="finance-detail-button"
          type="button"
          onClick={onClose}
        >
          Back to stories
        </button>
      )}
      <h2 ref={heading} tabIndex={-1}>
        {compact ? "Next steps" : story.title}
      </h2>
      {!compact && <p>{story.description}</p>}
      <nav className="finance-detail-steps" aria-label="Story review steps">
        {["Understand", "Choose", "Review"].map((label, i) => (
          <button
            key={label}
            type="button"
            aria-current={step === i + 1 ? "step" : undefined}
            disabled={i === 2 && !choice}
            onClick={() => setStep(i + 1)}
          >
            {i + 1} {label}
          </button>
        ))}
      </nav>
      {step === 1 && (
        <div>
          {compact ? (
            <p>
              {preview
                ? "Explore the example. No financial action will run."
                : "Choose a next step, then review before any action."}
            </p>
          ) : (
            <>
              <p>
                {loading
                  ? "Checking financial sources..."
                  : data.status === "unavailable"
                    ? "Verify the source records to continue."
                    : "Here is what the connected sources report."}
              </p>
              {data.facts.length > 0 && (
                <dl className="finance-fact-list">
                  {data.facts.map((f) => (
                    <div key={f.label}>
                      <dt>{f.label}</dt>
                      <dd>{f.value}</dd>
                      <span className="finance-fact-source">
                        Source: {f.source}
                        <br />
                        {formatDate(f.updatedAt)}
                      </span>
                    </div>
                  ))}
                </dl>
              )}
              <div className="finance-detail-notes">
                {data.notes.map((n) => (
                  <p key={n}>{n}</p>
                ))}
              </div>
            </>
          )}
          <button
            type="button"
            className="finance-detail-button primary"
            onClick={() => setStep(2)}
          >
            See my options
          </button>
        </div>
      )}
      {step === 2 && (
        <div className="finance-detail-options">
          {story.actions.map((a) => (
            <button
              key={a.label}
              className="finance-detail-option"
              type="button"
              onClick={() => {
                setChoice(a);
                setStep(3);
              }}
            >
              <strong>{a.label}</strong>
              <span>{a.description}</span>
            </button>
          ))}
        </div>
      )}
      {step === 3 && choice && (
        <div>
          <p>{choice.description}</p>
          {choice.finnPrompt && (
            <div className="finance-detail-notes">
              <p>Request to review with Finn: {choice.finnPrompt}</p>
            </div>
          )}
          <div className="finance-detail-notes">
            <p>
              {choice.finnPrompt
                ? "Opening chat prepares this text for you to review and send."
                : "This opens the existing workspace for further review."}{" "}
              No payment, payroll run, accounting change or customer message is
              authorized by this step.
            </p>
          </div>
          <div className="finance-review-actions">
            {!preview && (
              <button
                className="finance-detail-button primary"
                type="button"
                onClick={() =>
                  choice.finnPrompt
                    ? onChat(choice.finnPrompt)
                    : onNavigate(choice.route)
                }
              >
                {choice.finnPrompt
                  ? "Open request in Finn chat"
                  : "Open workspace"}
              </button>
            )}
            {preview && (
              <p>
                Example review only. No payment, payroll run, accounting change
                or customer message will be executed.
              </p>
            )}
            <button
              className="finance-detail-button"
              type="button"
              onClick={() => setStep(2)}
            >
              Choose another option
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default function FinanceStoryExperience(
  props: FinanceStoryExperienceProps,
) {
  const populatedPreview = useMemo(() => {
    if (!props.workspacePreview) return null;
    try {
      return createFinnFinancePreview();
    } catch {
      return null;
    }
  }, [props.workspacePreview]);
  const signaledPreview = useRef<FinnFinancePreview | null>(null);
  useEffect(() => {
    if (!populatedPreview) signaledPreview.current = null;
    if (!populatedPreview || !props.onPreviewReady || signaledPreview.current === populatedPreview) return;
    signaledPreview.current = populatedPreview;
    props.onPreviewReady(populatedPreview);
  }, [populatedPreview, props.onPreviewReady]);
  const stage = FINANCE_STAGES.find((s) => s.id === props.stage)!;
  const root = useRef<HTMLDivElement>(null),
    lastStory = useRef<FinanceStoryId | null>(null);
  useLayoutEffect(() => {
    // The outer application scroller can restore a position from the prior page.
    // Start this overview at its hero; subsequent story navigation restores its own position.
    const reset = () => {
      let ancestor = root.current?.parentElement;
      while (ancestor) {
        ancestor.scrollTop = 0;
        ancestor = ancestor.parentElement;
      }
    };
    reset();
    const frame = requestAnimationFrame(reset);
    return () => cancelAnimationFrame(frame);
  }, []);
  const retained = useRef<FinanceStoryId>("money-today");
  if (props.story) retained.current = props.story;
  const selected = FINANCE_STORIES.find((s) => s.id === retained.current)!;
  const scrollPositions = useRef<Array<{ element: HTMLElement; top: number }>>(
    [],
  );
  const openStory = (id: FinanceStoryId) => {
    const positions: Array<{ element: HTMLElement; top: number }> = [];
    let ancestor = root.current?.parentElement;
    while (ancestor) {
      positions.push({ element: ancestor, top: ancestor.scrollTop });
      ancestor = ancestor.parentElement;
    }
    scrollPositions.current = positions;
    const face = root.current?.querySelector<HTMLElement>(
      ".finance-face-scroll",
    );
    if (face) face.scrollTop = 0;
    lastStory.current = id;
    props.onStoryChange(id);
  };
  const settled = () =>
    requestAnimationFrame(() => {
      if (props.story)
        root.current
          ?.querySelector<HTMLElement>("[data-intelligence-heading]")
          ?.focus({ preventScroll: true });
      else if (lastStory.current) {
        scrollPositions.current.forEach(
          ({ element, top }) => (element.scrollTop = top),
        );
        root.current
          ?.querySelector<HTMLButtonElement>(
            `[data-story="${lastStory.current}"]`,
          )
          ?.focus({ preventScroll: true });
      }
    });
  return (
    <div
      ref={root}
      className="finance-story-office"
      data-testid="finance-story-office"
      style={{ "--story-accent": stage.color } as React.CSSProperties}
    >
      <style>
        {FINANCE_STORY_CSS}
        {FINANCE_WORKSPACE_CSS}
      </style>
      <div className="finance-workspace-columns">
        <RotatingFinanceWorkspace
          intelligence={!!props.story}
          onSettled={settled}
          front={
            <>
              <FinanceStageHero
                active={props.stage}
                onSelect={props.onStageChange}
              />
              <div className="finance-story-region">
                <FinanceStoryCollection
                  key={props.stage}
                  stage={props.stage}
                  onOpen={openStory}
                />
              </div>
            </>
          }
          back={
            <>
              <FinanceIntelligence
                key={selected.id}
                story={selected}
                onBack={() => props.onStoryChange(null)}
                preview={props.workspacePreview}
                onPreviewChange={props.onWorkspacePreviewChange}
                snapshot={props.snapshot}
                sources={props.sources ?? EMPTY_WORKSPACE}
                loading={props.loading}
                error={props.error}
                onRetry={props.onRetry}
                onNavigate={props.onNavigate}
              >
                <FinanceStoryDetail
                  key={selected.id}
                  compact
                  preview={props.workspacePreview}
                  story={selected}
                  snapshot={props.snapshot}
                  loading={props.loading}
                  onClose={() => props.onStoryChange(null)}
                  onNavigate={props.onNavigate}
                  onChat={props.onChat}
                />
              </FinanceIntelligence>
            </>
          }
        />
        <div className="finance-persistent-column">
          <FinnFinancePanel {...props} />
          <FinnWorkspace
            key={`${props.activityScope ?? "current"}:${props.workspacePreview ? "preview" : "live"}`}
            sources={
              props.workspacePreview
                ? (populatedPreview?.sources ?? { ...EMPTY_WORKSPACE, mode: "preview", activityError: "Finance sample data is unavailable." })
                : (props.sources ?? EMPTY_WORKSPACE)
            }
            proactiveStatus={props.proactiveStatus}
            onPreviewChange={props.onWorkspacePreviewChange}
            story={props.story}
            onNavigate={props.onNavigate}
          />
        </div>
      </div>
    </div>
  );
}
