/**
 * Shared pieces of the W7 "Immersive research" presentations (Scroll Stacking Cards #44928, its tilt variant #44650,
 * Works Wheel #28371, Feature Carousel #10466). Pure helpers + the internal-scroller deck hook.
 *
 * The deck scrolls INSIDE its own fixed-height region (motion `useScroll` with a `container` ref) — never the window,
 * no wheel listeners, no timers. Scroll snapping is native CSS, so arrows / PageUp / PageDown / Home / End move one
 * record at a time when the region has focus.
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { animate, useMotionValue, useMotionValueEvent, useScroll, useSpring, type MotionValue } from 'motion/react';
import type { VisualOf } from './contract';

export type EvidenceItem = VisualOf<'evidence-list'>['items'][number];

/** The highlighted record first (it is the one in front at rest), the rest in the plan's order. */
export function highlightedFirst(items: readonly EvidenceItem[]): EvidenceItem[] {
  const at = items.findIndex((i) => i.highlighted);
  return at <= 0 ? [...items] : [items[at], ...items.slice(0, at), ...items.slice(at + 1)];
}

/** Index of the highlighted record (0 when none is highlighted). */
export const highlightedIndex = (items: readonly EvidenceItem[]): number => Math.max(0, items.findIndex((i) => i.highlighted));

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Stage height for a research visual in the right half of a split scene: the body's height at each stage step. */
export const deckHeightCss = (cls: string) => `
${cls} { height: clamp(340px, calc(100cqh - 212px), 600px); max-height: 100%; }
@container scn (max-height: 880px) { ${cls} { height: clamp(340px, calc(100cqh - 186px), 600px); } }
@container scn (max-height: 720px) { ${cls} { height: clamp(340px, calc(100cqh - 166px), 600px); } }
@container scn (max-height: 620px) { ${cls} { height: clamp(340px, calc(100cqh - 146px), 600px); } }`;

export type ScrollDeck = {
  scroller: RefObject<HTMLDivElement | null>;
  track: RefObject<HTMLDivElement | null>;
  /** Scroll progress 0..1, spring-smoothed (follows the wheel closely, never overshoots). Deck position = progress × steps. */
  progress: MotionValue<number>;
  /** count − 1. */
  steps: number;
  /** Record in front right now (rounded raw scroll). */
  active: number;
  goTo: (index: number, instant: boolean) => void;
};

/**
 * HANDS-FREE deck (founder 2026-12-02: Tim controls all motion). The record in front is Tim's beat: beat k puts card k in
 * front; no beat (settled) = card 0, the highlighted record. The deck glides there by itself (shared-layout timing) —
 * the owner never scrolls or clicks.
 */
export function beatIndex(count: number, beat: number | undefined): number {
  return beat === undefined ? 0 : Math.min(Math.max(0, count - 1), Math.max(0, Math.floor(beat)));
}

export function useBeatDeck(count: number, beat: number | undefined, reduce: boolean): { progress: MotionValue<number>; steps: number; active: number } {
  const steps = Math.max(0, count - 1);
  const active = beatIndex(count, beat);
  const target = steps === 0 ? 0 : active / steps;
  const progress = useMotionValue(target);
  useEffect(() => {
    if (reduce) { progress.set(target); return; }
    const controls = animate(progress, target, { duration: 0.42, ease: [0.23, 1, 0.32, 1] });
    return () => controls.stop();
  }, [progress, reduce, target]);
  return { progress, steps, active };
}

export function useScrollDeck(count: number): ScrollDeck {
  const scroller = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const steps = Math.max(0, count - 1);
  const { scrollYProgress } = useScroll({ container: scroller, target: track, offset: ['start start', 'end end'] });
  const progress = useSpring(scrollYProgress, { stiffness: 380, damping: 48, mass: 0.35 });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const next = Math.min(steps, Math.max(0, Math.round((Number.isFinite(v) ? v : 0) * steps)));
    setActive((a) => (a === next ? a : next));
  });
  const goTo = useCallback((index: number, instant: boolean) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ top: index * el.clientHeight, behavior: instant ? 'auto' : 'smooth' });
  }, []);
  return { scroller, track, progress, steps, active, goTo };
}
