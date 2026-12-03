import React from 'react';
import { useIsFocused } from '@react-navigation/native';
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
export function BusinessCanvas() {
  const voice = useTestTimVoice(useIsFocused());
  const world = useBusinessWorld();
  const photos = useProjectPhotos(world.status === 'ready' ? world.world.projects : null, world.status === 'ready' ? world.world.alternateAssets ?? [] : []);

  return (
    <div className="svo svo-canvas">
      <style>{serviceOverviewStyles}{magicStageStyles}{jobsMapStyles}{projectFocusStyles}{canvasControlsStyles}{discoveryStyles}{sceneComposerStyles}{presentationStyles}{entranceCanvasStyles}</style>
      <main className="svo-main">
        <MagicStage title="How is my business running?" voiceState={voice.state} getOutputVolume={voice.getOutputVolume}>
          {world.status === 'ready' && <JobsMap operationsReview={magicCanvasFounderReview} world={world.world} photos={photos} voice={{ state: voice.state, stop: voice.stop }} />}
          {magicCanvasFounderReview && world.status === 'loading' && <p className="mcm-empty" role="status">Loading projects…</p>}
          {world.status === 'unavailable' && <p className="mcm-empty">{world.message}</p>}
        </MagicStage>
      </main>
      <TimRail voice={voice} />
    </div>
  );
}
