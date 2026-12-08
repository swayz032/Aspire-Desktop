/**
 * Progressive Flux Loader by @ruixen.ui (21st.dev #14831), adapted for Aspire (Magic Canvas V1.2 W2, disposition
 * "adopt" — "real preparation phases only; never a fake percentage"):
 *   - REAL phases only: the caller passes the steps it is actually doing (e.g. "Loading the map", "Placing your jobs",
 *     "Framing the view") and `current`. Only `current` moves the loader — the source's self-running rAF sweep, loop
 *     timer, 0–100 value, thresholds and onComplete are removed
 *   - no percentage anywhere (no progressbar value, no number): one status line + one segment per phase
 *   - completed segments settle to a solid burnt-orange fill (one 400ms fill, left to right); the current segment is
 *     half-lit; future segments stay quiet hairlines. The source's looping sheen is removed (Aspire standards: no
 *     perpetual animation) - the only motion is the change of phase, driven by `current`
 *   - the phase line keeps the source's arrival from depth, toned down: blur + an 8px rise over 400ms, once per phase, no
 *     per-letter stagger, no overshoot
 *   - blue→cyan flux gradient + glow → Aspire burnt orange; Tailwind/cn() → an exported CSS string (`pfl-` prefix);
 *     framer-motion → motion/react
 *   - role="status" + aria-live polite: a screen reader hears each step as it starts; reduced motion → static
 * https://21st.dev/@ruixen.ui/components/progressive-flux-loader
 */
import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Typography } from '@/constants/tokens';
import { typeVar, type TypeRole } from '@/components/service-hub/business/composition/canvasType';

const EASE = [0.23, 1, 0.32, 1] as const;

/** A type role, falling back to its shared token size when the loader renders outside the `.scn` stage. */
const size = (role: TypeRole, fallbackPx: number) => typeVar(role).replace(/\)$/, `, ${fallbackPx}px)`);

export const progressiveFluxLoaderStyles = `
.pfl { width: min(100%, 420px); margin: 0 auto; text-align: center; color: #f5f5f7;
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
.pfl-label { margin: 0; color: #a1a1a6; font-size: ${size('label', Typography.caption.fontSize)}; line-height: 1.4; letter-spacing: .01em; }
.pfl-now { margin: 8px 0 0; min-height: 1.3em; font-size: ${size('itemTitle', Typography.title.fontSize)}; font-weight: 500;
  line-height: 1.3; letter-spacing: -0.01em; }
.pfl-now > span { display: inline-block; }
.pfl-track { list-style: none; margin: 24px 0 0; padding: 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; }
.pfl-seg { position: relative; height: 4px; border-radius: 999px; overflow: hidden; background: rgba(255,255,255,.12);
  transition: background 320ms cubic-bezier(.23,1,.32,1); }
.pfl-seg::before { content: ""; position: absolute; inset: 0; border-radius: inherit; background: #cc5500;
  transform: scaleX(0); transform-origin: left center; transition: transform 400ms cubic-bezier(.23,1,.32,1); }
.pfl-seg[data-state="done"]::before { transform: scaleX(1); }
.pfl-seg[data-state="now"] { background: rgba(204,85,0,.45); }
.pfl[data-motion="none"] .pfl-seg, .pfl[data-motion="none"] .pfl-seg::before { transition: none; }
@media (prefers-reduced-motion: reduce) { .pfl-seg, .pfl-seg::before { transition: none; } }
`;

export type FluxPhase = { key: string; label: string };

export type ProgressiveFluxLoaderProps = {
  /** The real preparation steps, in order. */
  phases: readonly FluxPhase[];
  /** Index of the step happening now; `phases.length` (or more) = every step done. */
  current: number;
  /** What is being prepared, e.g. "Getting your job map ready". */
  label: string;
};

type SegState = 'done' | 'now' | 'next';

export function ProgressiveFluxLoader({ phases, current, label }: ProgressiveFluxLoaderProps) {
  const reduce = useReducedMotion() ?? false;
  const n = phases.length;
  const at = Number.isFinite(current) ? Math.max(0, Math.floor(current)) : 0;
  const allDone = n > 0 && at >= n;
  const now = n === 0 ? null : phases[Math.min(at, n - 1)];
  const stateOf = (i: number): SegState => (allDone || i < at ? 'done' : i === at ? 'now' : 'next');
  return (
    <div className="pfl" role="status" aria-live="polite" data-motion={reduce ? 'none' : 'flux'}>
      <p className="pfl-label">{label}</p>
      {now && (
        <p className="pfl-now">
          {reduce
            ? <span>{now.label}</span>
            : (
              <motion.span
                key={now.key}
                initial={{ opacity: 0, y: 8, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 0.4, ease: EASE }}
              >
                {now.label}
              </motion.span>
            )}
        </p>
      )}
      {n > 0 && (
        <ol className="pfl-track" aria-hidden="true">
          {phases.map((p, i) => <li key={p.key} className="pfl-seg" data-state={stateOf(i)} />)}
        </ol>
      )}
    </div>
  );
}
