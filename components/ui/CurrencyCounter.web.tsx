/**
 * Number Ticker — Currency Counter by its 21st.dev author (21st.dev #21513, "Money Flow"), adapted for Aspire:
 *   - takes integer CENTS (Aspire money is always integer cents; never floats)
 *   - whole dollars by default (job money reads in dollars; cents only when asked)
 *   - reduced motion → no roll; the exact final amount is always exposed to assistive tech
 * Built on @number-flow/react.
 */
import React from 'react';
import NumberFlow from '@number-flow/react';
import { useReducedMotion } from 'motion/react';

export type CurrencyCounterProps = {
  cents: number;
  /** Show cents (default false: whole dollars). */
  showCents?: boolean;
  className?: string;
};

export function CurrencyCounter({ cents, showCents = false, className }: CurrencyCounterProps) {
  const reduce = useReducedMotion() ?? false;
  const dollars = showCents ? cents / 100 : Math.round(cents / 100);
  const format = { style: 'currency', currency: 'USD', minimumFractionDigits: showCents ? 2 : 0, maximumFractionDigits: showCents ? 2 : 0 } as const;
  const label = dollars.toLocaleString('en-US', format);
  return (
    <span className={className} role="text" aria-label={label} style={{ fontVariantNumeric: 'tabular-nums' }}>
      <NumberFlow value={dollars} format={format} locales="en-US" animated={!reduce} aria-hidden="true" />
    </span>
  );
}
