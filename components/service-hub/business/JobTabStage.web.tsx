/**
 * A job tab on the whole stage (founder, 2026-12-01). Crew / Schedule / Materials / Money / Files each render as one
 * gated composition through the shared Scene Composer — no photo card, no cramped panel. When the tab has a real
 * alternative (e.g. Money: today's plan / if the delay holds / if you switch) a small switcher sits in the top bar and
 * the figures roll to the new values in place. Tim follows what the owner looks at.
 */
import React, { useMemo, useState } from 'react';
import { emitOwnerAction } from '@/lib/magicCanvas/canvasBridge';
import type { BusinessProject, BusinessWorld } from './businessWorld';
import { SceneComposer } from './composition/SceneComposer.web';
import { TAB_LABEL, canCompareSuppliers, jobTabViews, type JobTab } from './composition/jobTabs';

export function JobTabStage({ tab, project, world, viewportWidth, reduce, onCompareSuppliers }: {
  tab: JobTab;
  project: BusinessProject;
  world: BusinessWorld;
  viewportWidth: number;
  reduce: boolean;
  onCompareSuppliers?: (projectId: string) => void;
}) {
  const views = useMemo(() => jobTabViews(world, project.id, tab, { viewportWidth, reducedMotion: reduce }), [world, project.id, tab, viewportWidth, reduce]);
  const [viewId, setViewId] = useState(views[0]?.id);
  const current = views.find((v) => v.id === viewId) ?? views[0];
  if (!current) return null;
  const pick = (id: string) => {
    if (id === current.id) return;
    setViewId(id);
    const next = views.find((v) => v.id === id);
    if (next) emitOwnerAction(`The owner is looking at "${next.label}" on the ${TAB_LABEL[tab]} tab for ${project.name}.`);
  };
  const action = tab === 'materials' && onCompareSuppliers && canCompareSuppliers(world, project.id)
    ? { label: 'Compare suppliers on the map', onClick: () => onCompareSuppliers(project.id) }
    : undefined;
  return (
    <SceneComposer
      plan={current.plan}
      chrome="job"
      crumb={TAB_LABEL[tab]}
      views={views.map(({ id, label }) => ({ id, label }))}
      view={current.id}
      onView={pick}
      action={action}
    />
  );
}
