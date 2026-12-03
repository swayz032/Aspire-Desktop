/**
 * Portal One read model on the client: the local demo world served by /api/dev/magic-canvas/world.
 * Domain facts stay as the server sends them; this file only adds display wording.
 */
import { useEffect, useState } from 'react';
import { ANCHOR_RETRY_DELAYS_MS, needsAnchorRetry } from './anchorRetry';
import { useAuthFetch } from '@/lib/authenticatedFetch';
import type { CrewRef, OrderRef, ScheduleEntry } from './projectInsight';

export type ProjectHealth = 'on_track' | 'attention' | 'watch' | 'unknown';
export type ProjectLifecycle = 'active' | 'upcoming' | 'completed';

export type ProjectAnchor =
  | { geocodeState: 'resolved'; lat: number; lng: number; schematicXY: [number, number] }
  | { geocodeState: 'unresolved'; reason: string; schematicXY: [number, number] };

export type BusinessProject = {
  id: string;
  name: string;
  type: string;
  lifecycle: ProjectLifecycle;
  health: ProjectHealth;
  progressPercent: number;
  currentTask: string;
  nextMilestone: string;
  nextMilestoneDate: string;
  heroAssetId: string;
  anchor: ProjectAnchor;
  /** The job site's street address (shown once, in the Overview's type line). */
  address?: string;
};

export type BusinessWorld = {
  mode: 'local_demo';
  synthetic: true;
  companyName: string;
  timezone: string;
  asOf: string;
  revision: number;
  projects: BusinessProject[];
  /** Labelled alternate images (never a job's current photo): `view` says what each one shows. */
  alternateAssets?: AlternateAsset[];
  schedule: ScheduleEntry[];
  crews: Array<CrewRef & { skills: string[]; loadedHourlyRatePerWorkerCents?: number }>;
  orders: OrderRef[];
  budgets: BudgetRef[];
  quotes: QuoteRef[];
  equipment: EquipmentRef[];
  evidence: EvidenceRef[];
  delayScenario: DelayScenarioRef;
  /** Fictional planning estimates for what-if previews (null when the route omits them). */
  workforcePlanning: WorkforcePlanning | null;
  suppliers: SupplierRef[];
};

export type WorkforcePlanning = {
  basis: string; asOf: string; hoursPerDay: number; workingDays: string[]; holidays?: string[];
  addedWorkerProductivity: { sameTrade: number; note: string };
  projects: Record<string, { remainingLaborHours: number; requiredSkills: string[]; leadAvailable: boolean }>;
};
export type SupplierRef = { id: string; name: string; anchor: ProjectAnchor };
/** 'future_concept' = planned work on an upcoming job; 'completed_alternate' = another finish for a completed job. */
export type AlternateAsset = { assetId: string; projectId: string; view: 'future_concept' | 'completed_alternate' | string };

export type BudgetRef = {
  id?: string; contingencyReserveCents?: number; reserveIncludedInEac?: boolean;
  projectId: string; currency: string; contractCents: number; actualCostCents: number; remainingOpenCommitmentCents: number;
  uncommittedEtcCents: number; eacCents: number; projectedProfitCents: number; profitFloorCents: number; marginBasisPoints: number;
  definition: string; asOf: string;
};
export type QuoteRef = {
  /** null = the supplier has not quoted a price yet (research often returns delivery before price). Never treat as $0. */
  id: string; projectId: string; supplierId: string; material: string; priceCents: number | null; estimatedDelivery: string; availability: string;
  specMatch: string; evidenceId: string; supplierName: string;
};
export type EquipmentRef = { id: string; name: string; projectId: string; crewId: string; state: string };
export type EvidenceRef = { id: string; type: string; subjectId: string; claim: string; asOf: string };
export type DelayScenarioRef = {
  projectId: string; orderId: string; scheduleId: string; crewId: string; affectedWorkers: number; affectedHoursPerWorker: number;
  loadedRateCents?: number; potentialIdleCostCents: number; alternativeQuoteId: string; alternativePremiumCents: number; netPotentialAvoidedCostCents: number;
  baselineProfitCents: number; delayProfitCents: number; replacementProfitCents: number; assumptions: string[]; recommendation: string;
};

export type WorldState =
  | { status: 'loading' }
  | { status: 'ready'; world: BusinessWorld }
  | { status: 'unavailable'; message: string };

export type StatusTone = 'good' | 'risk' | 'watch' | 'neutral' | 'upcoming' | 'done';

const shortDate = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/** One concise status line in plain words. Lifecycle and health stay separate; never colour alone. */
export function projectStatus(p: BusinessProject): { label: string; tone: StatusTone } {
  if (p.lifecycle === 'completed') return { label: 'Completed', tone: 'done' };
  if (p.lifecycle === 'upcoming') return { label: `Upcoming · starts ${shortDate(p.nextMilestoneDate)}`, tone: 'upcoming' };
  const progress = `${p.progressPercent}% done`;
  switch (p.health) {
    case 'on_track': return { label: `On track · ${progress}`, tone: 'good' };
    case 'attention': return { label: `At risk · ${progress}`, tone: 'risk' }; // Portal Two owns "what needs my attention"
    case 'watch': return { label: `Watch · ${progress}`, tone: 'watch' };
    default: return { label: `Status unknown · ${progress}`, tone: 'neutral' };
  }
}

/**
 * Bundled project photos, fetched with the session token (an <img> can't send it) and exposed as
 * object URLs. A missing photo simply stays absent; the bubble keeps a neutral placeholder.
 */
export function useProjectPhotos(projects: BusinessProject[] | null, alternates: readonly AlternateAsset[] = []): Record<string, string> {
  const { authenticatedFetch } = useAuthFetch();
  const [urls, setUrls] = useState<Record<string, string>>({});
  const ids = projects ? [...projects.map((p) => p.heroAssetId), ...alternates.map((a) => a.assetId)].join('|') : '';

  useEffect(() => {
    if (!ids) return;
    const controller = new AbortController();
    const created: string[] = [];
    void Promise.all(ids.split('|').map(async (assetId) => {
      try {
        const response = await authenticatedFetch(`/api/dev/magic-canvas/assets/${encodeURIComponent(assetId)}`, { signal: controller.signal });
        if (!response.ok) return;
        const url = URL.createObjectURL(await response.blob());
        if (controller.signal.aborted) { URL.revokeObjectURL(url); return; }
        created.push(url);
        setUrls((prev) => ({ ...prev, [assetId]: url }));
      } catch { /* photo stays absent */ }
    }));
    return () => {
      controller.abort();
      created.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [authenticatedFetch, ids]);

  return urls;
}

export function useBusinessWorld(): WorldState {
  const { authenticatedFetch } = useAuthFetch();
  const [state, setState] = useState<WorldState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let retryTimer = 0;
    (async () => {
      try {
        const response = await authenticatedFetch('/api/dev/magic-canvas/world', { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setState({
            status: 'unavailable',
            message: response.status === 404 ? 'Demo jobs aren’t enabled on this server.'
              : response.status === 401 ? 'Sign in again to see your jobs.'
              : 'Your jobs couldn’t load. Try again shortly.',
          });
          return;
        }
        const world = (await response.json()) as BusinessWorld;
        if (controller.signal.aborted) return;
        // Keep the current view if a retry still has nothing located (no needless remount of the fallback).
        setState((prev) => (attempt > 0 && prev.status === 'ready' && needsAnchorRetry(world) ? prev : { status: 'ready', world }));
        const delay = ANCHOR_RETRY_DELAYS_MS[attempt];
        if (delay !== undefined && needsAnchorRetry(world)) {
          retryTimer = window.setTimeout(() => setAttempt((n) => n + 1), delay);
        }
      } catch {
        if (!controller.signal.aborted && attempt === 0) setState({ status: 'unavailable', message: 'Your jobs couldn’t load. Try again shortly.' });
      }
    })();
    return () => { controller.abort(); window.clearTimeout(retryTimer); };
  }, [authenticatedFetch, attempt]);

  return state;
}
