/**
 * Beat helpers shared by the three Show-time presentations (Product Timeline, Visualize Booking, Growth Story).
 * Tim controls all motion (founder, 2026-12-01): a timeline has one beat per point — beat 0 is the entrance (the line or
 * rail reaches the first date and it lands), each further beat walks the owner to the next date. The pose for a beat is a
 * pure function of (v, beat); the component animates to it and holds. No timers, no auto-advance.
 */
import { useEffect, useRef } from 'react';
import type { VisualOf } from './contract';

type Track = VisualOf<'timeline-track'>;

/** One beat per point (2–5). */
export const timelineBeats = (v: Track): number => Math.max(1, v.points.length);

/** The beat to pose: undefined → the last beat (settled, everything readable); out of range → clamped. */
export function clampBeat(v: Track, beat: number | undefined): number {
  const last = timelineBeats(v) - 1;
  if (beat === undefined || !Number.isFinite(beat)) return last;
  return Math.min(last, Math.max(0, Math.floor(beat)));
}

/** Which points are on screen at a beat: every point up to and including the beat's own. */
export const shownAt = (v: Track, beat: number | undefined): boolean[] => {
  const b = clampBeat(v, beat);
  return v.points.map((_, i) => i <= b);
};

/**
 * Where the motion starts from. `mount` = the entrance pass Tim's "show" command plays (choreographed up to the current
 * beat); otherwise `from` is the beat the scene was holding, so only what the new beat adds animates.
 */
export function useBeatOrigin(beat: number): { mount: boolean; from: number } {
  const held = useRef<number | null>(null);
  const origin = held.current;
  useEffect(() => { held.current = beat; }, [beat]);
  return { mount: origin === null, from: origin ?? -1 };
}
