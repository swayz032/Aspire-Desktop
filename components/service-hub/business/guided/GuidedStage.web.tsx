/**
 * Guided stage — the app's home for Tim's guided scenes (Magic Canvas, 2026-12-03: "guided scenes replace the map while
 * Tim leads"; "this is just demo right now"). Mounted by BusinessCanvas only while Tim has the screen. It drives the same
 * story engines and sessions the lab uses (money/timSync), so Tim's commands and the demo decisions behave identically.
 * Decisions are DEMO only: they change the scene's own state and nothing else (no order, no send, no record).
 */
import React, { useImperativeHandle, useMemo, useState, forwardRef } from 'react';
import type { BusinessWorld } from '../businessWorld';
import type { CanvasAck, CanvasCommand } from '@/lib/magicCanvas/canvasBridge';
import { withMoneyLabSamples, projectPhotoAssets } from '../money/labSamples';
import { buildMoneyStory } from '../money/story';
import { MoneyCanvas, moneyCanvasStyles } from '../money/canvas/MoneyCanvas.web';
import { applyCanvasCommand, applyDecision, startSession, type MoneySession } from '../money/timSync';
import { buildScheduleStory } from '../schedule/story';
import { ScheduleCanvas, scheduleCanvasStyles } from '../schedule/ScheduleCanvas.web';
import { answerLoan, buildWorkforceStory } from '../workforce/story';
import { WorkforceCanvas, workforceCanvasStyles, type WorkSession } from '../workforce/WorkforceCanvas.web';
import { buildJobProfileStory } from '../job/story';
import { JobProfileCanvas, jobProfileCanvasStyles } from '../job/JobProfileCanvas.web';

export type GuidedScene = { kind: 'job' | 'money' | 'schedule' | 'workforce'; projectId: string };
export const guidedStyles = [moneyCanvasStyles, scheduleCanvasStyles, workforceCanvasStyles, jobProfileCanvasStyles].join('\n');

export type GuidedHandle = { dispatch(cmd: CanvasCommand): CanvasAck };

const APPLIED: CanvasAck = { status: 'applied' };
const NOT_HERE: CanvasAck = { status: 'rejected', code: 'INVALID_COMMAND' };

/** Advances a plain beat session (job, schedule, workforce) the way Tim's next_beat does. */
function nextBeat(index: number, count: number): number {
  return Math.min(Math.max(0, count - 1), index + 1);
}

export const GuidedStage = forwardRef<GuidedHandle, { world: BusinessWorld; photos: Record<string, string>; scene: GuidedScene }>(
  function GuidedStage({ world, photos, scene }, ref) {
    const moneyWorld = useMemo(() => withMoneyLabSamples(world), [world]);
    const assets = useMemo(() => projectPhotoAssets(moneyWorld, photos), [moneyWorld, photos]);
    const key = `${scene.kind}:${scene.projectId}`;

    const money = useMemo(() => (scene.kind === 'money' || scene.kind === 'job' ? buildMoneyStory(moneyWorld, scene.projectId) : null), [moneyWorld, scene]);
    const moneyStory = useMemo(() => (scene.kind === 'money' ? buildMoneyStory(moneyWorld, scene.projectId) : null), [moneyWorld, scene]);
    const jobStory = useMemo(() => (scene.kind === 'job' ? buildJobProfileStory(world, scene.projectId) : null), [world, scene]);
    const schedStory = useMemo(() => (scene.kind === 'schedule' ? buildScheduleStory(world, scene.projectId) : null), [world, scene]);
    const workStory = useMemo(() => (scene.kind === 'workforce' ? buildWorkforceStory(world, scene.projectId) : null), [world, scene]);

    // One session per scene (reset when the owner or Tim moves to another job or scene).
    const [moneySession, setMoneySession] = useState<{ key: string; s: MoneySession }>({ key, s: startSession(0) });
    const [jobSession, setJobSession] = useState<{ key: string; s: MoneySession }>({ key, s: startSession(0) });
    const [schedSession, setSchedSession] = useState<{ key: string; s: MoneySession }>({ key, s: startSession(0) });
    const [workSession, setWorkSession] = useState<{ key: string; s: WorkSession }>({ key, s: { beatIndex: 0, decision: 'pending', workStep: 0 } });
    const cur = <T,>(state: { key: string; s: T }, fresh: T): T => (state.key === key ? state.s : fresh);
    const ms = cur(moneySession, startSession(0));
    const js = cur(jobSession, startSession(0));
    const ss = cur(schedSession, startSession(0));
    const ws = cur(workSession, { beatIndex: 0, decision: 'pending' as const, workStep: 0 });

    useImperativeHandle(ref, () => ({
      dispatch(cmd: CanvasCommand): CanvasAck {
        if (cmd.action === 'next_beat') {
          if (scene.kind === 'money' && moneyStory) {
            const r = applyCanvasCommand(moneyStory, ms, cmd);
            if (r.ack.status !== 'applied') return NOT_HERE;
            setMoneySession({ key, s: r.session });
            return APPLIED;
          }
          if (scene.kind === 'job' && jobStory) { setJobSession({ key, s: { ...js, beatIndex: nextBeat(js.beatIndex, jobStory.beats.length) } }); return APPLIED; }
          if (scene.kind === 'schedule' && schedStory) { setSchedSession({ key, s: { ...ss, beatIndex: nextBeat(ss.beatIndex, schedStory.beats.length) } }); return APPLIED; }
          if (scene.kind === 'workforce' && workStory) { setWorkSession({ key, s: { ...ws, beatIndex: nextBeat(ws.beatIndex, workStory.beats.length) } }); return APPLIED; }
          return NOT_HERE;
        }
        // Money's own commands (focus, reveal, present evidence…) run on the money story; other scenes take none.
        if (scene.kind === 'money' && moneyStory) {
          const r = applyCanvasCommand(moneyStory, ms, cmd);
          if (r.ack.status !== 'applied') return NOT_HERE;
          setMoneySession({ key, s: r.session });
          return APPLIED;
        }
        return NOT_HERE;
      },
    }), [scene, key, moneyStory, jobStory, schedStory, workStory, ms, js, ss, ws]);

    const demoDecision = (outcome: 'approve' | 'reject' | 'defer' | 'reconsider') => {
      // DEMO: the decision is recorded on this scene's session only. Nothing is ordered, sent or written.
      if (scene.kind === 'money' && moneyStory) setMoneySession({ key, s: applyDecision(moneyStory, ms, outcome, 'owner-click').session });
      if (scene.kind === 'job' && money) setJobSession({ key, s: applyDecision(money, js, outcome, 'owner-click').session });
      if (scene.kind === 'schedule' && money) setSchedSession({ key, s: applyDecision(money, ss, outcome, 'owner-click').session });
    };

    if (scene.kind === 'money' && moneyStory) {
      return (
        <MoneyCanvas story={moneyStory} session={ms} assets={assets} mode="guided"
          onDecision={demoDecision} onOwnerJump={(n) => setMoneySession({ key, s: { ...ms, beatIndex: n, answer: null } })}
          onAsk={(c) => setMoneySession({ key, s: { ...ms, answer: c } })} />
      );
    }
    if (scene.kind === 'job' && jobStory) {
      return (
        <JobProfileCanvas story={jobStory} session={js} assets={assets} mode="guided"
          onDecision={demoDecision} onOwnerJump={(n) => setJobSession({ key, s: { ...js, beatIndex: n } })} />
      );
    }
    if (scene.kind === 'schedule' && schedStory) {
      return (
        <ScheduleCanvas story={schedStory} session={ss} assets={assets} mode="guided"
          onDecision={demoDecision} onOwnerJump={(n) => setSchedSession({ key, s: { ...ss, beatIndex: n } })} />
      );
    }
    if (scene.kind === 'workforce' && workStory) {
      return (
        <WorkforceCanvas story={workStory} session={ws} assets={assets} mode="guided"
          onDecision={(o) => setWorkSession({ key, s: { ...ws, decision: answerLoan(ws.decision, o), workStep: o === 'reconsider' ? 0 : ws.workStep } })}
          onOwnerJump={(n) => setWorkSession({ key, s: { ...ws, beatIndex: n } })} />
      );
    }
    return <p className="mcm-empty" role="status">This job has no guided scene yet.</p>;
  },
);
