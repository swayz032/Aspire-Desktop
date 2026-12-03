/**
 * Image Comparison Slider by @minhxthanh (21st.dev #7763), adapted for Aspire (Magic Canvas V1.2 W2 — Living Project
 * History, disposition "adopt" — "before/after or options; accessible control"). Hands-free (founder rule 2026-12-01:
 * "Tim drags them"): the owner never touches it — Tim moves the divider.
 *   - two images of the SAME job from the plan (`photos[assetId]`): before on the left, after on the right, each with
 *     its plan label on its own side and the plan caption under the frame. A missing (or broken) image → the other one
 *     full with its label; never an empty box
 *   - the source's mouse/touch drag (and its window mouseup listener) is replaced by Tim's scripted gesture, stepped by
 *     the contract's `beat` (Tim controls all motion): beat 0 today's photo alone, beat 1 Tim pulls the divider across
 *     revealing the after image (hand-like ease in-out), beat 2 he lets go and it settles at the split (no overshoot).
 *     The component animates to the beat's pose and HOLDS — nothing runs on its own clock. `sliderGesture(t)` is the
 *     same pass as one pure, deterministic curve so Tim's speech can sync to it; `imageComparisonPose(beat)` and
 *     `imageComparisonBeats` are pure too
 *   - no owner-facing grab affordances: no grab cursor, no arrows on the handle, no pointer handlers, no "drag to" copy.
 *     The handle stays as the object Tim moves: a small clear-glass bead on a light hairline
 *   - optional accessibility path only: the bead is a keyboard slider (role="slider", arrows ±5, Page ±10, Home/End);
 *     a key press cancels Tim's gesture at once. It is never needed to see the answer
 *   - settled state (`beat` undefined or the last beat): divider at 50%, both labels and the caption readable; reduced
 *     motion → each beat's pose at once
 *   - a 16:9 frame (radius 16, object-fit cover; both images share the box so the job lines up); a side label fades
 *     only while its side is nearly closed (beat 0, during the pull) (it stays readable to assistive tech)
 *   - Tailwind → `scn-ic-` CSS scoped under `.scn`; motion through motion/react (one authority for the divider)
 * https://21st.dev/@minhxthanh/components/image-comparison-slider
 */
import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform, type AnimationPlaybackControls } from 'motion/react';
import type { BeatCount, PresentationProps, VisualOf } from './contract';
import { STAGE } from './contract';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';

/** Where the divider rests once Tim lets go: the split, both images equally visible. */
export const GESTURE_REST = 50;
/** Tim's pull: from the right edge (only "before" visible) to here (most of "after" revealed). */
const GESTURE_FROM = 100;
const GESTURE_REACH = 18;
/** Share of the gesture spent on the pull; the rest eases back to the split. */
const PULL_SHARE = 0.6;
/** One guided pass, in the camera/large-travel band (600–1200 ms). */
export const GESTURE_MS = 1200;
const STEP = 5;
const PAGE = 10;
/** A side label fades while its side shows less than this share of the frame (it would sit on the other image). */
const LABEL_EDGE = 14;

const clamp = (x: number) => Math.min(100, Math.max(0, x));
const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const easeOutCubic = (x: number) => 1 - (1 - x) ** 3;

/**
 * Tim's slider gesture: divider position (0–100, % from the left) at progress `t` (0–1). Pure and deterministic.
 * A hand-like pull (ease in-out) from the right edge to GESTURE_REACH, then a calm release back to the split (ease out,
 * no overshoot). t ≤ 0 → the start, t ≥ 1 → GESTURE_REST.
 */
export function sliderGesture(t: number): number {
  const x = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 1;
  if (x <= PULL_SHARE) return GESTURE_FROM + (GESTURE_REACH - GESTURE_FROM) * easeInOutCubic(x / PULL_SHARE);
  return GESTURE_REACH + (GESTURE_REST - GESTURE_REACH) * easeOutCubic((x - PULL_SHARE) / (1 - PULL_SHARE));
}

/** Optional keyboard path: where a key moves the divider (0–100), or null when the key is not a slider key. Pure. */
export function sliderKeyTarget(key: string, value: number): number | null {
  const v = Math.round(value);
  switch (key) {
    case 'ArrowLeft': case 'ArrowDown': return clamp(v - STEP);
    case 'ArrowRight': case 'ArrowUp': return clamp(v + STEP);
    case 'PageDown': return clamp(v - PAGE);
    case 'PageUp': return clamp(v + PAGE);
    case 'Home': return 0;
    case 'End': return 100;
    default: return null;
  }
}

export const imageComparisonStyles = scopeToStage(`
.scn-ic { --ic-h: min(46vh, 400px); width: min(100%, calc(var(--ic-h) * 16 / 9)); margin: 0 auto; }
.scn-ic-frame { position: relative; aspect-ratio: 16 / 9; border-radius: 16px; overflow: hidden; isolation: isolate;
  background: ${STAGE.glass}; box-shadow: 0 0 0 1px rgba(255,255,255,.08); user-select: none; -webkit-user-select: none; }
.scn-ic-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; pointer-events: none; -webkit-user-drag: none; }
.scn-ic-after { position: absolute; inset: 0; }
.scn-ic-line { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; pointer-events: none; background: rgba(255,255,255,.9);
  box-shadow: 0 0 0 .5px rgba(0,0,0,.25), 0 0 8px rgba(0,0,0,.25); }
/* The object Tim moves: a small clear-glass bead on the line. No arrows, no grab cursor — it never invites the owner. */
.scn-ic-bead { position: absolute; top: 50%; width: 24px; height: 24px; margin: -12px 0 0 -12px; border-radius: 999px; box-sizing: border-box;
  pointer-events: none; background: rgba(20,20,22,.28); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px);
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.7), 0 4px 12px rgba(0,0,0,.24); }
.scn-ic-bead:focus { outline: none; }
.scn-ic-bead:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 2px; }
.scn-ic-tag { position: absolute; top: 16px; max-width: calc(50% - 32px); box-sizing: border-box; padding: 4px 12px; border-radius: 8px;
  color: ${STAGE.text}; font-size: ${typeVar('label')}; font-weight: 500; line-height: 1.3; pointer-events: none;
  background: rgba(15,15,17,.64); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); box-shadow: inset 0 0 0 1px rgba(255,255,255,.16);
  transition: opacity 160ms ease; }
.scn-ic-tag[data-side="before"] { left: 16px; }
.scn-ic-tag[data-side="after"] { right: 16px; text-align: right; }
.scn-ic-frame[data-single="true"] .scn-ic-tag { max-width: calc(100% - 32px); }
.scn-ic-cap { margin: 16px 0 0; color: ${STAGE.text3}; font-size: ${typeVar('support')}; line-height: 1.45; }
/* No image at all: the caption alone, no empty box. */
.scn-ic-cap:first-child { margin-top: 0; }
.scn-ic[data-motion="none"] .scn-ic-tag { transition: none; }
/* The frame keeps 16:9 and steps down with the stage height (same steps as the donut). */
@container scn (max-height: 880px) { .scn-ic { --ic-h: min(40vh, 330px); } }
@container scn (max-height: 720px) { .scn-ic { --ic-h: min(36vh, 270px); } .scn-ic-cap { margin-top: 8px; } }
@container scn (max-height: 620px) { .scn-ic { --ic-h: min(32vh, 220px); } .scn-ic-tag { top: 8px; padding: 4px 8px; max-width: calc(50% - 24px); } .scn-ic-tag[data-side="before"] { left: 8px; } .scn-ic-tag[data-side="after"] { right: 8px; } }
`);

type Side = 'before' | 'after';

/**
 * Tim's beats for this visual (contract `beat`): with both images —
 *   0 = entrance pose: today's photo alone (divider at the right edge),
 *   1 = Tim pulls the divider across, revealing the after image,
 *   2 = Tim lets go: the divider rests at the split, both labels and the caption readable (settled).
 * With an image missing every beat shows the same settled frame (the available image, full, with its label).
 */
export const imageComparisonBeats: BeatCount<'image-compare'> = () => 3;

/** Divider position (0–100) for a beat; undefined / past the last → the settled split. Pure. */
export function imageComparisonPose(beat: number | undefined, beats = 3): number {
  const last = beats - 1;
  const b = beat === undefined || !Number.isFinite(beat) ? last : Math.min(last, Math.max(0, Math.floor(beat)));
  if (beats < 3) return GESTURE_REST;
  return b === 0 ? sliderGesture(0) : b === 1 ? sliderGesture(PULL_SHARE) : sliderGesture(1);
}

/** Easing per move: the pull is hand-like (in-out), the release settles (Design Constitution curve, no overshoot). */
const PULL_EASE = [0.65, 0, 0.35, 1] as const;
const SETTLE_EASE = [0.23, 1, 0.32, 1] as const;
const PULL_S = (GESTURE_MS * PULL_SHARE) / 1000;
const SETTLE_S = 0.45;

function Comparison({ v, reduce, beat, beforeSrc, afterSrc, onBroken }: {
  v: VisualOf<'image-compare'>; reduce: boolean; beat: number | undefined; beforeSrc: string; afterSrc: string; onBroken: (side: Side) => void;
}) {
  const target = imageComparisonPose(beat);
  const pos = useMotionValue(target);
  const [valueNow, setValueNow] = useState(Math.round(target));
  const run = useRef<AnimationPlaybackControls | null>(null);

  // Tim drives every move: the divider animates to the pose of the beat Tim is on and HOLDS. Nothing runs on its own
  // clock. A new `v` re-targets within the current beat. Reduced motion → the pose at once.
  useEffect(() => {
    run.current?.stop();
    if (reduce) { pos.set(target); return undefined; }
    const pulling = target < pos.get() - 0.5 && target <= GESTURE_REACH + 0.5;
    run.current = animate(pos, target, pulling ? { duration: PULL_S, ease: PULL_EASE } : { duration: SETTLE_S, ease: SETTLE_EASE });
    return () => run.current?.stop();
  }, [target, reduce, pos, v.before.assetId, v.after.assetId]);

  // aria-valuenow follows the divider in whole steps (no per-frame React renders for the picture itself).
  useMotionValueEvent(pos, 'change', (p) => { const r = Math.round(p); setValueNow((s) => (s === r ? s : r)); });

  const clip = useTransform(pos, (p) => `inset(0 0 0 ${p}%)`);
  const left = useTransform(pos, (p) => `${p}%`);
  const beforeOpacity = useTransform(pos, (p) => (p < LABEL_EDGE ? 0 : 1));
  const afterOpacity = useTransform(pos, (p) => (p > 100 - LABEL_EDGE ? 0 : 1));

  // Optional accessibility path only (never needed to see the answer): keys nudge the divider and stop Tim's move.
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const next = sliderKeyTarget(e.key, pos.get());
    if (next === null) return;
    e.preventDefault();
    run.current?.stop();
    pos.set(next);
  };

  return (
    <figure className="scn-ic" data-qa="visual" data-motion={reduce ? 'none' : 'tim'} data-beat={beat ?? 'settled'}>
      <div className="scn-ic-frame">
        <img className="scn-ic-img" src={beforeSrc} alt="" draggable={false} onError={() => onBroken('before')} />
        <motion.div className="scn-ic-after" style={{ clipPath: clip }}>
          <img className="scn-ic-img" src={afterSrc} alt="" draggable={false} onError={() => onBroken('after')} />
        </motion.div>
        <motion.span className="scn-ic-tag" data-side="before" style={{ opacity: beforeOpacity }}>{v.before.label}</motion.span>
        <motion.span className="scn-ic-tag" data-side="after" style={{ opacity: afterOpacity }}>{v.after.label}</motion.span>
        <motion.div className="scn-ic-line" style={{ left }} aria-hidden="true" />
        <motion.div
          className="scn-ic-bead"
          style={{ left }}
          role="slider"
          tabIndex={0}
          aria-label={`${v.before.label} and ${v.after.label}`}
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={valueNow}
          aria-valuetext={`${v.before.label} ${valueNow}%, ${v.after.label} ${100 - valueNow}%`}
          onKeyDown={onKeyDown}
        />
      </div>
      <figcaption className="scn-ic-cap">{v.caption}</figcaption>
    </figure>
  );
}

export function ImageComparison({ v, reduce, photos, beat }: PresentationProps<'image-compare'>) {
  const [broken, setBroken] = useState<Partial<Record<Side, true>>>({});
  const beforeSrc = broken.before ? undefined : photos[v.before.assetId];
  const afterSrc = broken.after ? undefined : photos[v.after.assetId];
  const markBroken = (side: Side) => setBroken((b) => ({ ...b, [side]: true }));

  if (beforeSrc && afterSrc) return <Comparison v={v} reduce={reduce} beat={beat} beforeSrc={beforeSrc} afterSrc={afterSrc} onBroken={markBroken} />;

  const only = beforeSrc ? { src: beforeSrc, label: v.before.label, side: 'before' as const }
    : afterSrc ? { src: afterSrc, label: v.after.label, side: 'after' as const } : null;
  return (
    <figure className="scn-ic" data-qa="visual" data-single="true" data-motion={reduce ? 'none' : 'tim'}>
      {only && (
        <div className="scn-ic-frame" data-single="true">
          <img className="scn-ic-img" src={only.src} alt="" draggable={false} onError={() => markBroken(only.side)} />
          <span className="scn-ic-tag" data-side="before">{only.label}</span>
        </div>
      )}
      <figcaption className="scn-ic-cap">{v.caption}</figcaption>
    </figure>
  );
}
