/**
 * Sliding Number by @ibelick (21st.dev #1667), adapted for Aspire:
 *   - digit height comes from CSS (1em, line-height 1) instead of react-use-measure — no measuring, no layout jump
 *   - reduced motion → the final value renders instantly
 *   - the exact final value is exposed to assistive tech (aria-label); the rolling digits are decorative
 * https://21st.dev/@ibelick/components/sliding-number
 */
import React, { useEffect } from 'react';
import { motion, useReducedMotion, useSpring, useTransform, type MotionValue } from 'motion/react';

const SPRING = { stiffness: 280, damping: 24, mass: 0.3 } as const;

function DigitFace({ mv, n }: { mv: MotionValue<number>; n: number }) {
  const y = useTransform(mv, (latest) => {
    const place = ((latest % 10) + 10) % 10;
    let offset = (10 + n - place) % 10;
    if (offset > 5) offset -= 10;
    return `${offset}em`;
  });
  return <motion.span style={{ y, position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{n}</motion.span>;
}

function Digit({ value, place }: { value: number; place: number }) {
  const target = Math.floor(value / place) % 10;
  const mv = useSpring(target, SPRING);
  useEffect(() => { mv.set(target); }, [mv, target]);
  return (
    <span style={{ position: 'relative', display: 'inline-block', width: '1ch', height: '1em', lineHeight: 1, overflow: 'hidden' }} aria-hidden="true">
      <span style={{ visibility: 'hidden' }}>0</span>
      {Array.from({ length: 10 }, (_, n) => <DigitFace key={n} mv={mv} n={n} />)}
    </span>
  );
}

export type SlidingNumberProps = {
  value: number;
  /** Fixed decimals (e.g. 1 for "16.7"). */
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
};

export function SlidingNumber({ value, decimals = 0, prefix = '', suffix = '', className }: SlidingNumberProps) {
  const reduce = useReducedMotion() ?? false;
  const fixed = Math.abs(value).toFixed(decimals);
  const label = `${value < 0 ? '-' : ''}${prefix}${fixed}${suffix}`;
  if (reduce) return <span className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>{label}</span>;
  const [intPart, decPart] = fixed.split('.');
  const intValue = parseInt(intPart, 10);
  const places = intPart.split('').map((_, i) => 10 ** (intPart.length - i - 1));
  return (
    <span className={className} role="text" aria-label={label} style={{ display: 'inline-flex', alignItems: 'center', fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>
      <span aria-hidden="true">{value < 0 ? '-' : ''}{prefix}</span>
      {places.map((place) => <Digit key={`i${place}`} value={intValue} place={place} />)}
      {decPart && (
        <>
          <span aria-hidden="true">.</span>
          {decPart.split('').map((_, i) => <Digit key={`d${i}`} value={parseInt(decPart, 10)} place={10 ** (decPart.length - i - 1)} />)}
        </>
      )}
      <span aria-hidden="true">{suffix}</span>
    </span>
  );
}
