import React, { useMemo } from 'react';
import { SceneSurface, useSceneFrame, type SceneEnvironment } from '@/lib/magicCanvas/SceneEnvironment.web';
import { WipeTitle, wipeTitleStyles } from '@/components/ui/titles/WipeTitle.web';
import { useReducedMotion } from 'motion/react';
import { projectStatus, type BusinessProject, type BusinessWorld } from './businessWorld';
import type { Lens } from './FloatingRemote.web';

const environment: SceneEnvironment = {
  id: 'operations', asset: { id: 'operations', src: '/magic-canvas-review/operations.webp', provenance: 'generated-sample' },
  anchor: '58% 50%', overlay: 'linear-gradient(90deg,#100f0feb,#100f0f60),linear-gradient(0deg,#121013,transparent 31%)',
  safeZones: { heading: [6, 7, 87, 22], work: [6, 31, 85, 56], lenses: [6, 89, 88, 9] },
  noText: [], light: 'Burnt orange from the right', depth: 'Graphite foreground silhouette with recessed workshop planes',
  foreground: '#f5f5f7', transitionMs: 320, reducedMotion: 'instant',
};

export function OperationsOverview({ world, projects, lens, onOpen }: {
  world: BusinessWorld;
  projects: readonly BusinessProject[];
  lens: Lens;
  onOpen: (id: string) => void;
}) {
  const reduced = useReducedMotion() ?? false;
  const requested = useMemo(() => ({
    environment: { ...environment, id: lens === 'jobs' ? 'operations' : 'operations-' + lens },
    value: { company: world.companyName, projects },
  }), [world.companyName, projects, lens]);
  const frame = useSceneFrame(requested);
  return <div className="ops-review">
    <style>{wipeTitleStyles}{styles}</style>
    <SceneSurface environment={frame.environment}>
      <div className="ops-review-content">
        <p>{frame.value.company} · Sample operation</p>
        <WipeTitle lines={['Run my business']} className="ops-review-title" reduce={reduced} />
        <ul aria-label="Projects">
          {frame.value.projects.map(project => <li key={project.id}>
            <button type="button" onClick={() => onOpen(project.id)}>
              <span><strong>{project.name}</strong><small>{project.currentTask}</small></span>
              <span className="ops-review-status">{projectStatus(project).label}</span>
            </button>
          </li>)}
        </ul>
        {!frame.value.projects.length && <p>No projects in this operation.</p>}
      </div>
    </SceneSurface>
  </div>;
}

const styles = `
.ops-review{position:absolute;inset:0}
.ops-review>.aspire-scene-surface{height:100%}
.ops-review-content{max-height:100%;overflow:auto;position:relative;padding:clamp(22px,4vw,58px) clamp(15px,5vw,64px) 92px}
.ops-review-content>p{color:#d1d1d6;font-size:14px}
.ops-review-title{font-size:clamp(34px,4.2vw,72px);line-height:1.06;letter-spacing:-.04em;margin:8px 0 20px}
.ops-review-content ul{max-width:680px;list-style:none;margin:24px 0 0;padding:0}
.ops-review-content li{border-top:1px solid #ffffff26}
.ops-review-content button{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 0;background:transparent;color:inherit;text-align:left;font:inherit;border:0;width:100%;cursor:pointer}
.ops-review-content button:hover{background:#cc55001a}
.ops-review-content strong,.ops-review-content small{display:block}
.ops-review-content strong{margin-bottom:4px}
.ops-review-content small{color:#d1d1d6;font-size:13px}
.ops-review-status{font-size:13px;color:#f6a568;text-align:right}
`;
