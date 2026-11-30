/**
 * ShinyButton — a black pill with a gleaming conic edge that sweeps around it,
 * a speckle field and a sheen; hover widens and brightens the sweep.
 * Ported from the founder-supplied ShinyButton (web only). Defaults are Aspire
 * Service Hub burnt orange (#CC5500).
 */
import React, { useId, useSyncExternalStore } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.(REDUCED_MOTION_QUERY)?.matches ?? false;
}

function subscribeToReducedMotion(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const mediaQueryList = window.matchMedia(REDUCED_MOTION_QUERY);
  mediaQueryList.addEventListener('change', callback);
  return () => mediaQueryList.removeEventListener('change', callback);
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribeToReducedMotion, prefersReducedMotion, () => false);
}

export interface ShinyButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  label: string;
  /** Optional trailing element, e.g. a small arrow icon. */
  icon?: React.ReactNode;
  fillColor?: string;
  labelColor?: string;
  accentColor?: string;
  accentSoftColor?: string;
  sweepDuration?: number;
  easeDuration?: number;
  arcWidth?: number;
  cornerRadius?: number;
  showSpeckle?: boolean;
  showSheen?: boolean;
  speckleOpacity?: number;
  /** md: hero call to action. sm: compact inline action (lists, rails). */
  size?: 'md' | 'sm';
  /**
   * The rotating conic light around the border. Default true (portal cards). false = same pill, speckle,
   * sheen and hover glow, with a fine static burnt-orange edge instead (e.g. the selected segment of the
   * Magic Canvas remote).
   */
  sweep?: boolean;
}

export function ShinyButton({
  label,
  icon,
  className = '',
  fillColor = '#000000',
  labelColor = '#ffffff',
  accentColor = '#cc5500',
  accentSoftColor = '#e08a50',
  sweepDuration = 3,
  easeDuration = 0.8,
  arcWidth = 5,
  cornerRadius = 32,
  showSpeckle = true,
  showSheen = true,
  speckleOpacity = 0.4,
  size = 'md',
  sweep = true,
  type = 'button',
  ...rest
}: ShinyButtonProps) {
  const reducedMotion = usePrefersReducedMotion();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const scope = `gleam-edge-${id}`;

  const css = `
    @property --gradient-angle-${id} { syntax: "<angle>"; initial-value: 0deg; inherits: false; }
    @property --gradient-angle-offset-${id} { syntax: "<angle>"; initial-value: 0deg; inherits: false; }
    @property --gradient-percent-${id} { syntax: "<percentage>"; initial-value: ${arcWidth}%; inherits: false; }
    @property --gradient-shine-${id} { syntax: "<color>"; initial-value: white; inherits: false; }

    .${scope} {
      --gleam-base: ${fillColor};
      --gleam-inset: #1a1818;
      --gleam-label: ${labelColor};
      --gleam-accent: ${accentColor};
      --gleam-accent-soft: ${accentSoftColor};
      --animation: gradient-angle-${id} linear infinite;
      --duration: ${sweepDuration}s;
      --shadow-size: 2px;
      --transition: ${easeDuration}s cubic-bezier(0.25, 1, 0.5, 1);
      isolation: isolate; position: relative; overflow: hidden; cursor: pointer; outline-offset: 4px;
      display: inline-flex; align-items: center; gap: 12px;
      padding: ${size === 'sm' ? '0.5rem 1rem' : '1.1rem 2.25rem'}; font: inherit; font-size: ${size === 'sm' ? '0.8125rem' : '1.125rem'}; line-height: 1.2; font-weight: ${size === 'sm' ? 600 : 500};
      border: 1px solid transparent; border-radius: ${cornerRadius}px; color: var(--gleam-label);
      background: ${sweep ? `
        linear-gradient(var(--gleam-base), var(--gleam-base)) padding-box,
        conic-gradient(
          from calc(var(--gradient-angle-${id}) - var(--gradient-angle-offset-${id})),
          transparent,
          var(--gleam-accent) var(--gradient-percent-${id}),
          var(--gradient-shine-${id}) calc(var(--gradient-percent-${id}) * 2),
          var(--gleam-accent) calc(var(--gradient-percent-${id}) * 3),
          transparent calc(var(--gradient-percent-${id}) * 4)
        ) border-box` : `
        linear-gradient(var(--gleam-base), var(--gleam-base)) padding-box,
        linear-gradient(180deg, color-mix(in srgb, var(--gleam-accent-soft) 75%, transparent), color-mix(in srgb, var(--gleam-accent) 45%, transparent)) border-box`};
      box-shadow: inset 0 0 0 1px var(--gleam-inset);
      transition: var(--transition);
      transition-property: --gradient-angle-offset-${id}, --gradient-percent-${id}, --gradient-shine-${id};
    }
    .${scope}::before, .${scope}::after, .${scope} > span::before {
      content: ""; pointer-events: none; position: absolute;
      inset-inline-start: 50%; inset-block-start: 50%; translate: -50% -50%; z-index: -1;
    }
    .${scope}:active { translate: 0 1px; }
    .${scope}::before {
      --size: calc(100% - var(--shadow-size) * 3); --position: 2px; --space: calc(var(--position) * 2);
      width: var(--size); height: var(--size);
      background: radial-gradient(circle at var(--position) var(--position), white calc(var(--position) / 4), transparent 0) padding-box;
      background-size: var(--space) var(--space); background-repeat: space;
      mask-image: conic-gradient(from calc(var(--gradient-angle-${id}) + 45deg), black, transparent 10% 90%, black);
      border-radius: inherit; opacity: ${showSpeckle ? speckleOpacity : 0}; z-index: -1;
    }
    .${scope}::after {
      --animation: shimmer-${id} linear infinite;
      width: 100%; aspect-ratio: 1;
      background: linear-gradient(-50deg, transparent, var(--gleam-accent), transparent);
      mask-image: radial-gradient(circle at bottom, transparent 40%, black);
      opacity: ${showSheen ? 0.6 : 0};
    }
    .${scope} > span { z-index: 1; display: inline-flex; align-items: center; gap: 12px; }
    .${scope} > span::before {
      --size: calc(100% + 1rem); width: var(--size); height: var(--size);
      box-shadow: inset 0 -1ex 2rem 4px var(--gleam-accent); opacity: 0;
      transition: opacity var(--transition);
      animation: calc(var(--duration) * 1.5) breathe-${id} linear infinite;
    }
    .${scope} > span svg { transition: transform var(--transition); }
    .${scope}, .${scope}::before, .${scope}::after {
      animation: var(--animation) var(--duration), var(--animation) calc(var(--duration) / 0.4) reverse paused;
      animation-composition: add;
    }
    .${scope}:is(:hover, :focus-visible) {
      --gradient-percent-${id}: 20%;
      --gradient-angle-offset-${id}: 95deg;
      --gradient-shine-${id}: var(--gleam-accent-soft);
    }
    .${scope}:is(:hover, :focus-visible), .${scope}:is(:hover, :focus-visible)::before, .${scope}:is(:hover, :focus-visible)::after {
      animation-play-state: running;
    }
    .${scope}:is(:hover, :focus-visible) > span::before { opacity: 1; }
    .${scope}:is(:hover, :focus-visible) > span svg { transform: translateX(3px); }
    .${scope}:focus-visible { outline: 2px solid var(--gleam-accent); }

    @keyframes gradient-angle-${id} { to { --gradient-angle-${id}: 360deg; } }
    @keyframes shimmer-${id} { to { rotate: 360deg; } }
    @keyframes breathe-${id} { from, to { scale: 1; } 50% { scale: 1.2; } }

    @media (prefers-reduced-motion: reduce) {
      .${scope}, .${scope}::before, .${scope}::after, .${scope} > span::before { animation: none !important; }
      .${scope}:is(:hover, :focus-visible), .${scope}:is(:hover, :focus-visible)::before, .${scope}:is(:hover, :focus-visible)::after {
        animation-play-state: paused !important;
      }
      .${scope}:is(:hover, :focus-visible) > span::before { opacity: 0; }
      .${scope} { transition: none; }
    }
  `;

  return (
    <>
      <style>{css}</style>
      <button
        type={type}
        className={`${scope} ${className}`.trim()}
        aria-label={rest['aria-label'] ?? label}
        data-reduced-motion={reducedMotion ? 'true' : undefined}
        {...rest}
      >
        <span>
          {label}
          {icon}
        </span>
      </button>
    </>
  );
}

export default ShinyButton;
