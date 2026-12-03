/**
 * Glowing Shadow by @designali-in (21st.dev #5655), adapted for Aspire (Magic Canvas V1.2 W1, disposition "adopt" —
 * "the single supporting accent; no constant bright loops"):
 *   - ONE burnt-orange (#cc5500) glow instead of the source's hue-cycling rainbow: the @property hue/rotate/background
 *     keyframes, the shadow pulse and the hover tricks are all removed (no constant loops, no pulsing)
 *   - it settles in once (400ms, no overshoot) when `active` turns true, then stays still; inactive = nothing at all
 *   - the glow is an outer box-shadow on a layer behind the children (inset 0, pointer-events none): it never changes
 *     layout, so turning it on or off cannot shift anything
 *   - Aspire standards (no halo, no always-on aura): what remains of the source's under-glow is a fine 1px accent
 *     hairline plus one soft, short, low shadow tinted orange - a settle, not a halo
 *   - reduced motion → the static glow at once
 *   - styled-jsx/Tailwind → an exported CSS string (`gls-` prefix); the source's role="button" is dropped (the wrapper
 *     is not a control — the selected object inside it keeps its own semantics)
 * https://21st.dev/@designali-in/components/glowing-shadow
 */
import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

/** Design Constitution easing (no bounce) — same curve as the Magic Canvas presentations. */
const EASE = [0.23, 1, 0.32, 1] as const;
const BLOOM_S = 0.4;
const FADE_S = 0.2;

/**
 * Accent FILL colour #cc5500: a 1px hairline that names the selection and one soft, low settle shadow (offset 8, blur 24,
 * spread -8 so it stays tucked under the object). Outer shadows only - never over content, never a halo.
 */
export const glowingShadowStyles = `
.gls { position: relative; isolation: isolate; border-radius: var(--gls-r, 16px); }
.gls-glow { position: absolute; inset: 0; z-index: -1; border-radius: inherit; pointer-events: none;
  box-shadow: 0 0 0 1px rgba(204,85,0,.7), 0 8px 24px -8px rgba(204,85,0,.28); }
`;

export type GlowingShadowProps = {
  /** True for the ONE selected object of a scene; false = no glow. */
  active: boolean;
  children: React.ReactNode;
  /** Corner radius of the wrapped object in px (the glow follows it). Default 16. */
  radius?: number;
};

export function GlowingShadow({ active, children, radius = 16 }: GlowingShadowProps) {
  const reduce = useReducedMotion() ?? false;
  const rest = { opacity: 0, scale: 0.99 };
  const lit = { opacity: 1, scale: 1 };
  return (
    <div className="gls" data-active={active} style={{ ['--gls-r' as string]: `${radius}px` }}>
      <motion.span
        className="gls-glow"
        aria-hidden="true"
        initial={reduce ? false : rest}
        animate={active ? lit : rest}
        transition={reduce ? { duration: 0 } : { duration: active ? BLOOM_S : FADE_S, ease: EASE }}
      />
      {children}
    </div>
  );
}
