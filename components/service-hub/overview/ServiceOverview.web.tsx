import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock3, MessageCircle, Mic, Video } from 'lucide-react';
import { useIsFocused } from '@react-navigation/native';
import { GlassSegment, GlassSegmented } from 'glassy-liquid/react';
import { Asset } from 'expo-asset';
import { serviceOverviewStyles } from './serviceOverviewStyles';
import { PortalDeck } from './PortalDeck.web';
import { ShinyButton } from '@/components/ui/ShinyButton.web';
import { TIM_VIDEO_FRAME_SRC, useTimDepthVideo } from '@/hooks/useTimDepthVideo.web';
import { useTestTimVoice } from '@/hooks/useTestTimVoice.web';
import { COWORKERS, TIM_AVATAR, TIM_TASKS, type TimTask, type TimTaskStatus } from './timOverviewData';

const SEGMENTS: { status: TimTaskStatus; label: string }[] = [
  { status: 'active', label: 'Active' },
  { status: 'needs-you', label: 'Needs you' },
  { status: 'completed', label: 'Completed' },
];

const TALK_MODES = [
  { label: 'Voice with Tim', icon: Mic },
  { label: 'Video with Tim', icon: Video },
  { label: 'Chat with Tim', icon: MessageCircle },
] as const;

/** Burnt-orange rotating border light; the highlight stays on the panel rim. */
function GlowShadow({ children, grow = false, offset = false }: { children: React.ReactNode; grow?: boolean; offset?: boolean }) {
  const classes = ["svo-glow", grow ? "svo-glow-grow" : "", offset ? "svo-glow-offset" : ""].filter(Boolean).join(" ");
  return (
    <div className={classes}>
      <span className="svo-glow-rim" aria-hidden="true" />
      <span className="svo-glow-bg" aria-hidden="true" />
      {children}
    </div>
  );
}

/** Tim's orb, replaced in place by his live transparent Anam video while a session runs. */
function TimOrb({ live }: { live: ReturnType<typeof useTimDepthVideo> }) {
  const video = useRef<HTMLVideoElement>(null);
  const focused = useIsFocused();
  const [failed, setFailed] = useState(false);
  const connected = live.state === 'connected';

  useEffect(() => {
    const orb = video.current;
    if (!orb) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      if (focused && !connected && !reduce.matches) void orb.play().catch(() => {});
      else orb.pause();
    };
    sync();
    reduce.addEventListener('change', sync);
    return () => {
      orb.pause();
      reduce.removeEventListener('change', sync);
    };
  }, [focused, connected]);

  return (
    <div className="svo-orb" data-live={connected} data-session={live.state !== 'idle'}>
      {live.token && (
        <iframe
          ref={live.frameRef}
          title="Live Tim video"
          className="svo-live-video"
          data-connected={connected}
          src={TIM_VIDEO_FRAME_SRC}
          allow="microphone; autoplay"
          onLoad={live.onFrameLoad}
        />
      )}
      {failed ? (
        <img src="/service-depth/tim-orb.png" alt="" aria-hidden="true" />
      ) : (
        <video
          ref={video}
          src="/service-depth/tim-orb.webm"
          poster="/service-depth/tim-orb.png"
          aria-hidden="true"
          muted
          loop
          playsInline
          preload="auto"
          disablePictureInPicture
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}

export type TimVoice = ReturnType<typeof useTestTimVoice>;

function TimPanel({ voice }: { voice: TimVoice }) {
  const [note, setNote] = useState('');
  const focused = useIsFocused();
  const live = useTimDepthVideo(focused);
  const voiceOn = voice.state !== 'idle';
  const voiceStatus = voice.state === 'connecting' ? 'Connecting to Test Tim…'
    : voice.state === 'listening' ? 'Test Tim is listening · demo data'
    : voice.state === 'speaking' ? 'Test Tim is speaking · demo data' : null;
  const status = voice.error ?? voiceStatus ?? live.error ??
    (live.state === 'connecting' ? 'Connecting to Tim…' : live.state === 'connected' ? 'Tim is live' : note);

  return (
    <section className="svo-panel svo-tim" aria-labelledby="svo-tim-name">
      <header className="svo-tim-head">
        <div>
          <h2 id="svo-tim-name">Tim</h2>
          <p>Operations Manager</p>
        </div>
        <span className="svo-status"><i aria-hidden="true" />On shift</span>
      </header>
      <TimOrb live={live} />
      <div className="svo-talk" role="group" aria-label="Talk with Tim">
        {TALK_MODES.map(({ label, icon: Icon }) => {
          const isVideo = label === 'Video with Tim';
          const isVoice = label === 'Voice with Tim' && voice.enabled;
          const text = isVideo && live.state === 'connecting' ? 'Cancel video'
            : isVideo && live.state === 'connected' ? 'End video'
            : isVoice && voice.state === 'connecting' ? 'Cancel voice'
            : isVoice && voiceOn ? 'End voice' : label;
          return (
            <button
              key={label}
              type="button"
              aria-describedby="svo-talk-note"
              aria-pressed={isVideo ? live.state === 'connected' : isVoice ? voiceOn : undefined}
              onClick={() => {
                setNote('');
                if (isVideo) {
                  if (voiceOn) voice.stop(); // one media session at a time
                  void live.toggle();
                } else if (isVoice) {
                  if (!voiceOn && live.state !== 'idle') live.stop();
                  voice.toggle();
                } else {
                  setNote(`${label} connects once Tim’s live session service is set up.`);
                }
              }}
            >
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
              {text}
            </button>
          );
        })}
      </div>
      <p id="svo-talk-note" className="svo-talk-note" aria-live="polite">{status}</p>
    </section>
  );
}

function avatarUri(source: number | string): string {
  return typeof source === 'string' ? source : Asset.fromModule(source).uri;
}

function Faces({ task }: { task: TimTask }) {
  const names = task.with.map((id) => COWORKERS[id].name).join(' and ');
  return (
    <div className="svo-faces" role="img" aria-label={`Tim with ${names}`} title={`Tim with ${names}`}>
      <span className="svo-face svo-face-tim" aria-hidden="true">
        <img src={avatarUri(TIM_AVATAR)} alt="" />
      </span>
      {task.with.map((id) => (
        <span key={id} className="svo-face" aria-hidden="true">
          <img src={avatarUri(COWORKERS[id].avatar)} alt="" loading="lazy" />
        </span>
      ))}
    </div>
  );
}

function TaskRow({ task }: { task: TimTask }) {
  return (
    <li className="svo-task">
      <Faces task={task} />
      <div className="svo-task-body">
        <p className="svo-task-title">{task.title}</p>
        <p className="svo-task-ctx">{task.context}</p>

        {task.status === 'active' && task.progress && (
          <div className="svo-task-meta">
            <span
              className="svo-progress"
              role="progressbar"
              aria-label="Task progress"
              aria-valuemin={0}
              aria-valuemax={task.progress.total}
              aria-valuenow={task.progress.done}
            >
              <i style={{ width: `${(task.progress.done / task.progress.total) * 100}%` }} />
            </span>
            <span className="svo-meta-text">{task.detail}</span>
          </div>
        )}

        {task.status === 'needs-you' && (
          <div className="svo-ask">
            <span>{task.detail}</span>
            <ShinyButton
              size="sm"
              className="svo-ask-btn"
              label={task.action ?? 'Review'}
              aria-label={`${task.action}: ${task.title}`}
            />
          </div>
        )}

        {task.status === 'completed' && (
          <div className="svo-task-meta">
            <CheckCircle2 size={13} strokeWidth={2} className="svo-done" aria-hidden="true" />
            <span>Receipt filed</span>
            <span className="svo-dot" aria-hidden="true" />
            <Clock3 size={12} strokeWidth={2} aria-hidden="true" />
            <span>{task.detail}</span>
          </div>
        )}
      </div>
    </li>
  );
}

function TimWorkspace() {
  const [status, setStatus] = useState<TimTaskStatus>('needs-you');
  const current = SEGMENTS.find((segment) => segment.status === status) ?? SEGMENTS[0];
  const tasks = TIM_TASKS.filter((task) => task.status === status);

  return (
    <section className="svo-panel svo-work" aria-labelledby="svo-work-title">
      <header className="svo-work-head">
        <div className="svo-work-who">
          <img src={avatarUri(TIM_AVATAR)} alt="Tim" />
          <h3 id="svo-work-title">Tim’s workspace</h3>
        </div>
        <span>Sample data</span>
      </header>
      <div className="svo-seg">
        <GlassSegmented
          appearance="dark"
          value={status}
          onValueChange={(value) => setStatus(value as TimTaskStatus)}
          aria-label="Tim’s tasks"
        >
          {SEGMENTS.map((segment) => (
            <GlassSegment key={segment.status} value={segment.status}>
              <span className="svo-seg-label">
                {segment.label}
                <b>{TIM_TASKS.filter((task) => task.status === segment.status).length}</b>
              </span>
            </GlassSegment>
          ))}
        </GlassSegmented>
      </div>
      <div className="svo-list" role="region" aria-label={`${current.label} tasks`} aria-live="polite">
        <ul key={status}>
          {tasks.map((task) => <TaskRow key={task.id} task={task} />)}
        </ul>
      </div>
    </section>
  );
}

/**
 * Tim's two right-hand rails (panel + workspace). Shared by the Service Hub Overview and the
 * "How is my business running?" canvas page; the voice session is owned by the page so other
 * surfaces (the canvas aura) can follow Tim's real voice state.
 */
export function TimRail({ voice }: { voice: TimVoice }) {
  return (
    <aside className="svo-rail" aria-label="Tim">
      <GlowShadow><TimPanel voice={voice} /></GlowShadow>
      <GlowShadow grow offset><TimWorkspace /></GlowShadow>
    </aside>
  );
}

export function ServiceOverview() {
  const voice = useTestTimVoice(useIsFocused());
  return (
    <div className="svo">
      <style>{serviceOverviewStyles}</style>
      <main className="svo-main">
        <PortalDeck />
      </main>
      <TimRail voice={voice} />
    </div>
  );
}
