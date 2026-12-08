/**
 * Service Lab scenario contract (Addendum V1.1 §8) — one immutable result shape powers Magic Canvas
 * previews, Tim's explanations and the future dedicated Service Lab. Results are pure data: no
 * secrets, no raw provider payloads, no commands. Hypothetical results never overwrite actuals.
 */
export const CALCULATION_VERSION = 'service-lab-p0@1.0.0';

export type ScenarioMode = 'fixture' | 'hypothetical';
/** complete = every required input present; conditional = computed under stated assumptions or as a
 *  bound; blocked = a required input is missing or the change is infeasible — no number is invented. */
export type ScenarioStatus = 'complete' | 'conditional' | 'blocked';
export type OutcomeUnit = 'usd_cents' | 'hours' | 'days' | 'basis_points' | 'workers' | 'count';
export type OutcomeBasis = 'computed' | 'upper_bound' | 'lower_bound' | 'missing';

export type Outcome = {
  metric: string;
  unit: OutcomeUnit;
  /** null when the value cannot be computed from the records (see missingInputs). */
  value: number | null;
  basis: OutcomeBasis;
};

export type MissingInput = {
  field: string;
  /** Plain-English reason the result depends on it. */
  why: string;
  /** A short question Tim can ask the owner. */
  ask: string;
};

export type ScenarioPath = {
  id: string;
  label: string;
  feasible: boolean;
  blockers: string[];
  assumptions: string[];
  evidenceRefs: string[];
  outcomes: Outcome[];
};

export type ScenarioResult = {
  scenarioId: string;
  tenantScope: string;
  baselineRevision: number;
  asOf: string;
  mode: ScenarioMode;
  question: string;
  paths: ScenarioPath[];
  /** Headline outcomes for the conclusion-first view. */
  outcomes: Outcome[];
  method: string;
  /** Deterministic P0 methods use no randomness. */
  seed: number | null;
  uncertainty: 'none' | 'conditional';
  missingInputs: MissingInput[];
  status: ScenarioStatus;
  provenance: { sourceIds: string[]; fixtureRevision: number; computedAt: string };
  calculationVersion: string;
};

/** Canonical JSON (sorted keys, no undefined) — the basis for stable scenario IDs and result hashes. */
export function canonicalJson(value: unknown): string {
  const norm = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(norm);
    if (v && typeof v === 'object') {
      return Object.fromEntries(Object.keys(v as Record<string, unknown>).sort()
        .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
        .map((k) => [k, norm((v as Record<string, unknown>)[k])]));
    }
    return v;
  };
  return JSON.stringify(norm(value));
}

/** FNV-1a 64-bit hash of canonical JSON → 16 hex chars. Deterministic across runs and platforms. */
export function stableHash(value: unknown): string {
  const text = canonicalJson(value);
  let h = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  for (let i = 0; i < text.length; i += 1) {
    h ^= BigInt(text.charCodeAt(i));
    h = (h * prime) & 0xffffffffffffffffn;
  }
  return h.toString(16).padStart(16, '0');
}

/** Same inputs, method and version → same scenario ID; any change (incl. revision) → a new one. */
export function makeScenarioId(kind: string, inputs: unknown): string {
  return `SCN-${kind}-${stableHash({ kind, inputs, version: CALCULATION_VERSION })}`;
}

/** Results are frozen so no consumer can mutate a computed scenario in place. */
export function freezeDeep<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value as Record<string, unknown>)) freezeDeep(v);
  }
  return value;
}

export const outcome = (metric: string, unit: OutcomeUnit, value: number | null, basis: OutcomeBasis = value === null ? 'missing' : 'computed'): Outcome =>
  ({ metric, unit, value, basis });
