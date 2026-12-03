/**
 * Workflow Tree — Adapted from ProjectWorkflowTree (founder-supplied, 2026-12-01).
 * Cause and effect (`cause-chain` primitive): the plan's steps as node cards joined in causal order.
 *
 * Kept from the original (its signature): node cards on a canvas joined by rounded elbow connectors with port dots at
 * both ends; a node can be picked up and moved (pointer capture, 4 px threshold, kept inside the canvas, brought to the
 * front), its connectors brighten and thicken (1.6 → 2) while it is selected or moving, click/Enter/Space toggles a
 * node, and a Reset button appears once anything was moved. The connector path builders are the original's.
 * Changed:
 *   - Fixed 780×600 design space with hand-placed nodes → a measured zigzag down the half stage (step i sits on the
 *     left or right in turn), re-laid out when the stage or a card's height changes; scrolls inside itself only when
 *     four long steps cannot fit.
 *   - Only the plan's edges: step i → step i+1. No branching, no invented edges, labels or captions.
 *   - Node content is ONLY the step's title (always visible) and detail (shown when the node is opened). The step the
 *     plan marks as the accent opens first, with a #cc5500 border and #e87836 title.
 *   - Removed: fake brand tech icons, illustrated avatars, the dot grid, the infinite dash-flow loops and the
 *     hand-cursor hint.
 *   - Window listeners → pointer capture on the node itself. Keyboard alternative to dragging: arrow keys move the
 *     focused node (Shift = larger steps).
 *   - Entrance: nodes fade in, then each connector draws once (pathLength 0 → 1). Reduced motion → the final layout.
 */
import React, { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';
import { keepTogether } from '../copy';
import { EASE, STAGE, type PresentationProps, type VisualOf } from './contract';

type Step = VisualOf<'cause-chain'>['steps'][number];
type Point = { x: number; y: number };
export type NodeBox = { x: number; y: number; w: number; h: number };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Original connector builders (ProjectWorkflowTree). */
export function buildVerticalCurve(x1: number, y1: number, x2: number, y2: number): string {
  const dy = Math.max(24, Math.abs(y2 - y1) * 0.55);
  return `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`;
}
export function buildHorizontalCurve(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(24, Math.abs(x2 - x1) * 0.5);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}
export function buildElbowPath(x1: number, y1: number, x2: number, y2: number): string {
  const midY = y1 + clamp((y2 - y1) * 0.48, 18, 56);
  const dx = x2 - x1;
  if (Math.abs(dx) < 6) return `M ${x1} ${y1} L ${x2} ${y2}`;
  const r = clamp(Math.min(Math.abs(dx) / 2, Math.abs(midY - y1), Math.abs(y2 - midY)), 4, 14);
  const dir = dx > 0 ? 1 : -1;
  const d1 = midY >= y1 ? 1 : -1;
  const d2 = y2 >= midY ? 1 : -1;
  return [
    `M ${x1} ${y1}`, `L ${x1} ${midY - r * d1}`, `Q ${x1} ${midY} ${x1 + r * dir} ${midY}`,
    `L ${x2 - r * dir} ${midY}`, `Q ${x2} ${midY} ${x2} ${midY + r * d2}`, `L ${x2} ${y2}`,
  ].join(' ');
}

/**
 * The connector between two cards: from the bottom port of `a` to the top port of `b` when `b` sits below, otherwise a
 * side-to-side curve (a card moved level with or above its predecessor).
 */
export function connectorPath(a: NodeBox, b: NodeBox): { d: string; from: Point; to: Point } {
  const ax = a.x + a.w / 2;
  const bx = b.x + b.w / 2;
  if (b.y >= a.y + a.h + 12) {
    const from = { x: ax, y: a.y + a.h };
    const to = { x: bx, y: b.y };
    return { d: buildElbowPath(from.x, from.y, to.x, to.y), from, to };
  }
  const right = bx >= ax;
  const from = { x: right ? a.x + a.w : a.x, y: a.y + a.h / 2 };
  const to = { x: right ? b.x : b.x + b.w, y: b.y + b.h / 2 };
  return { d: right ? buildHorizontalCurve(from.x, from.y, to.x, to.y) : buildHorizontalCurve(to.x, to.y, from.x, from.y), from, to };
}

/** Zigzag layout: card width, left/right in turn, spread down the available height (min gap keeps room for the elbow). */
export const MIN_GAP = 36;
export function layoutZigzag(heights: readonly number[], width: number, height: number): { boxes: NodeBox[]; total: number } {
  const w = Math.round(clamp(width * 0.7, Math.min(240, width), Math.min(400, width)));
  const sum = heights.reduce((s, h) => s + h, 0);
  const gaps = Math.max(1, heights.length - 1);
  const gap = heights.length > 1 ? Math.max(MIN_GAP, Math.min(96, (height - sum) / gaps)) : 0;
  const total = sum + gap * (heights.length - 1);
  const top0 = Math.max(0, (height - total) / 2);
  let y = top0;
  const boxes = heights.map((h, i) => {
    const box = { x: i % 2 === 0 ? 0 : Math.max(0, width - w), y, w, h };
    y += h + gap;
    return box;
  });
  return { boxes, total: Math.max(height, total) };
}

export const workflowTreeStyles = scopeToStage(`
.scn-wt { position: relative; box-sizing: border-box; width: 100%; height: 100%; min-width: 0; min-height: 0; max-height: 100%;
  display: flex; flex-direction: column; gap: 14px; margin: 0; }
.scn-wt-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 34px; }
.scn-wt-cap { margin: 0; color: ${STAGE.text3}; font-size: ${typeVar('label')}; font-weight: 600; letter-spacing: .08em; text-transform: uppercase;
  line-height: 1.3; }
.scn-wt-reset { appearance: none; flex: none; border: 1px solid ${STAGE.hairStrong}; border-radius: 999px; padding: 6px 14px; background: transparent;
  color: ${STAGE.text2}; font: inherit; font-size: ${typeVar('label')}; cursor: pointer; transition: background 200ms ease, color 200ms ease; }
.scn-wt-reset:hover { background: rgba(255,255,255,.07); color: ${STAGE.text}; }
.scn-wt-reset:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 2px; }
.scn-wt-scroll { position: relative; flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain;
  scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.22) transparent; }
.scn-wt-canvas { position: relative; width: 100%; }
.scn-wt-svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; }
.scn-wt-edge { fill: none; stroke: ${STAGE.hairStrong}; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; transition: stroke 200ms ease, stroke-width 200ms ease; }
.scn-wt-edge[data-live="true"] { stroke: rgba(255,255,255,.62); stroke-width: 2; }
.scn-wt-port { fill: ${STAGE.bg}; stroke: ${STAGE.hairStrong}; stroke-width: 1.4; transition: stroke 200ms ease; }
.scn-wt-port[data-live="true"] { stroke: rgba(255,255,255,.7); }
.scn-wt-list { list-style: none; margin: 0; padding: 0; }
.scn-wt-item { position: absolute; left: 0; top: 0; margin: 0; }
.scn-wt-node { box-sizing: border-box; border: 1px solid ${STAGE.hair}; border-radius: 14px; padding: 13px 17px 14px; background: #232325;
  color: ${STAGE.text}; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; outline: none;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.05), 0 10px 24px -14px rgba(0,0,0,.85);
  transition: border-color 200ms ease, box-shadow 200ms ease, background 200ms ease; }
.scn-wt-node:hover { background: #262628; }
.scn-wt-node[data-open="true"] { border-color: ${STAGE.hairStrong}; }
.scn-wt-node[data-accent="true"] { border-color: ${STAGE.accent}; }
.scn-wt-node[data-dragging="true"] { cursor: grabbing; box-shadow: inset 0 1px 0 rgba(255,255,255,.06), 0 26px 44px -20px rgba(0,0,0,.92); }
.scn-wt-node:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 3px; }
.scn-wt-t { display: block; font-size: ${typeVar('itemTitle')}; font-weight: 500; letter-spacing: -0.015em; line-height: 1.28; overflow-wrap: break-word; }
.scn-wt-node[data-accent="true"] .scn-wt-t { color: ${STAGE.accentText}; }
.scn-wt-d { display: block; margin-top: 7px; color: ${STAGE.text2}; font-size: ${typeVar('support')}; line-height: 1.45; overflow-wrap: break-word; }
.scn-wt-d[hidden] { display: none; }
@container scn (max-height: 620px) {
  .scn-wt { gap: 10px; }
  .scn-wt-node { padding: 10px 14px 11px; }
  .scn-wt-d { margin-top: 5px; }
}
`);

type Drag = { id: number; px: number; py: number; ox: number; oy: number; moved: boolean };

/** Beats: one per step — Tim reveals each cause → effect node in order; settled = every node, the accent open. */
export const workflowTreeBeats = (v: { steps: readonly unknown[] }) => Math.max(1, v.steps.length);

export function WorkflowTree({ v, reduce, beat }: PresentationProps<'cause-chain'>) {
  const steps = v.steps;
  const uid = useId();
  const accentKey = useMemo(() => steps.find((s) => s.accent)?.key ?? null, [steps]);
  // Hands-free: Tim's beat reveals node k (and its incoming connector) and opens it; nodes are not draggable.
  const revealed = beat === undefined ? steps.length - 1 : Math.min(steps.length - 1, Math.max(0, Math.floor(beat)));
  const openKey = beat === undefined ? accentKey : steps[revealed]?.key ?? null;
  const offsets: Readonly<Record<string, Point>> = {};
  const dragKey: string | null = null;
  const front: readonly string[] = openKey ? [openKey] : [];
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [heights, setHeights] = useState<readonly number[] | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<string, HTMLDivElement>());
  const drag = useRef<Drag | null>(null);
  const setNode = useCallback((key: string, el: HTMLDivElement | null) => { if (el) nodes.current.set(key, el); else nodes.current.delete(key); }, []);

  // Measure the stage and each card; re-measure when either changes (stage resize, a node opening, fonts settling).
  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return undefined;
    const measure = () => {
      const w = scroller.clientWidth;
      const h = scroller.clientHeight;
      setSize((p) => (p && p.w === w && p.h === h ? p : { w, h }));
      const next = steps.map((s) => nodes.current.get(s.key)?.offsetHeight ?? 0);
      setHeights((p) => (p && p.length === next.length && p.every((x, i) => x === next[i]) ? p : next));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(scroller);
    nodes.current.forEach((el) => ro.observe(el));
    return () => ro.disconnect();
  }, [steps]);

  const layout = size && heights ? layoutZigzag(heights, size.w, size.h) : null;
  const boxAt = (i: number): NodeBox | null => {
    if (!layout) return null;
    const b = layout.boxes[i];
    const o = offsets[steps[i].key] ?? { x: 0, y: 0 };
    return { x: b.x + o.x, y: b.y + o.y, w: b.w, h: b.h };
  };
  const live = (key: string) => key === openKey || key === dragKey;
  const edges = layout
    ? steps.slice(0, Math.max(0, revealed)).map((s, i) => {
      const a = boxAt(i);
      const b = boxAt(i + 1);
      return a && b ? { key: `${s.key}->${steps[i + 1].key}`, live: live(s.key) || live(steps[i + 1].key), ...connectorPath(a, b) } : null;
    }).filter((e): e is NonNullable<typeof e> => e !== null)
    : [];
  const drawDelay = 0.15 + steps.length * 0.08;

  return (
    <figure className="scn-wt" data-qa="visual" data-motion={reduce ? 'none' : 'draw'}>
      <div className="scn-wt-head">
        <figcaption className="scn-wt-cap">{v.caption}</figcaption>
      </div>
      <div className="scn-wt-scroll" ref={scrollRef}>
        <div className="scn-wt-canvas" style={{ height: layout ? layout.total : undefined }}>
          <svg className="scn-wt-svg" aria-hidden="true" focusable="false">
            {edges.map((e, i) => (
              <g key={e.key}>
                <motion.path className="scn-wt-edge" data-live={e.live} d={e.d}
                  initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }}
                  transition={reduce ? { duration: 0 } : { duration: 0.6, ease: EASE, delay: drawDelay + i * 0.14 }} />
                <circle className="scn-wt-port" data-live={e.live} cx={e.from.x} cy={e.from.y} r={3.8} />
                <circle className="scn-wt-port" data-live={e.live} cx={e.to.x} cy={e.to.y} r={3.8} />
              </g>
            ))}
          </svg>
          <ol className="scn-wt-list">
            {steps.map((s: Step, i) => {
              const box = boxAt(i);
              const open = s.key === openKey;
              const detailId = `${uid}-d-${i}`;
              const z = front.indexOf(s.key) + 2;
              return (
                <li key={s.key} className="scn-wt-item"
                  style={box
                    ? { transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, zIndex: z }
                    : { position: 'relative', marginBottom: MIN_GAP, width: '70%', marginLeft: i % 2 === 0 ? 0 : '30%' }}>
                  <motion.div ref={(el: HTMLDivElement | null) => setNode(s.key, el)} className="scn-wt-node" role="article"
                    aria-label={s.title} aria-describedby={detailId}
                    data-accent={s.accent} data-open={open} data-dragging={false}
                    initial={reduce ? false : { opacity: 0, y: 10 }} animate={i <= revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                    transition={reduce ? { duration: 0 } : { duration: 0.42, ease: EASE }}>
                    <span className="scn-wt-t">{keepTogether(s.title)}</span>
                    <span className="scn-wt-d" id={detailId} hidden={!open}>{keepTogether(s.detail)}</span>
                  </motion.div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </figure>
  );
}
