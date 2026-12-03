/**
 * Service Lab money primitives (P0). Integer cents only — no floating accounting.
 * Every amount entering the engine is validated; a missing amount is reported, never treated as zero.
 */
export type Cents = number;

export class ServiceLabInputError extends Error {
  constructor(readonly field: string, message: string) {
    super(`${field}: ${message}`);
    this.name = 'ServiceLabInputError';
  }
}

export const isCents = (value: unknown): value is Cents => typeof value === 'number' && Number.isSafeInteger(value);

/** Validates a present amount (rejects floats, NaN, unsafe integers; negatives unless allowed). */
export function requireCents(value: unknown, field: string, opts: { allowNegative?: boolean } = {}): Cents {
  if (!isCents(value)) throw new ServiceLabInputError(field, 'must be an integer number of cents');
  if (!opts.allowNegative && value < 0) throw new ServiceLabInputError(field, 'must not be negative');
  return value;
}

/** Sum with overflow protection (stays exact). */
export function sumCents(...values: Cents[]): Cents {
  const total = values.reduce((acc, v) => acc + v, 0);
  if (!Number.isSafeInteger(total)) throw new ServiceLabInputError('sum', 'exceeds safe integer range');
  return total;
}

/**
 * Labor cost = workers × hours per worker × loaded hourly rate. Hours may be fractional (quarter-hour
 * granularity); the result is rounded half away from zero to a whole cent and the rounding is reported.
 */
export function laborCostCents(workers: number, hoursPerWorker: number, loadedRateCents: Cents): { cents: Cents; rounded: boolean } {
  if (!Number.isInteger(workers) || workers < 0) throw new ServiceLabInputError('workers', 'must be a non-negative whole number');
  if (!Number.isFinite(hoursPerWorker) || hoursPerWorker < 0 || Math.round(hoursPerWorker * 4) !== hoursPerWorker * 4) {
    throw new ServiceLabInputError('hoursPerWorker', 'must be non-negative, in quarter hours');
  }
  requireCents(loadedRateCents, 'loadedRateCents');
  const exact = workers * hoursPerWorker * loadedRateCents;
  const cents = Math.sign(exact) * Math.round(Math.abs(exact));
  return { cents, rounded: cents !== exact };
}

/** Margin in basis points (profit ÷ contract) — only for a positive contract value; otherwise null. */
export function marginBasisPoints(profitCents: Cents, contractCents: Cents): number | null {
  if (!isCents(profitCents) || !isCents(contractCents) || contractCents <= 0) return null;
  const exact = (profitCents * 10_000) / contractCents;
  return Math.sign(exact) * Math.round(Math.abs(exact));
}

export function formatUsd(cents: Cents): string {
  const abs = Math.abs(cents);
  const body = (abs / 100).toLocaleString('en-US', { minimumFractionDigits: abs % 100 ? 2 : 0, maximumFractionDigits: 2 });
  return `${cents < 0 ? '-' : ''}$${body}`;
}
