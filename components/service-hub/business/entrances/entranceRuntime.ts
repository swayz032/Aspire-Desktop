/**
 * Shared runtime for the "Enter project" entrances (entranceRegistry.ts contract). Pure helpers + two hooks:
 *   - `useEntranceDone(onDone)` → a callback that fires `onDone` at most once and never after unmount;
 *   - `useEntranceSkip(reduce, photo, done)` → true when the entrance must not play: no photo → done now,
 *     reduced motion → done on the next animation frame. The caller then renders null.
 */
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { Rect } from '../heroLayout';

/** Design Constitution easing. */
export const EASE = [0.23, 1, 0.32, 1] as const;
/** The approved hero card's corner radius (`.mpf-card`). */
export const CARD_RADIUS = 22;

/** cubic-bezier(x1, y1, x2, y2) as a function of linear progress (bisection; exact at 0 and 1). */
export function cubicBezierEase(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const axis = (a: number, b: number, u: number) => 3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let u = x;
    for (let i = 0; i < 24; i += 1) {
      u = (lo + hi) / 2;
      if (axis(x1, x2, u) < x) lo = u; else hi = u;
    }
    return axis(y1, y2, u);
  };
}

export const ease = cubicBezierEase(EASE[0], EASE[1], EASE[2], EASE[3]);
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, w: number) => a + (b - a) * w;
/** C1 smoothstep of `v` across [a, b]. */
export const smoothstep = (a: number, b: number, v: number) => {
  const x = clamp01((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const lerpRect = (a: Rect, b: Rect, w: number): Rect => ({
  left: lerp(a.left, b.left, w), top: lerp(a.top, b.top, w), width: lerp(a.width, b.width, w), height: lerp(a.height, b.height, w),
});
export const rectCenter = (r: Rect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
/** Radius from (x, y) that reaches past every corner of a w×h box. */
export const reach = (x: number, y: number, w: number, h: number) => Math.hypot(Math.max(x, w - x), Math.max(y, h - y));

export function useEntranceDone(onDone: () => void): () => void {
  const latest = useRef(onDone);
  const fired = useRef(false);
  const live = useRef(false);
  useLayoutEffect(() => { latest.current = onDone; }, [onDone]);
  useEffect(() => {
    live.current = true;
    return () => { live.current = false; };
  }, []);
  return useCallback(() => {
    if (fired.current || !live.current) return;
    fired.current = true;
    latest.current();
  }, []);
}

export function useEntranceSkip(reduce: boolean, photo: string | undefined, done: () => void): boolean {
  const skip = reduce || !photo;
  useEffect(() => {
    if (!skip) return;
    if (!photo) { done(); return; }
    const id = requestAnimationFrame(() => done());
    return () => cancelAnimationFrame(id);
  }, [skip, photo, done]);
  return skip;
}
