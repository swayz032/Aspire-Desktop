/**
 * Recipes — combinations of components into ONE guided experience (CHOREOGRAPHY_AND_TYPOGRAPHY "Signature recipes";
 * MASTER_SPEC MC-02 anti-slideshow; founder 2026-12-02: "we have the components for a reason — to combine them into an
 * experience… not a slideshow"). A recipe is an ordered list of movements on the SAME persistent stage: the scene's answer
 * (headline) stays, and each movement is a different component telling the next part of the same story. Tim's beats walk
 * through the movements; every movement is built from gated plans (no invented data). Pure.
 */
import type { VisualBlock } from '@/lib/magicCanvas/composition';
import type { BusinessWorld } from '../businessWorld';
import type { PresentationId } from '../presentations/presentationRegistry';
import { composeScene, type ComposeContext, type SceneRequest } from './director';

export type Movement = { visual: VisualBlock; presentation: PresentationId; caption?: string };

const visualOf = (world: BusinessWorld, req: SceneRequest, ctx: ComposeContext): VisualBlock | null => {
  const g = composeScene(world, req, ctx);
  return g.ok ? g.plan.visual : null;
};

export function recipeFor(world: BusinessWorld, req: SceneRequest, ctx: ComposeContext): Movement[] {
  const steps: (Movement | null)[] = [];
  const add = (visual: VisualBlock | null, presentation: PresentationId) => { if (visual) steps.push({ visual, presentation }); };
  const id = req.projectId;
  const delayJob = world.delayScenario?.projectId === id;
  const timeline = () => visualOf(world, { intent: 'time_dependency', projectId: id }, ctx);
  const chain = () => (delayJob ? visualOf(world, { intent: 'time_dependency', projectId: id }, { ...ctx, visual: 'cause-chain' }) : null);
  const money = (scenario?: 'baseline' | 'delay' | 'switch') => visualOf(world, { intent: 'cost_composition', projectId: id, ...(scenario ? { scenario } : {}) }, ctx);
  const options = () => visualOf(world, { intent: 'compare_outcomes', projectId: id }, ctx);

  switch (req.intent) {
    case 'time_dependency': {
      const t = timeline();
      add(t, 'product-timeline');
      if (t && t.primitive === 'timeline-track' && t.points.every((p) => !!p.iso)) add(t, 'service-calendar');
      if (delayJob) { add(chain(), 'orbital'); add(money('delay'), 'default'); }
      break;
    }
    case 'cost_composition':
      add(money(req.scenario), 'default');
      if (delayJob) { add(chain(), 'how-it-works'); add(options(), 'default'); }
      break;
    case 'compare_outcomes':
      add(options(), 'default');
      if (delayJob) add(chain(), 'orbital');
      break;
    case 'evidence': {
      const ev = visualOf(world, req, ctx);
      if (req.evidenceIds?.length) { add(ev, 'frosted-folder'); add(ev, 'drag-cards'); } else { add(ev, 'works-wheel'); add(ev, 'stacking-cards'); }
      break;
    }
    case 'workforce_move':
      add(visualOf(world, req, ctx), 'glass-crews');
      add(visualOf(world, { intent: 'time_dependency', projectId: id }, ctx), 'service-calendar');
      break;
    case 'project_history':
      add(visualOf(world, req, ctx), 'image-compare');
      add(timeline(), 'product-timeline');
      break;
  }
  // Only movements whose visual the chosen component can draw (e.g. a calendar needs real dates).
  return steps.filter((s): s is Movement => s !== null).filter((s) => s.presentation !== 'service-calendar' || (s.visual.primitive === 'timeline-track' && s.visual.points.every((p) => !!p.iso)));
}

/** Which movement and inner beat a recipe-level beat lands on. `undefined` = settled on the LAST movement. */
export function locateBeat(counts: readonly number[], beat: number | undefined): { movement: number; inner: number | undefined } {
  if (counts.length === 0) return { movement: 0, inner: undefined };
  if (beat === undefined) return { movement: counts.length - 1, inner: undefined };
  let b = Math.max(0, Math.floor(beat));
  for (let m = 0; m < counts.length; m += 1) {
    if (b < counts[m]) return { movement: m, inner: b };
    b -= counts[m];
  }
  return { movement: counts.length - 1, inner: undefined };
}
