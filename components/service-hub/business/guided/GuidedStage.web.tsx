/**
 * Tim's guided scenes use the Creative Lab renderers and decision engines.
 * Decisions change only the active demo session.
 */
import React, { useEffect, useImperativeHandle, useMemo, useState, forwardRef } from 'react';
import { useReducedMotion } from 'motion/react';
import type { BusinessWorld } from '../businessWorld';
import type { CanvasAck, CanvasCommand } from '@/lib/magicCanvas/canvasBridge';
import { SceneRise } from '../composition/SceneRise.web';
import { withMoneyLabSamples, projectPhotoAssets } from '../money/labSamples';
import { checkMoneyStory } from '../money/director';
import { buildMoneyStory, type MoneyStory } from '../money/story';
import { MoneyCanvas, moneyCanvasStyles } from '../money/canvas/MoneyCanvas.web';
import { advanceWork, applyCanvasCommand, applyDecision, followUp, startSession, type MoneySession } from '../money/timSync';
import { buildScheduleStory, type ScheduleStory } from '../schedule/story';
import { ScheduleCanvas, scheduleCanvasStyles } from '../schedule/ScheduleCanvas.web';
import { answerLoan, buildWorkforceStory, loanFollowUp, type WorkforceStory } from '../workforce/story';
import { WorkforceCanvas, workforceCanvasStyles, type WorkSession } from '../workforce/WorkforceCanvas.web';
import { buildJobProfileStory, type JobProfileStory } from '../job/story';
import { JobProfileCanvas, jobProfileCanvasStyles } from '../job/JobProfileCanvas.web';

export type GuidedKind = 'job' | 'money' | 'schedule' | 'workforce';
export type GuidedScene =
  | { kind: 'job'; story: JobProfileStory }
  | { kind: 'money'; story: MoneyStory }
  | { kind: 'schedule'; story: ScheduleStory }
  | { kind: 'workforce'; story: WorkforceStory };
export const guidedStyles = [moneyCanvasStyles, scheduleCanvasStyles, workforceCanvasStyles, jobProfileCanvasStyles].join('\n');

export function buildGuidedScene(world: BusinessWorld, kind: GuidedKind, projectId: string): GuidedScene | null {
  switch (kind) {
    case 'job': {
      const story = buildJobProfileStory(world, projectId);
      return story ? { kind, story } : null;
    }
    case 'money': {
      const story = buildMoneyStory(withMoneyLabSamples(world), projectId);
      return story && checkMoneyStory(story).ok ? { kind, story } : null;
    }
    case 'schedule': {
      const story = buildScheduleStory(world, projectId);
      return story ? { kind, story } : null;
    }
    case 'workforce': {
      const story = buildWorkforceStory(world, projectId);
      return story ? { kind, story } : null;
    }
  }
}

export type GuidedHandle = {
  dispatch(cmd: CanvasCommand): CanvasAck;
  context(): { beatIndex: number; beatId: string; chapter: string; decision: MoneySession['decision']; workStep: number };
};

const APPLIED: CanvasAck = { status: 'applied' };
const NOT_HERE: CanvasAck = { status: 'rejected', code: 'INVALID_COMMAND' };

export const GuidedStage = forwardRef<GuidedHandle, {
  world: BusinessWorld;
  photos: Record<string, string>;
  scene: GuidedScene;
  onSettled?: () => void;
}>(function GuidedStage({ world, photos, scene, onSettled }, ref) {
  const reduce = useReducedMotion() ?? false;
  const assets = useMemo(() => projectPhotoAssets(withMoneyLabSamples(world), photos), [world, photos]);
  const [session, setSession] = useState(() => startSession());
  const [work, setWork] = useState<WorkSession>({ beatIndex: 0, decision: 'pending', workStep: 0 });
  const current = scene.kind === 'workforce' ? work : session;
  const lastBeat = scene.story.beats.length - 1;

  useImperativeHandle(ref, () => ({
    dispatch(cmd) {
      if (scene.kind === 'money') {
        const result = applyCanvasCommand(scene.story, session, cmd);
        if (result.ack.status !== 'applied') return NOT_HERE;
        setSession(result.session);
        return APPLIED;
      }
      if (cmd.action !== 'next_beat') return NOT_HERE;
      if (scene.kind === 'workforce') setWork((s) => ({ ...s, beatIndex: Math.min(lastBeat, s.beatIndex + 1) }));
      else setSession((s) => ({ ...s, beatIndex: Math.min(lastBeat, s.beatIndex + 1) }));
      return APPLIED;
    },
    context() {
      const beatIndex = Math.min(lastBeat, current.beatIndex);
      const beat = scene.story.beats[beatIndex];
      return { beatIndex, beatId: beat.id, chapter: beat.chapter, decision: current.decision, workStep: current.workStep };
    },
  }), [scene, session, current, lastBeat]);

  const moneyStory = scene.kind === 'money' ? scene.story : null;
  useEffect(() => {
    if (!moneyStory || session.decision !== 'approved' || session.workStep >= followUp(moneyStory).length - 1) return;
    const timer = window.setTimeout(() => setSession((s) => advanceWork(moneyStory, s)), 1800);
    return () => window.clearTimeout(timer);
  }, [moneyStory, session.decision, session.workStep]);

  const workStory = scene.kind === 'workforce' ? scene.story : null;
  const workLastStep = workStory ? loanFollowUp(workStory).length - 1 : -1;
  useEffect(() => {
    if (work.decision !== 'approved' || work.workStep >= workLastStep) return;
    const timer = window.setTimeout(() => setWork((s) => (
      s.decision === 'approved' ? { ...s, workStep: Math.min(workLastStep, s.workStep + 1) } : s
    )), 1700);
    return () => window.clearTimeout(timer);
  }, [workLastStep, work.decision, work.workStep]);

  const decide = (outcome: Parameters<typeof applyDecision>[2]) => {
    if (scene.kind === 'workforce') {
      setWork((s) => ({ ...s, decision: answerLoan(s.decision, outcome), workStep: outcome === 'reconsider' ? 0 : s.workStep }));
      return;
    }
    const story = scene.kind === 'money' ? scene.story : scene.story.money;
    if (story) setSession((s) => applyDecision(story, s, outcome, 'owner-click').session);
  };

  const jump = (beatIndex: number) => setSession((s) => ({ ...s, beatIndex }));

  return (
    <SceneRise reduce={reduce} onSettled={onSettled}>
      <div className="scn">
        {scene.kind === 'money' && <MoneyCanvas story={scene.story} session={session} assets={assets} mode="guided"
          onDecision={decide} onOwnerJump={(beatIndex) => setSession((s) => ({ ...s, beatIndex, answer: null, evidenceId: null, guidance: 'owner' }))}
          onAsk={(answer) => setSession((s) => ({ ...s, answer, guidance: answer ? 'owner' : s.guidance }))} />}
        {scene.kind === 'job' && <JobProfileCanvas story={scene.story} session={session} assets={assets} mode="guided"
          onDecision={decide} onOwnerJump={jump} />}
        {scene.kind === 'schedule' && <ScheduleCanvas story={scene.story} session={session} assets={assets} mode="guided"
          onDecision={decide} onOwnerJump={jump} />}
        {scene.kind === 'workforce' && <WorkforceCanvas story={scene.story} session={work} assets={assets} mode="guided"
          onDecision={decide} onOwnerJump={(beatIndex) => setWork((s) => ({ ...s, beatIndex }))} />}
      </div>
    </SceneRise>
  );
});
