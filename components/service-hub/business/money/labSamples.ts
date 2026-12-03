/**
 * Money lab samples — SAMPLE DATA layered over the demo world for the Creative Director Lab only (founder 2026-12-02:
 * "we're using sample data, so make more up when a story needs it"). Adds cost categories and estimate history to every
 * job, a lab-only job that is losing money (never on the map or the job tabs), its records, and the regions of each job
 * photo (crew, materials, equipment…) that make contextual close-ups possible from a single photo.
 * Inputs only: the story engine computes every profit, drift and recovery outcome from them.
 */
import samples from '../../../../dev/magic-canvas-demo/money_lab_samples.json';
import type { BusinessWorld } from '../businessWorld';
import type { AssetSubject, Region, VisualAsset } from '@/lib/magicCanvas/assets';

export type CostCategory = 'materials' | 'labor' | 'equipment' | 'subcontract';
export type CostLine = { category: CostCategory; actualCents: number; committedCents: number; remainingCents: number; lines: { label: string; cents: number }[] };
export type HistoryEntry = { asOf: string; event: 'signed' | 'update'; eacCents: number; drivers?: { category: CostCategory; deltaCents: number; reason: string; evidenceId?: string }[] };
export type RecoverySample = { id: string; kind: 'change-order' | 'substitute' | 'schedule'; title: string; category: CostCategory | 'contract'; deltaCents: number; needs: 'customer' | 'supplier' | 'you'; detail: string; evidenceId?: string };
export type MoneySamples = Record<string, { costLines?: CostLine[]; history?: HistoryEntry[]; recovery?: RecoverySample[] }>;

/** A world that may carry money samples (only the lab's does). */
export type WithMoneySamples = BusinessWorld & { moneySamples?: MoneySamples; imageRegions?: Record<string, Partial<Record<AssetSubject, Region>>> };

const S = samples as unknown as {
  budgets: MoneySamples;
  projects: BusinessWorld['projects'];
  newBudgets: BusinessWorld['budgets'];
  evidence: BusinessWorld['evidence'];
  imageRegions: Record<string, Partial<Record<AssetSubject, Region>>>;
};

/** The demo world + the money samples. Idempotent (a world that already has them is returned as is). */
export function withMoneyLabSamples(world: BusinessWorld): WithMoneySamples {
  const w = world as WithMoneySamples;
  if (w.moneySamples) return w;
  const has = new Set(world.projects.map((p) => p.id));
  return {
    ...world,
    projects: [...world.projects, ...S.projects.filter((p) => !has.has(p.id))],
    budgets: [...world.budgets, ...S.newBudgets.filter((b) => !world.budgets.some((x) => x.projectId === b.projectId))],
    evidence: [...world.evidence, ...S.evidence.filter((e) => !world.evidence.some((x) => x.id === e.id))],
    moneySamples: S.budgets,
    imageRegions: S.imageRegions,
  };
}

/** Lab-only jobs (not on the map): the lab lists them separately. */
export const labOnlyProjectIds = (): string[] => S.projects.map((p) => p.id);

/** The customer's project photos as visual assets, with their regions (sample metadata). */
export function projectPhotoAssets(world: WithMoneySamples, photos: Record<string, string>): VisualAsset[] {
  return world.projects.flatMap((p) => {
    const id = (p as { heroAssetId?: string }).heroAssetId;
    const src = id ? photos[id] : undefined;
    if (!id || !src) return [];
    const regions = world.imageRegions?.[id];
    return [{
      id, src, projectId: p.id, subjects: ['site', ...((regions ? Object.keys(regions) : []) as AssetSubject[])], regions: regions ?? undefined,
      provenance: { origin: 'customer-project', license: 'Customer project photo (sample data: AI-generated demo image)', isCustomerProject: true },
    }];
  });
}
