/**
 * Project tabs — the floating remote's Overview / Crew / Schedule / Materials / Money / Files inside a focused job
 * (Magic Canvas V1.1 MANUAL_PROJECT_EXPERIENCE, revised by the founder 2026-12-01). Overview is the photo + this brief;
 * every other tab is a full-stage view (JobTabStage → composition/jobTabs) — no tab content is crammed into a card.
 */
import React from 'react';
import type { BusinessProject } from './businessWorld';
import type { Insight } from './projectInsight';
import { keepTogether, overviewCopy } from './copy';

export type ProjectContext = 'overview' | 'crew' | 'schedule' | 'materials' | 'money' | 'files';
export const PROJECT_CONTEXTS: { value: ProjectContext; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'crew', label: 'Crew' },
  { value: 'schedule', label: 'Schedule' },
  { value: 'materials', label: 'Materials' },
  { value: 'money', label: 'Money' },
  { value: 'files', label: 'Files' },
];


/** Overview: what matters on this job right now, then Now / Next. */
export function OverviewBrief({ project, insight, tz }: { project: BusinessProject; insight: Insight; tz: string }) {
  return (
    <>
      <p className="mpf-insight" data-tone={insight.tone}><i aria-hidden="true" />{keepTogether(insight.text)}</p>
      <dl className="mpf-facts">
        <dt>Now</dt><dd>{project.currentTask}</dd>
        {project.lifecycle !== 'completed' && project.nextMilestoneDate ? <><dt>Next</dt><dd>{overviewCopy.next(project.nextMilestone, project.nextMilestoneDate, tz)}</dd></> : null}
      </dl>
    </>
  );
}
