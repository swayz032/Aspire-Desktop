import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { setCanvasInterceptor, type CanvasAck, type LeadScene } from '@/lib/magicCanvas/canvasBridge';
import { GuidedStage, buildGuidedScene, guidedStyles, type GuidedHandle, type GuidedKind, type GuidedScene } from './guided/GuidedStage.web';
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
const APPLIED: CanvasAck = { status: 'applied' };
const CANCELLED: CanvasAck = { status: 'cancelled' };
const UNAVAILABLE: CanvasAck = { status: 'failed', code: 'CANVAS_UNAVAILABLE' };

function createAcknowledgement() {
  let finish!: (ack: CanvasAck) => void;
  const ack = new Promise<CanvasAck>((resolve) => { finish = resolve; });
  return { ack, finish };
}

type GuidedOpening = {
  type: 'guided';
  scene: GuidedScene;
  intent: LeadScene['intent'] | 'workforce';
  key: number;
} & ReturnType<typeof createAcknowledgement>;
type CanvasView = GuidedOpening | ({ type: 'map' } & ReturnType<typeof createAcknowledgement>);

export function BusinessCanvas({ fullscreen = false }: { fullscreen?: boolean }) {
  const focused = useIsFocused();
  const voice = useTestTimVoice(focused && !fullscreen);
  const world = useBusinessWorld();
  const photos = useProjectPhotos(world.status === 'ready' ? world.world.projects : null, world.status === 'ready' ? world.world.alternateAssets ?? [] : []);
  const worldNow = useRef(world);
  worldNow.current = world;
  const [view, setView] = useState<CanvasView | null>(null);
  const viewNow = useRef<CanvasView | null>(null);
  const guidedHandle = useRef<GuidedHandle | null>(null);
  const lastProject = useRef<string | null>(null);
  const openingKey = useRef(0);
  const guided = view?.type === 'guided' ? view : null;

  const switchView = useCallback((next: CanvasView | null, previousAck = CANCELLED) => {
    viewNow.current?.finish(previousAck);
    viewNow.current = next;
    setView(next);
  }, []);

  useEffect(() => {
    if (!focused || fullscreen || (voice.state === 'idle' && viewNow.current?.type === 'guided')) switchView(null);
  }, [switchView, voice.state, focused, fullscreen]);
  useEffect(() => { if (world.status !== 'ready') switchView(null, UNAVAILABLE); }, [switchView, world.status]);
  useEffect(() => {
    if (view?.type === 'map' && viewNow.current === view) {
      viewNow.current = null;
      view.finish(world.status === 'ready' ? APPLIED : UNAVAILABLE);
    }
  }, [view, world.status]);

  useEffect(() => {
    if (!focused || fullscreen) return;

    function openScene(kind: GuidedKind, projectId: string, intent: GuidedOpening['intent']) {
      const state = worldNow.current;
      if (state.status !== 'ready') return UNAVAILABLE;
      if (!state.world.projects.some((p) => p.id === projectId)) {
        return { status: 'rejected', code: 'UNKNOWN_TARGET' } satisfies CanvasAck;
      }
      const current = viewNow.current;
      if (current?.type === 'guided' && current.scene.kind === kind && current.scene.story.projectId === projectId && current.intent === intent) return current.ack;
      const scene = buildGuidedScene(state.world, kind, projectId);
      if (!scene) return { status: 'rejected', code: 'NO_GUIDED_SCENE' } satisfies CanvasAck;

      const opening: GuidedOpening = { ...createAcknowledgement(), type: 'guided', scene, intent, key: ++openingKey.current };
      switchView(opening);
      const timer = window.setTimeout(() => {
        if (viewNow.current === opening) switchView(null, { status: 'failed', code: 'SCENE_NOT_READY' });
      }, 5000);
      void opening.ack.then(() => window.clearTimeout(timer));
      return opening.ack;
    }

    const unregister = setCanvasInterceptor({
      // The map is the default: Tim's opening never puts a guided scene up. He opens one only by asking for it (set_lens).
      lead: (scene) => {
        lastProject.current = scene.projectId;
        return null;
      },
      async context() {
        let current = viewNow.current;
        while (current) {
          const ack = await current.ack;
          if (viewNow.current === current) {
            if (current.type !== 'guided' || ack.status !== 'applied') return null;
            const detail = guidedHandle.current?.context();
            if (!detail) return null;
            const { kind, story } = current.scene;
            return {
              status: 'ok',
              view: 'guided_scene',
              subjectId: story.projectId,
              lens: kind === 'schedule' || kind === 'workforce' ? kind : 'jobs',
              scene: { ...detail, kind, intent: current.intent, subjectId: story.projectId, headline: story.name },
              visibleProjectIds: [story.projectId],
            };
          }
          current = viewNow.current;
        }
        return null;
      },
      dispatch(command) {
        const current = viewNow.current;
        const open = current?.type === 'guided' ? current : null;
        if (command.action === 'set_lens' && command.lens !== 'jobs') {
          const state = worldNow.current;
          const projectId = open?.scene.story.projectId ?? lastProject.current ?? (state.status === 'ready' ? state.world.projects[0]?.id : undefined);
          return projectId ? openScene(command.lens, projectId, command.lens === 'schedule' ? 'time_dependency' : 'workforce') : null;
        }
        const restore = (command.action === 'set_lens' && command.lens === 'jobs') || command.action === 'restore_view' || command.action === 'cancel';
        if (!open) return restore ? current?.ack ?? null : null;
        if (restore) {
          const restoration: CanvasView = { type: 'map', ...createAcknowledgement() };
          switchView(restoration);
          return restoration.ack;
        }
        if ((command.action === 'focus' || command.action === 'camera_focus') && /^P-\d{2}$/.test(command.targetId)) {
          return openScene('job', command.targetId, 'open');
        }
        return open.ack.then((ack) => {
          if (ack.status !== 'applied') return ack;
          if (viewNow.current !== open) return CANCELLED;
          return guidedHandle.current?.dispatch(command) ?? UNAVAILABLE;
        });
      },
    });
    return () => {
      unregister();
      viewNow.current?.finish(CANCELLED);
    };
  }, [switchView, focused, fullscreen]);

  function sceneSettled(opening: GuidedOpening) {
    if (viewNow.current === opening && guidedHandle.current) {
      lastProject.current = opening.scene.story.projectId;
      opening.finish({ status: 'applied', selectedIds: [opening.scene.story.projectId] });
    }
  }

  return (
    <div className={fullscreen ? 'svo svo-canvas svo-canvas-mobile' : 'svo svo-canvas'}>
      <style>{serviceOverviewStyles}{magicStageStyles}{jobsMapStyles}{projectFocusStyles}{canvasControlsStyles}{discoveryStyles}{sceneComposerStyles}{presentationStyles}{entranceCanvasStyles}{guidedStyles}</style>
      <main className="svo-main">
        <MagicStage title="How is my business running?" voiceState={voice.state} getOutputVolume={voice.getOutputVolume}>
          {world.status === 'ready' && guided && (
            <GuidedStage key={guided.key} ref={guidedHandle} world={world.world} photos={photos} scene={guided.scene}
              onSettled={() => sceneSettled(guided)} />
          )}
          {world.status === 'ready' && !guided && <JobsMap operationsReview={magicCanvasFounderReview && !fullscreen} liveMapOnly={fullscreen}
            world={world.world} photos={photos} voice={{ state: voice.state, stop: voice.stop }} />}
          {(magicCanvasFounderReview || fullscreen) && world.status === 'loading' && <p className="mcm-empty" role="status">Loading projects…</p>}
          {world.status === 'unavailable' && <p className="mcm-empty">{world.message}</p>}
        </MagicStage>
      </main>
      {!fullscreen && <TimRail voice={voice} />}
    </div>
  );
}
