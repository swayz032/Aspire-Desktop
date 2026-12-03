/**
 * Radial Progress by @infiniterraetincelle (21st.dev #47563, PrequelUI Animate — MIT), adapted for Aspire (Magic Canvas
 * V1.2 Wave 1b, disposition "adopt" — "reported project completion; accessible progress semantics"):
 *   - REPORTED progress only: `value` is the crew's last reported percentage; `null` → empty ring + "No crew update yet"
 *     (never a guessed number)
 *   - the tick marks fit inside the ring box (the source drew them past the SVG edge, where they were clipped away)
 *   - the centre number is Sliding Number — the same figure text as every other number on the stage — instead of the
 *     source's hand-written counter; the exact value is exposed through progressbar semantics
 *   - one burnt-orange arc on a faint track, no gradient; plays once; reduced motion → final state at once
 *   - Tailwind/cn() → inline styles
 * https://21st.dev/@infiniterraetincelle/components/radial-progress
 */
import React, { useEffect, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { SlidingNumber } from './SlidingNumber.web';
import { Typography } from '@/constants/tokens';

const ARC = '#cc5500';

export type RadialProgressProps = {
  /** Reported percent complete (0–100), or null when there is no report yet. */
  value: number | null;
  size?: number;
  strokeWidth?: number;
  /** Caption under the number, e.g. "From the crew's last update". */
  caption?: string;
  /** What is progressing, for screen readers, e.g. "Premier Warehouse". */
  name: string;
  showTicks?: boolean;
  ticks?: number;
  /**
   * Guided scenes (opt-in): start filling only after this many seconds (when the scene is actually on screen), with the
   * number counting up and the ticks lighting as the arc passes them. Omitted → the original behaviour (manual tabs).
   */
  fillAfter?: number;
};

export function RadialProgress({ value, size = 180, strokeWidth = 10, caption, name, showTicks = true, ticks = 48, fillAfter }: RadialProgressProps) {
  const reduce = useReducedMotion() ?? false;
  const safe = value === null ? 0 : Math.min(100, Math.max(0, value));
  // Opt-in timed fill: one value drives the arc, the number and the ticks together.
  const timed = fillAfter !== undefined && !reduce && value !== null;
  const level = useMotionValue(timed ? 0 : safe);
  const arc = useTransform(level, (v) => v / 100);
  const arcOpacity = useTransform(level, (v) => (v < 0.6 ? 0 : 1)); // no round-cap dot before the fill starts
  const [shown, setShown] = useState(timed ? 0 : safe);
  useEffect(() => {
    if (!timed) { level.set(safe); setShown(safe); return undefined; }
    level.set(0); setShown(0);
    const c = animate(level, safe, { delay: fillAfter, duration: 1.6, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(v) });
    return () => c.stop();
  }, [timed, safe, fillAfter, level]);
  const center = size / 2;
  const tickLong = 6;
  const tickGap = 4;
  const outer = center - 1;
  const radius = Math.max(1, outer - tickLong - tickGap - strokeWidth / 2);
  const tickCount = Math.max(4, Math.round(ticks));
  const label = value === null ? 'No crew update yet' : `${Math.round(safe)}%`;
  return (
    <div
      role="progressbar"
      aria-label={`${name}: how far along`}
      aria-valuemin={0}
      aria-valuemax={100}
      {...(value === null ? { 'aria-valuetext': label } : { 'aria-valuenow': Math.round(safe), 'aria-valuetext': label })}
      style={{ position: 'relative', width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }} aria-hidden="true">
        <circle cx={center} cy={center} r={radius} fill="none" stroke="#ffffff" strokeOpacity={0.12} strokeWidth={strokeWidth} />
        {value !== null && safe > 0 && (timed ? (
          <motion.circle cx={center} cy={center} r={radius} fill="none" stroke={ARC} strokeWidth={strokeWidth} strokeLinecap="round" style={{ pathLength: arc, opacity: arcOpacity }} />
        ) : (
          <motion.circle
            cx={center} cy={center} r={radius} fill="none" stroke={ARC} strokeWidth={strokeWidth} strokeLinecap="round"
            initial={{ pathLength: reduce ? safe / 100 : 0 }}
            animate={{ pathLength: safe / 100 }}
            transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 85, damping: 20, mass: 0.9 }}
          />
        ))}
        {showTicks && Array.from({ length: tickCount }, (_, i) => {
          const major = i % 6 === 0;
          const active = value !== null && (i / tickCount) * 100 < (timed ? shown : safe);
          return (
            <line
              key={i}
              x1={center} y1={center - (outer - (major ? tickLong : tickLong / 2))} x2={center} y2={center - outer}
              stroke={active ? ARC : '#ffffff'} strokeOpacity={active ? 0.7 : 0.14} strokeWidth={major ? 1.5 : 1} strokeLinecap="round"
              transform={`rotate(${(i / tickCount) * 360} ${center} ${center})`}
            />
          );
        })}
      </svg>
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center', maxWidth: radius * 1.6 }} aria-hidden="true">
        {value === null
          ? <span style={{ color: '#a1a1a6', fontSize: Typography.caption.fontSize, lineHeight: 1.3 }}>No crew update yet</span>
          : <span style={{ color: '#f5f5f7', fontSize: Math.max(24, Math.round(size * 0.24)), fontWeight: 500, letterSpacing: '-0.03em', lineHeight: 1 }}><SlidingNumber value={Math.round(timed ? shown : safe)} suffix="%" /></span>}
        {caption && value !== null && <span style={{ color: '#a1a1a6', fontSize: Typography.small.fontSize, lineHeight: 1.3 }}>{caption}</span>}
      </div>
    </div>
  );
}
