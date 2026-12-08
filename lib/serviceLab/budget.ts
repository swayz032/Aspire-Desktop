/**
 * Project budget, margin and profit-floor evaluation (V5 projectBudgetService + projectMarginService
 * equivalents, P0 pure functions).
 *   EAC = actual cost + remaining open commitments + uncommitted estimate-to-complete.
 *   Projected profit = contract value − EAC (direct project cost; overhead/tax per the record's definition).
 *   Margin = profit ÷ contract, positive contract only.
 * The contingency reserve is reported separately with whether it is already in EAC — never added twice.
 * Missing EAC components block the result; nothing is substituted with zero.
 */
import { marginBasisPoints, requireCents, sumCents, type Cents } from './money';
import type { MissingInput } from './scenario';

export type BudgetRecord = {
  contractCents?: number | null;
  actualCostCents?: number | null;
  remainingOpenCommitmentCents?: number | null;
  uncommittedEtcCents?: number | null;
  profitFloorCents?: number | null;
  contingencyReserveCents?: number | null;
  reserveIncludedInEac?: boolean | null;
  /** A stored EAC is cross-checked, never trusted over its components. */
  eacCents?: number | null;
};

export type BudgetView = {
  status: 'complete' | 'conditional' | 'blocked';
  eacCents: Cents | null;
  projectedProfitCents: Cents | null;
  marginBasisPoints: number | null;
  floorCents: Cents | null;
  /** Profit above (positive) or below (negative) the floor. */
  floorHeadroomCents: Cents | null;
  belowFloor: boolean | null;
  reserve: { cents: Cents | null; includedInEac: boolean | null };
  components: { actualCents: Cents | null; openCommitmentCents: Cents | null; uncommittedEtcCents: Cents | null };
  missingInputs: MissingInput[];
  /** Stored figures that disagree with the recomputed ones (surfaced, not silently corrected). */
  discrepancies: string[];
};

const present = (v: number | null | undefined): v is number => v !== null && v !== undefined;

const ASK: Record<string, MissingInput> = {
  actualCostCents: { field: 'actualCostCents', why: 'EAC starts from what has actually been spent.', ask: 'How much has been spent on this job so far?' },
  remainingOpenCommitmentCents: { field: 'remainingOpenCommitmentCents', why: 'Open orders and subcontracts are part of the forecast.', ask: 'What do you still owe on orders and subcontracts already placed?' },
  uncommittedEtcCents: { field: 'uncommittedEtcCents', why: 'Work not yet bought still has to be paid for.', ask: 'What do you expect the rest of the work to cost?' },
  contractCents: { field: 'contractCents', why: 'Profit and margin need the contract value.', ask: 'What is the contract value for this job?' },
};

/** Evaluates a budget record. `extraCostCents` previews a hypothetical cost change without touching the record. */
export function evaluateBudget(record: BudgetRecord, extraCostCents: Cents = 0): BudgetView {
  requireCents(extraCostCents, 'extraCostCents', { allowNegative: true });
  const missing: MissingInput[] = [];
  const read = (field: keyof BudgetRecord): Cents | null => {
    const v = record[field];
    if (!present(v as number | null | undefined)) return null;
    return requireCents(v, field);
  };
  const actual = read('actualCostCents');
  const open = read('remainingOpenCommitmentCents');
  const etc = read('uncommittedEtcCents');
  const contract = read('contractCents');
  const floor = read('profitFloorCents');
  const reserve = read('contingencyReserveCents');
  for (const [field, v] of [['actualCostCents', actual], ['remainingOpenCommitmentCents', open], ['uncommittedEtcCents', etc]] as const) {
    if (v === null) missing.push(ASK[field]);
  }
  const eac = actual !== null && open !== null && etc !== null ? sumCents(actual, open, etc, extraCostCents) : null;
  if (contract === null) missing.push(ASK.contractCents);
  const profit = eac !== null && contract !== null ? contract - eac : null;
  const headroom = profit !== null && floor !== null ? profit - floor : null;

  const discrepancies: string[] = [];
  if (extraCostCents === 0 && present(record.eacCents) && eac !== null && record.eacCents !== eac) {
    discrepancies.push(`Stored EAC ${record.eacCents} differs from components ${eac}`);
  }

  return {
    status: eac === null ? 'blocked' : contract === null ? 'conditional' : 'complete',
    eacCents: eac,
    projectedProfitCents: profit,
    marginBasisPoints: profit !== null && contract !== null ? marginBasisPoints(profit, contract) : null,
    floorCents: floor,
    floorHeadroomCents: headroom,
    belowFloor: headroom === null ? null : headroom < 0,
    reserve: { cents: reserve, includedInEac: record.reserveIncludedInEac ?? null },
    components: { actualCents: actual, openCommitmentCents: open, uncommittedEtcCents: etc },
    missingInputs: missing,
    discrepancies,
  };
}
