/**
 * Enter project — entrance registry + the Choreography Director's pick (Magic Canvas V1.2 wave 2,
 * CHOREOGRAPHY_AND_TYPOGRAPHY.md: "Enter project | shared object expansion + Zoom Slider geometry | Circular Reveal,
 * Image Reveal, preloaded cinematic opening"). Pure.
 *
 * An entrance is a ONE-SHOT overlay that plays while a job opens and ends EXACTLY where the approved job view starts
 * (the framed hero card at `target`, radius 22). The resting job view never changes (founder: manual look locked);
 * only the way into it varies. Manual clicks and Tim both get entrances (founder go, 2026-12-01).
 *
 * Contract for entrance components (`EntranceProps`):
 *   - render an absolutely positioned layer covering the stage (`position:absolute; inset:0`), pointer-events none;
 *   - finish with the photo at `target` (left/top/width/height, border-radius 22px, object-fit cover) and call
 *     `onDone()` exactly once; ProjectFocus then shows its own card underneath and unmounts the overlay;
 *   - total duration 650–1100ms, Design Constitution easing [0.23, 1, 0.32, 1], no bounce, motion/react only;
 *   - `reduce` → call onDone() on the next frame and render nothing (ProjectFocus does its short fade);
 *   - no photo → call onDone() immediately (no empty frame);
 *   - never touch window listeners, never block input longer than the animation.
 */
import type { Rect } from '../heroLayout';

export type EntranceId = 'flip' | 'zoom' | 'circular-reveal' | 'image-reveal' | 'ink-blot';

export type EntranceProps = {
  /** The opening job's photo (object URL). */
  photo: string | undefined;
  /** Stage-relative rect of the bubble's photo thumbnail (null when the job was opened from a list/command). */
  origin: Rect | null;
  /** Where the approved hero card rests (stage-relative). */
  target: Rect;
  /** Stage size in px. */
  stage: { w: number; h: number };
  /** Other visible jobs' photos, in map order (Zoom Slider strip context). May be empty. */
  strip: readonly string[];
  reduce: boolean;
  onDone: () => void;
};

export type EntranceSpec = { id: Exclude<EntranceId, 'flip'>; label: string; source: string; tier: 'primary' | 'alternative' | 'lab' };

export const ENTRANCES: readonly EntranceSpec[] = [
  { id: 'zoom', label: 'Zoom Slider', source: '21st.dev #26047', tier: 'primary' },
  { id: 'circular-reveal', label: 'Circular Reveal', source: '21st.dev #35718', tier: 'alternative' },
  { id: 'image-reveal', label: 'Image Reveal', source: '21st.dev #2522', tier: 'alternative' },
  { id: 'ink-blot', label: 'Ink Blot Reveal', source: '21st.dev #36224', tier: 'lab' },
];

function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export type EntrancePickInput = {
  seed: string;
  /** Entrances used recently, oldest first. */
  recent?: readonly EntranceId[];
  reducedMotion: boolean;
  hasPhoto: boolean;
  /** Lab only: allow lab-tier entrances. */
  includeLab?: boolean;
};

/**
 * The first job opened in a session uses the primary (Zoom Slider geometry grown out of the bubble); after that the
 * Director never repeats the last entrance. Reduced motion or no photo → 'flip' (today's short shared-layout fade).
 */
export function pickEntrance(input: EntrancePickInput): EntranceId {
  if (input.reducedMotion || !input.hasPhoto) return 'flip';
  const pool = ENTRANCES.filter((e) => e.tier !== 'lab' || input.includeLab);
  const last = input.recent?.[input.recent.length - 1];
  if (last === undefined) return 'zoom';
  const fresh = [...pool.map((e) => e.id as EntranceId), 'flip' as const].filter((id) => id !== last);
  return fresh[hash32(`entrance|${input.seed}`) % fresh.length];
}
