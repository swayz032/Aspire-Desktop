import React, { useEffect, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { setCanvasInterceptor, type LeadScene } from '@/lib/magicCanvas/canvasBridge';
import { GuidedStage, guidedStyles, type GuidedHandle, type GuidedScene } from './guided/GuidedStage.web';
import { magicCanvasFounderReview } from '@/lib/magicCanvas/founderReview';
import { serviceOverviewStyles } from '@/components/service-hub/overview/serviceOverviewStyles';
import { TimRail } from '@/components/service-hub/overview/ServiceOverview.web';
import { useTestTimVoice } from '@/hooks/useTestTimVoice.web';
import { MagicStage } from './MagicStage.web';
import { magicStageStyles } from './magicStageStyles';
import { jobsMapStyles } from './jobsMapStyles';
import { projectFocusStyles } from './projectFocusStyles';
import { canvasControlsStyles } from './canvasControlsStyles';
import { sceneComposerStyles } from './composition/SceneComposer.web';
import { discoveryStyles } from './discoveryStyles';
import { presentationStyles } from './presentations/index.web';
import { entranceCanvasStyles } from './entrances/index.web';
import { JobsMap } from './JobsMap.web';
import { useBusinessWorld, useProjectPhotos } from './businessWorld';

/**
 * Service Hub Portal One — "How is my business running?" (Magic Canvas V1.1).
 *
 * Same frame as the Service Hub Overview: the main column is the Magic Canvas stage (in place of
 * the portal deck) and Tim's two rails stay to the right, outside the canvas. The stage opens on
 * Living Geography: the 3D map of active and upcoming jobs with liquid-glass Spatial Bubbles.
 */
const LEAD_KIND: Record<LeadScene['intent'], GuidedScene['kind']> = {
  open: 'job', cost_composition: 'money', compare_outcomes: 'money', evidence: 'money', time_dependency: 'schedule',
};

export function BusinessCanvas() {
  const voice = useTestTimVoice(useIsFocused());
  const world = useBusinessWorld();
  const photos = useProjectPhotos(world.status === 'ready' ? world.world.projects : null, world.status === 'ready' ? world.world.alternateAssets ?? [] : []);
  // Tim's guided scene: null = the manual map (unchanged). Opened by Tim's lead or lens; closed when he stops.
  const [guided, setGuided] = useState<GuidedScene | null>(null);
  const guidedNow = useRef<GuidedScene | null>(null);
  guidedNow.current = guided;
  const guidedHandle = useRef<GuidedHandle | null>(null);
  const lastProject = useRef<string | null>(null);

  useEffect(() => { if (voice.state === 'idle') setGuided(null); }, [voice.state]);

  useEffect(() => setCanvasInterceptor({
    lead(scene) {
      lastProject.current = scene.projectId;
      setGuided({ kind: LEAD_KIND[scene.intent], projectId: scene.projectId });
      return { status: 'applied' };
    },
    dispatch(command) {
      const open = guidedNow.current;
      if (!open) {
        // The map keeps every command, except the two lenses that open a guided scene.
        if (command.action === 'set_lens' && (command.lens === 'schedule' || command.lens === 'workforce') && world.status === 'ready') {
          const projectId = lastProject.current ?? world.world.projects[0]?.id;
          if (!projectId) return null;
          setGuided({ kind: command.lens, projectId });
          return { status: 'applied' };
        }
        return null;
      }
      if (command.action === 'set_lens' && command.lens === 'jobs') { setGuided(null); return { status: 'applied' }; }
      if (command.action === 'restore_view' || command.action === 'cancel') { setGuided(null); return { status: 'applied' }; }
      if ((command.action === 'focus' || command.action === 'camera_focus') && /^P-\d{2}$/.test(command.targetId)) {
        lastProject.current = command.targetId;
        setGuided({ kind: 'job', projectId: command.targetId });
        return { status: 'applied' };
      }
      return guidedHandle.current?.dispatch(command) ?? { status: 'rejected', code: 'INVALID_COMMAND' };
    },
  }), [world]);

  return (
    <div className="svo svo-canvas">
      <style>{serviceOverviewStyles}{magicStageStyles}{jobsMapStyles}{projectFocusStyles}{canvasControlsStyles}{discoveryStyles}{sceneComposerStyles}{presentationStyles}{entranceCanvasStyles}{guidedStyles}</style>
      <main className="svo-main">
        <MagicStage title="How is my business running?" voiceState={voice.state} getOutputVolume={voice.getOutputVolume}>
          {world.status === 'ready' && guided && (
            <GuidedStage ref={guidedHandle} world={world.world} photos={photos} scene={guided} />
          )}
          {world.status === 'ready' && !guided && <JobsMap operationsReview={magicCanvasFounderReview} world={world.world} photos={photos} voice={{ state: voice.state, stop: voice.stop }} />}
          {magicCanvasFounderReview && world.status === 'loading' && <p className="mcm-empty" role="status">Loading projects…</p>}
          {world.status === 'unavailable' && <p className="mcm-empty">{world.message}</p>}
        </MagicStage>
      </main>
      <TimRail voice={voice} />
    </div>
  );
}
