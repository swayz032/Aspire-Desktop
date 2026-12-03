/**
 * Money's cut rules: which library transition carries the Money story from one beat to the next, and where it starts.
 * The cut engine itself is shared (stagekit/SceneCut.web.tsx).
 */
import type { Beat } from '../story';
import type { CutKind } from '../../stagekit/SceneCut.web';

/** Which cut carries the story from one beat to the next (null = no cut: the scene itself moves). */
export function cutFor(from: Beat, to: Beat): CutKind | null {
  if (from.id === to.id) return null;
  const a = from.chapter;
  const b = to.chapter;
  if (a === 'option' && b === 'option') return null; // the spotlight glides along the same timeline
  if (b === 'answer' || a === 'answer') return 'ink';
  if ((a === 'profit' && b === 'problem') || (a === 'job' && b === 'drift')) return 'glitch';
  if ((a === 'split' && b === 'profit') || b === 'decide') return 'circle';
  return 'ink';
}

/** Where the cut starts (stage px): the element that leads into the next scene, else right of centre. */
export function cutOrigin(root: HTMLElement | null, kind: CutKind, from: Beat, to: Beat): { x: number; y: number } {
  const R = root?.getBoundingClientRect();
  const W = R?.width ?? 1600;
  const H = R?.height ?? 700;
  const fallback = { x: W * 0.62, y: H * 0.46 };
  if (!root || !R || kind === 'glitch') return fallback;
  const sel = from.chapter === 'split' && to.chapter === 'profit' ? '[data-stream="profit"]'
    : to.chapter === 'decide' ? (from.chapter === 'option' ? '.mm-opt[data-on="true"], .mm-opt[data-rec="true"]' : '.mm-step:last-of-type .mm-step-bar')
      : null;
  const el = sel ? root.querySelector(sel) : null;
  if (!el) return fallback;
  const r = el.getBoundingClientRect();
  return { x: r.left - R.left + r.width / 2, y: r.top - R.top + r.height / 2 };
}
