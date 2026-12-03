/**
 * Story visuals — the gated visual blocks the curated library components draw inside a Money direction. Every block
 * comes from the Choreography Director + quality gate (composeScene), so the cause steps, dates, option pair and
 * records use the same verified data and approved wording as every other scene. Missing data → null (the direction
 * simply doesn't use that component). Pure.
 */
import type { PrimitiveId, VisualBlock } from '@/lib/magicCanvas/composition';
import type { BusinessWorld } from '../businessWorld';
import { composeScene, type SceneRequest } from '../composition/director';
import { dateLabel, scheduleCopy, ymdIn } from '../copy';
import type { MoneyStory } from './story';

type Of<P extends VisualBlock['primitive']> = Extract<VisualBlock, { primitive: P }>;

export type StoryVisuals = {
  /** Late order → crew waits → wages → profit (Radial Orbital / How It Works / Workflow Tree). */
  cause: Of<'cause-chain'> | null;
  /** The late delivery's dates, led by the job photo (Product Timeline). */
  timeline: Of<'timeline-track'> | null;
  /** When the crew needs it, and when each option would arrive (Service Calendar). */
  arrivals: Of<'timeline-track'> | null;
  /** Wait vs the best switch (Pendulum Wipe / Linear Card). */
  pair: Of<'compare-pair'> | null;
  /** The records behind the decision, the recommended quote opened (Frosted Folder). */
  records: Of<'evidence-list'> | null;
  /** Before / after of the same job, when the job has a labelled second image (Image Comparison). */
  history: Of<'image-compare'> | null;
};

function gated<P extends PrimitiveId>(world: BusinessWorld, req: SceneRequest, primitive: P, visual?: PrimitiveId): Of<P> | null {
  const g = composeScene(world, req, { viewportWidth: 1440, reducedMotion: false, ...(visual ? { visual } : {}) });
  return g.ok && g.plan.visual.primitive === primitive ? (g.plan.visual as Of<P>) : null;
}

export function storyVisuals(world: BusinessWorld, story: MoneyStory): StoryVisuals {
  const id = story.projectId;
  const p = story.problem;
  const cause = p ? gated(world, { intent: 'time_dependency', projectId: id }, 'cause-chain', 'cause-chain') : null;
  const t = p ? gated(world, { intent: 'time_dependency', projectId: id }, 'timeline-track') : null;
  const timeline = t ? { ...t, ...(story.photoAssetId ? { photoAssetId: story.photoAssetId } : {}) } : null;
  const pair = story.options.length >= 2 ? gated(world, { intent: 'compare_outcomes', projectId: id }, 'compare-pair') : null;
  const rec = story.recommendation ? world.quotes.find((q) => q.id === story.recommendation!.optionId) : null;
  const records = story.recommendation
    ? gated(world, { intent: 'evidence', projectId: id, evidenceIds: rec ? [(rec as { evidenceId: string }).evidenceId] : [] }, 'evidence-list')
    : null;
  const history = gated(world, { intent: 'project_history', projectId: id }, 'image-compare');
  // The crew's day and every option's arrival, on one calendar (labels are the options' own titles; dates are data).
  const arrivals: Of<'timeline-track'> | null = p && story.options.length >= 2 ? {
    primitive: 'timeline-track',
    points: [
      { key: 'need', date: dateLabel(p.needIso, story.tz), iso: ymdIn(p.needIso, story.tz), label: scheduleCopy.workDay(p.crew), sub: p.needTask, accent: false },
      ...story.options.map((o) => ({ key: o.id, date: dateLabel(o.arrivesIso, story.tz), iso: ymdIn(o.arrivesIso, story.tz), label: o.kind === 'wait' ? 'Your order' : o.supplier, sub: o.footnote, accent: o.recommended })),
    ],
  } : null;
  return { cause, timeline, arrivals, pair, records, history };
}
