/**
 * Supplier comparison for a project's late material (Portal One "Project and research story").
 * The maths lives in the shared Service Lab engine (`lib/serviceLab`, previewMaterialDelay) — this
 * module only adapts the canvas world to it and keeps the shape the compare panel renders. No parallel
 * calculation: the canvas, Tim and the future Service Lab page read the same result.
 * Quotes stay "unconfirmed" (stock/spec/price); nothing here orders, contacts or approves anything.
 */
import { delayInputsFromWorld, isDelayPreview, previewMaterialDelay, type DelayOption } from '@/lib/serviceLab';
import type { BusinessWorld } from './businessWorld';

export type SupplierOption = DelayOption;

export type SupplierComparison = {
  projectId: string;
  material: string;
  needBy: string;
  needTask: string;
  baselineProfitCents: number;
  options: SupplierOption[];
  bestId: string;
  assumptions: string[];
  /** Immutable Service Lab scenario behind these numbers. */
  scenarioId: string;
};

export function compareSupplierOptions(world: BusinessWorld, projectId: string): SupplierComparison | null {
  const inputs = delayInputsFromWorld(world, projectId);
  if (!inputs) return null;
  const preview = previewMaterialDelay(inputs);
  if (!isDelayPreview(preview)) return null; // a required input is missing → show nothing rather than a guess
  return {
    projectId,
    material: inputs.order.material,
    needBy: preview.needBy,
    needTask: preview.needTask,
    baselineProfitCents: preview.baselineProfitCents,
    options: preview.options,
    bestId: preview.bestId,
    assumptions: inputs.assumptions,
    scenarioId: preview.result.scenarioId,
  };
}
