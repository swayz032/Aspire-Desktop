/**
 * Cross-surface contracts (Addendum V1.1 §2A, §8). Types + pure helpers only — no pages, no persistence.
 *
 * One engine, different experiences: Portal One explores current operations; Portal Two resolves risks;
 * Portal Three explores growth; the dedicated Service Lab researches and refines a strategy. All of them
 * read the same immutable ScenarioResult. Canvas Desk is later and is NOT referenced here.
 */
import type { ScenarioResult } from './scenario';
import { freezeDeep, stableHash } from './scenario';

/** Immutable reference carried from an Overview preview into the dedicated Service Lab ("Develop this plan"). */
export type ScenarioHandoff = Readonly<{
  handoffId: string;
  scenarioId: string;
  subjectIds: readonly string[];
  baselineRevision: number;
  evidenceIds: readonly string[];
  assumptions: readonly string[];
  selectedPathId: string | null;
  calculationVersion: string;
  resultHash: string;
  createdAsOf: string;
}>;

export type DestinationState = { available: boolean; reason: string };

/** The dedicated Service Lab page is a placeholder: report that honestly; never pretend a plan was saved. */
export const SERVICE_LAB_DESTINATION: DestinationState = Object.freeze({
  available: false,
  reason: 'The dedicated Service Lab workspace is not built yet. This scenario is a local read-only draft.',
});

export function createScenarioHandoff(result: ScenarioResult, selectedPathId: string | null = null): ScenarioHandoff {
  if (selectedPathId && !result.paths.some((p) => p.id === selectedPathId)) throw new Error(`Unknown path ${selectedPathId}`);
  const resultHash = stableHash(result);
  return freezeDeep({
    handoffId: `HO-${stableHash({ scenarioId: result.scenarioId, selectedPathId, resultHash })}`,
    scenarioId: result.scenarioId,
    subjectIds: [...result.provenance.sourceIds],
    baselineRevision: result.baselineRevision,
    evidenceIds: [...new Set(result.paths.flatMap((p) => p.evidenceRefs))],
    assumptions: [...new Set(result.paths.flatMap((p) => p.assumptions))],
    selectedPathId,
    calculationVersion: result.calculationVersion,
    resultHash,
    createdAsOf: result.asOf,
  });
}

/** Destination-side check: a handoff built on an older revision must be re-evaluated, never presented as current. */
export function isHandoffStale(handoff: ScenarioHandoff, currentRevision: number): boolean {
  return handoff.baselineRevision !== currentRevision;
}

/** Portal Two — "What needs my attention?" (contract only; build scope separately approved). */
export type AttentionItem = {
  id: string;
  subjectIds: string[];
  /** Exceptions only — not an operations overview. */
  kind: 'schedule_risk' | 'cost_overrun' | 'supply_delay' | 'compliance_gap' | 'cash_timing';
  potentialLossCents: number | null;
  deadline: string | null;
  scenarioId: string | null;
  /** Corrective options compared with evidence; never executed automatically. */
  optionPathIds: string[];
};

/** Portal Three — "How can I grow my business?" (contract only). Outcomes are conditional ranges. */
export type GrowthOpportunity = {
  id: string;
  kind: 'capacity' | 'new_service' | 'territory' | 'equipment' | 'hiring';
  scenarioId: string | null;
  revenueRangeCents: { low: number; high: number } | null;
  cashRequiredCents: number | null;
  constraints: string[];
};
