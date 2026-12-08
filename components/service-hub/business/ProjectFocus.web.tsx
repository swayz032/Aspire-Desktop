/**
 * Living Project — the focused project view of Portal One (Magic Canvas V1.1, "Enter project").
 *
 * Composition (Apple restraint, one dominant subject):
 *   • the project photo as a framed hero card at its TRUE aspect ratio — never stretched, never
 *     upscaled past its pixels — on the right;
 *   • the same photo, deeply blurred and dimmed, as the ambient backdrop, so the whole stage takes
 *     the photo's light without a stretched image;
 *   • a calm text column on the left: eyebrow, title, status, reported-progress ring, and ONE glass
 *     brief (the insight + Now/Next) — no dashboard grid, no giant metrics.
 *
 * Motion (Design Constitution ranges): the bubble's photo thumbnail is the measured source rect and
 * grows into the hero card (shared layout 440ms, no bounce; object-fit: cover so the crop changes,
 * never the proportions). Title rises from a mask, ring draws once, brief fades up. Exit reverses
 * into the bubble. Reduced motion: short opacity only.
 */
import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { atmosphereStyle, type AtmosphereId } from './atmosphere';
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react';
import { GlassSurface } from 'glassy-liquid/react';
import { projectStatus, type BusinessProject, type BusinessWorld } from './businessWorld';
import { OverviewBrief, type ProjectContext } from './ProjectContexts.web';
import { JobTabStage } from './JobTabStage.web';
import type { Insight } from './projectInsight';
import { heroRect, type Rect } from './heroLayout';
import { PROGRESS, placeLine } from './copy';
import type { EntranceId } from './entrances/entranceRegistry';
import { ENTRANCE_COMPONENTS } from './entrances/index.web';

export type { Rect };

export type FocusPhase = 'enter' | 'exit';

type Props = {
  project: BusinessProject;
  world: BusinessWorld;
  /** Which tab the remote has selected. Overview = photo + brief; every other tab takes the whole stage (no photo). */
  context: ProjectContext;
  photo?: string;
  insight: Insight;
  /** Bubble thumbnail rect relative to the stage; null → crossfade instead of a shared-layout morph. */
  origin: Rect | null;
  phase: FocusPhase;
  onEntered: () => void;
  onExited: () => void;
  /** Materials → "Compare suppliers on the map" (Spatial Discovery). */
  onCompareSuppliers?: (projectId: string) => void;
  /** Stage atmosphere behind the job (atmosphere.ts). Default: the job's own photo, blurred. */
  atmosphere?: AtmosphereId;
  /** Enter project (wave 2): the one-shot way into the job. 'flip' = today's shared-layout growth from the bubble. */
  entrance?: EntranceId;
  /** Other visible jobs' photos (Zoom Slider strip). */
  strip?: readonly string[];
};

const EASE = [0.23, 1, 0.32, 1] as const;
const SHARED_S = 0.44;

function useStageSize(ref: React.RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

/** Photo's true proportions and pixel width (decoded once; 16:9 until known). */
function usePhotoGeometry(photo?: string) {
  const [geo, setGeo] = useState({ aspect: 16 / 9, natural: 1536 });
  useEffect(() => {
    if (!photo) return;
    let live = true;
    const img = new Image();
    img.src = photo;
    img.decode().then(() => {
      if (live && img.naturalWidth > 0) setGeo({ aspect: img.naturalWidth / img.naturalHeight, natural: img.naturalWidth });
    }).catch(() => {});
    return () => { live = false; };
  }, [photo]);
  return geo;
}

const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Reported progress ring (technique adapted from PrequelUI "Radial Progress", MIT). */
function ProgressRing({ value, delay, reduce }: { value: number; delay: number; reduce: boolean }) {
  const size = 88;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gid = useId().replace(/:/g, '');
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) { setShown(value); return; }
    const controls = animate(0, value, { duration: 0.7, delay, ease: EASE, onUpdate: (v) => setShown(Math.round(v)) });
    return () => controls.stop();
  }, [delay, reduce, value]);
  return (
    <div className="mpf-ring" role="progressbar" aria-label={PROGRESS.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E87836" />
            <stop offset="100%" stopColor="#CC5500" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${gid})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} transform={`rotate(-90 ${size / 2} ${size / 2})`}
          initial={{ strokeDashoffset: reduce ? c * (1 - value / 100) : c }}
          animate={{ strokeDashoffset: c * (1 - value / 100) }}
          transition={reduce ? { duration: 0 } : { duration: 0.7, delay, ease: EASE }}
        />
      </svg>
      <span className="mpf-ring-value" aria-hidden="true"><span>{shown}<small>%</small></span></span>
    </div>
  );
}

export function ProjectFocus({ project, world, context, photo, insight, origin, phase, onEntered, onExited, onCompareSuppliers, atmosphere = 'photo', entrance = 'flip', strip = [] }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useStageSize(host);
  const { aspect, natural } = usePhotoGeometry(photo);
  const reduce = useReducedMotion() ?? false;
  const titleId = useId();
  const status = projectStatus(project);
  const statusLabel = status.label.split(' · ')[0];
  const progress = project.lifecycle === 'completed' ? 100 : project.progressPercent;
  const exiting = phase === 'exit';
  // Founder (2026-12-01): only Overview shows the job photo; the other tabs are about that tab alone.
  const detail = context !== 'overview';
  const enteredOnce = useRef(false);

  const target = stage ? heroRect(stage, aspect, natural) : null;
  // A non-flip entrance plays as an overlay that ends exactly on the card; the card then appears in place, instantly.
  const Entrance = entrance !== 'flip' && photo && !reduce ? ENTRANCE_COMPONENTS[entrance] : null;
  const [overlay, setOverlay] = useState(() => Entrance !== null);
  const overlayDone = React.useCallback(() => setOverlay(false), []);
  const from = Entrance ? target : origin ?? target;
  const t = (delay: number, duration = 0.42) => (reduce ? { duration: 0.12 } : { duration, delay, ease: EASE });
  const out = { duration: reduce ? 0.12 : 0.16, ease: EASE };

  return (
    <div ref={host} className="mpf" role="region" aria-labelledby={titleId} data-phase={phase}
      style={target ? { ['--mpf-hero-top' as string]: `${Math.round(target.top)}px` } : undefined}>
      <motion.div
        className="mpf-ambient"
        data-atmosphere={atmosphere}
        // 'photo' keeps the original manual look exactly (class styles + the photo); only a guided pick of
        // another atmosphere replaces it.
        style={atmosphere === 'photo'
          ? (photo ? { backgroundImage: `url(${photo})` } : undefined)
          : { filter: 'none', ...atmosphereStyle(atmosphere) }}
        initial={{ opacity: 0 }}
        animate={{ opacity: exiting ? 0 : 1 }}
        transition={exiting ? { duration: reduce ? 0.12 : 0.3, delay: reduce ? 0 : 0.18, ease: EASE } : t(0, 0.4)}
      />
      <motion.div
        className="mpf-shade"
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: exiting ? 0 : 1 }}
        transition={exiting ? { duration: reduce ? 0.12 : 0.3, delay: reduce ? 0 : 0.18, ease: EASE } : t(0, 0.4)}
      />
      <motion.div
        className="mpf-dim"
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: detail && !exiting ? 1 : 0 }}
        transition={{ duration: reduce ? 0.1 : 0.3, ease: EASE }}
      />

      {target && from && (
        <motion.div
          className="mpf-card"
          initial={reduce || !origin || Entrance
            ? { ...target, borderRadius: 22, opacity: 0 }
            : { ...from, borderRadius: 13, opacity: 1 }}
          animate={exiting
            ? (origin && !reduce ? { ...origin, borderRadius: 13, opacity: 1 } : { ...target, borderRadius: 22, opacity: 0 })
            : { ...target, borderRadius: 22, opacity: detail || overlay ? 0 : 1, scale: detail ? 0.97 : 1 }}
          transition={reduce ? { duration: 0.12 } : Entrance && !exiting && !enteredOnce.current ? { duration: 0 } : { duration: enteredOnce.current && !exiting ? 0.3 : SHARED_S, ease: EASE }}
          style={{ pointerEvents: detail ? 'none' : undefined }}
          aria-hidden={detail || undefined}
          onAnimationComplete={() => {
            if (exiting) onExited();
            else if (!enteredOnce.current && !overlay) { enteredOnce.current = true; onEntered(); }
          }}
        >
          {photo ? (
            <motion.img
              src={photo}
              alt={`${project.name}, project photo (demo visualization)`}
              draggable={false}
              initial={{ scale: reduce ? 1 : 1.08 }}
              animate={{ scale: 1 }}
              transition={reduce ? { duration: 0 } : { duration: 0.9, ease: EASE }}
            />
          ) : (
            <span className="mpf-card-fallback" aria-hidden="true" />
          )}
        </motion.div>
      )}

      {Entrance && overlay && target && stage && !exiting && (
        <Entrance photo={photo} origin={origin} target={target} stage={stage} strip={strip} reduce={reduce} onDone={overlayDone} />
      )}

      <AnimatePresence initial={false}>
      {!detail && (
      <motion.div key="overview" className="mpf-col" exit={{ opacity: 0 }} transition={{ duration: reduce ? 0.1 : 0.16, ease: EASE }}>
        <motion.p className="mpf-eyebrow" initial={{ opacity: 0, y: 8 }} animate={exiting ? { opacity: 0, y: 0 } : { opacity: 1, y: 0 }} transition={exiting ? out : t(0.16)}>
          {/* Type and place on one quiet line (spec: "concise type/location"; founder: no clutter). */}
          <b>{titleCase(project.type)}</b>{project.address ? <> · {placeLine(project.address)}</> : null}
        </motion.p>
        <h2 id={titleId} className="mpf-title">
          <motion.span initial={{ y: reduce ? 0 : '108%', opacity: reduce ? 0 : 1 }} animate={exiting ? { opacity: 0 } : { y: '0%', opacity: 1 }} transition={exiting ? out : t(0.2, 0.52)}>
            {project.name}
          </motion.span>
        </h2>
        <motion.p className="mpf-status" data-tone={status.tone} initial={{ opacity: 0, y: 8 }} animate={exiting ? { opacity: 0, y: 0 } : { opacity: 1, y: 0 }} transition={exiting ? out : t(0.28)}>
          <i aria-hidden="true" />{statusLabel}
        </motion.p>

        <motion.div className="mpf-progress" initial={{ opacity: 0, y: 10 }} animate={exiting ? { opacity: 0, y: 0 } : { opacity: 1, y: 0 }} transition={exiting ? out : t(0.32)}>
          <ProgressRing value={progress} delay={reduce ? 0 : 0.36} reduce={reduce} />
          <div className="mpf-progress-text">
            <span>{project.lifecycle === 'upcoming' ? 'Not started' : project.lifecycle === 'completed' ? 'Completed' : PROGRESS.label}</span>
            <small>{project.lifecycle === 'upcoming' ? PROGRESS.noneYet : project.lifecycle === 'completed' ? PROGRESS.final : PROGRESS.fromLatest}</small>
          </div>
        </motion.div>

        <motion.div className="mpf-brief-wrap" initial={{ opacity: 0, y: 12 }} animate={exiting ? { opacity: 0, y: 0 } : { opacity: 1, y: 0 }} transition={exiting ? out : t(0.42, 0.36)}>
          <GlassSurface className="mpf-brief" material="regular" appearance="dark" radius={20} bezel={14} tint="rgba(22,22,24,0.62)">
            <div className="mpf-brief-body" role="tabpanel" aria-label="Overview">
              <OverviewBrief project={project} insight={insight} tz={world.timezone} />
            </div>
          </GlassSurface>
        </motion.div>
      </motion.div>
      )}
      </AnimatePresence>

      {/* One view at a time: the old tab clears quickly before the new one rises in (no text over text). */}
      <AnimatePresence initial={false} mode="wait">
        {detail && (
          <motion.div
            key={context}
            className="mpf-tab"
            role="tabpanel"
            aria-label={context}
            initial={{ opacity: 0, y: reduce ? 0 : 8 }}
            animate={{ opacity: exiting ? 0 : 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: reduce ? 0.08 : 0.14, ease: EASE } }}
            transition={{ duration: reduce ? 0.1 : 0.28, ease: EASE }}
          >
            <JobTabStage tab={context} project={project} world={world} viewportWidth={stage?.w ?? 1440} reduce={reduce} onCompareSuppliers={onCompareSuppliers} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
