/**
 * Workforce canvas — the guided Workforce as ONE stage (founder 2026-12-02: "I don't drag nothing, Tim moves
 * everything"). Every gesture is Tim's, timed to his beats; the owner never has to touch anything:
 *   people  Drag Cards (21st.dev #4311): Tim picks up each crew's card in turn and ends holding the one that matters
 *   free    the crew close-up (Image Reveal, no words on the picture) beside the day they can't work
 *   lend    Glass Crews (21st.dev #10616): the help travels from one job's card to the other's
 *   ways    Works Wheel (21st.dev #28371): Tim turns the drum from one way to the next
 *   board   the Schedule board, with the loan on Thursday
 *   decide  an explicit answer only (Glowing Shadow once on approval; the Progressive Flux Loader shows Tim's real
 *           follow-up and stops at "waiting for … to confirm" — never "done")
 * Between chapters the scene is replaced through the shared library cuts; bad news glitches.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { chooseImagery, projectPhotoProvider, type VisualAsset } from '@/lib/magicCanvas/assets';
import { workforceStoryCopy as W } from '../copy';
import { Amount, CrewGlyphs, Say, fade, partsStyles, scopeMoney } from '../money/parts.web';
import { Photo, StageLight, stageStyles, useStageSize } from '../money/canvas/stage.web';
import type { DecisionStatus } from '../money/timSync';
import { CUT_MS, SceneCut, cutStyles, glitchFilter, type Cut, type CutKind } from '../stagekit/SceneCut.web';
import { StoryRail } from '../stagekit/StoryRail.web';
import { StageRing, stageRingStyles } from '../stagekit/StageRing.web';
import { DragCards } from '../presentations/DragCards.web';
import { GlassCrews } from '../presentations/GlassCrews.web';
import { WorksWheel } from '../presentations/WorksWheel.web';
import { presentationStyles } from '../presentations/index.web';
import { WeekBoard, scheduleCanvasStyles } from '../schedule/ScheduleCanvas.web';
import { GlowingShadow, glowingShadowStyles } from '@/components/ui/GlowingShadow.web';
import { ProgressiveFluxLoader, progressiveFluxLoaderStyles } from '@/components/ui/ProgressiveFluxLoader.web';
import { canvasTypeCss } from '../composition/canvasType';
import { loanFollowUp, type WorkBeat, type WorkforceStory } from './story';

/** The cards carry words only — no pictures behind them. */
const NO_PHOTOS: Record<string, string> = {};

export type WorkSession = { beatIndex: number; decision: DecisionStatus; workStep: number };

export function workforceCutFor(from: WorkBeat, to: WorkBeat): CutKind | null {
  if (from.id === to.id) return null;
  if (from.chapter === 'ways' && to.chapter === 'ways') return null; // the wheel turns
  if (from.chapter === 'people' && to.chapter === 'free') return 'glitch'; // the bad news
  if (to.chapter === 'lend' || to.chapter === 'decide') return 'circle';
  return 'ink';
}

export function WorkforceCanvas({ story, session, onDecision, assets, mode, onOwnerJump, reducedMotion }: {
  story: WorkforceStory; session: WorkSession; onDecision?: (a: 'approve' | 'reject' | 'defer' | 'reconsider') => void;
  assets: readonly VisualAsset[]; mode: 'guided' | 'manual'; onOwnerJump: (i: number) => void; reducedMotion?: boolean;
}) {
  const osReduce = useReducedMotion() ?? false;
  const reduce = reducedMotion ?? osReduce;
  const root = useRef<HTMLElement | null>(null);
  const stage = useStageSize(root);
  const wanted = Math.min(story.beats.length - 1, Math.max(0, session.beatIndex));
  const [shown, setShown] = useState(wanted);
  const [cut, setCut] = useState<Cut | null>(null);
  const [glitch, setGlitch] = useState(0);
  const [shotGen, setShotGen] = useState(0);
  const runs = useRef(0);
  useEffect(() => {
    if (shown === wanted) return undefined;
    const kind = reduce ? null : workforceCutFor(story.beats[shown], story.beats[wanted]);
    if (!kind) { setShown(wanted); return undefined; }
    runs.current += 1;
    const R = root.current?.getBoundingClientRect();
    setCut({ kind, phase: 'cover', x: (R?.width ?? 1600) * 0.7, y: (R?.height ?? 700) * 0.55, run: runs.current });
    const t1 = window.setTimeout(() => { setShown(wanted); setShotGen((g) => g + 1); setCut((c) => (c ? { ...c, phase: 'reveal' } : c)); }, CUT_MS[kind].cover);
    const t2 = window.setTimeout(() => setCut(null), CUT_MS[kind].cover + CUT_MS[kind].reveal + 40);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, story.projectId, reduce]);

  const beat = story.beats[shown];
  const loan = story.loan;
  // Tim's hands on the cards: one crew picked up after another (his gesture, not a timer the owner has to watch for).
  const [pick, setPick] = useState(0);
  useEffect(() => {
    if (beat.chapter !== 'people') return undefined;
    const last = story.crews.items.length - 1;
    if (reduce) { setPick(last); return undefined; }
    setPick(0);
    const id = window.setInterval(() => setPick((p) => (p >= last ? p : p + 1)), 1100);
    return () => window.clearInterval(id);
  }, [beat.chapter, shotGen, reduce, story.crews.items.length]);

  const providers = useMemo(() => [projectPhotoProvider(assets)], [assets]);
  const crewPhoto = chooseImagery({ subject: 'crew', projectId: story.projectId }, providers);
  const pictured = (beat.chapter === 'free' || beat.chapter === 'decide') && crewPhoto.kind === 'photo';
  const side = beat.chapter === 'decide' ? 'right' : 'left';
  const say = beat.chapter === 'free' ? (pictured ? { left: '56%', top: '10%', width: '39%' } : { left: '5%', top: '12%', width: '50%' })
    : beat.chapter === 'people' || beat.chapter === 'ways' ? { left: '5%', top: '14%', width: '40%' }
      : beat.chapter === 'decide' ? { left: '5%', top: '9%', width: '41%' }
        : { left: '5%', top: '8%', width: '86%' };

  return (
    <section ref={root} className="mny mc wfc" data-qa="workforce" data-beat={beat.id} data-chapter={beat.chapter} data-mode={mode} data-photo={pictured ? side : 'off'} aria-label={`Your crews and ${story.name}`}>
      <div className="mc-scene" style={glitch > 0.01 ? { filter: glitchFilter(glitch), opacity: 1 - glitch * 0.85, transform: `translateX(${(Math.sin(glitch * 40) * glitch * 6).toFixed(1)}px)` } : undefined}>
        <React.Fragment key={`shot${shotGen}`}>
          <StageLight tone={beat.chapter === 'free' ? 'neutral' : 'warm'} reduce={reduce} workshop={false} />
          {pictured && crewPhoto.kind === 'photo' && <Photo shot={{ mode: 'closeup', subject: 'crew', side }} imagery={crewPhoto} stage={stage} reduce={reduce} firstOpen={false} />}
          <p className="mc-corner">{story.name}</p>
        </React.Fragment>
        {beat.chapter === 'people' && story.schedule?.money?.progressPercent != null && (
          <StageRing key={`ring${shotGen}`} value={story.schedule.money.progressPercent} name={story.name} stageHeight={stage.h} reduce={reduce} place={{ left: '5%', bottom: '9%' }} />
        )}
        {(beat.chapter === 'people' || beat.chapter === 'watch') && (
          <div className="wfc-right"><DragCards v={story.crews} reduce={reduce} beat={pick} photos={NO_PHOTOS} /></div>
        )}
        {beat.chapter === 'free' && loan && (
          <motion.div className="wfc-free" data-pictured={pictured} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={fade(reduce, 0.7)}>
            <p className="wfc-free-n mny-num"><Amount cents={loan.preview.waitCostCents} from={0} reduce={reduce} delay={0.9} /></p>
            <CrewGlyphs workers={loan.people} tone="risk" label={W.freeSupport(loan.preview.waitCostCents)} />
          </motion.div>
        )}
        {beat.chapter === 'lend' && loan && <div className="wfc-wide"><GlassCrews v={loan.pair} reduce={reduce} photos={NO_PHOTOS} /></div>}
        {beat.chapter === 'ways' && loan && <div className="wfc-right"><WorksWheel v={loan.ways} reduce={reduce} beat={beat.inner ?? 0} photos={NO_PHOTOS} /></div>}
        {beat.chapter === 'board' && loan && story.schedule && (
          <WeekBoard story={story.schedule} board={loan.board} reduce={reduce} ghosts spare={story.schedule.ripple?.spareAfter ?? null} focusTask={story.schedule.problem?.taskId ?? null} />
        )}
        {beat.chapter === 'decide' && loan && (
          <>
            <LoanDecision story={story} session={session} reduce={reduce} onDecision={onDecision} />
          </>
        )}
        <Say key={`say${shotGen}`} beat={{ ...beat, chapter: 'job' } as never} reduce={reduce} place={say} rolling hideSupport={beat.chapter === 'free'} hideCaveat={beat.chapter === 'decide'} />
      </div>
      <SceneCut cut={cut} stage={stage} onAmp={setGlitch} />
      <StoryRail beats={story.beats.map((b) => ({ chapter: b.chapter }))} beatIndex={wanted}
        chapterLabel={(c) => W.chapters[c as keyof typeof W.chapters] ?? c} onJump={onOwnerJump} ariaLabel="Workforce story chapters" />
      {story.demo && <span className="mny-chip">Sample data</span>}
    </section>
  );
}

function LoanDecision({ story, session, reduce, onDecision }: { story: WorkforceStory; session: WorkSession; reduce: boolean; onDecision?: (a: 'approve' | 'reject' | 'defer' | 'reconsider') => void }) {
  const loan = story.loan!;
  const steps = loanFollowUp(story);
  const state = session.decision;
  const status = state === 'approved' ? W.status.approved(loan.crew) : state === 'rejected' ? W.status.rejected(loan.crew) : state === 'deferred' ? W.status.deferred : null;
  return (
    <div className="wfc-decide" data-state={state}>
      {state === 'pending' ? (
        <>
          <p className="wfc-decide-t">{W.decideTitle(loan.crew, loan.to)}</p>
          <p className="mny-caveat">{story.beats.find((b) => b.chapter === 'decide')?.caveat}</p>
          <div className="mm-decide-act">
            <button type="button" className="mny-btn" data-variant="primary" onClick={() => onDecision?.('approve')}>{W.primary}</button>
            <button type="button" className="mny-btn" data-variant="ghost" onClick={() => onDecision?.('reject')}>{W.secondary}</button>
          </div>
        </>
      ) : (
        <div className="wfc-decide-body" role="status">
          {/* Answered: the headline already names the move; the answer itself settles in one glow (Glowing Shadow). */}
          <GlowingShadow active={state === 'approved'} radius={14}><p className="wfc-decide-s">{status}</p></GlowingShadow>
          {state === 'approved' && <ProgressiveFluxLoader phases={steps} current={session.workStep} label={W.followUpTitle} />}
          {state === 'approved' && session.workStep >= steps.length - 1 && <p className="wfc-decide-w">{W.waiting(loan.to)}</p>}
          <div className="mm-decide-act"><button type="button" className="mny-btn" data-variant="quiet" onClick={() => onDecision?.('reconsider')}>{W.changeAnswer}</button></div>
        </div>
      )}
    </div>
  );
}

const ownStyles = scopeMoney(`
.wfc-right { position: absolute; z-index: 3; left: 50%; right: 4%; top: 13%; bottom: 8%; display: flex; align-items: center; justify-content: center; }
.wfc-wide { position: absolute; z-index: 3; left: 5%; right: 5%; top: 42%; bottom: 8%; display: flex; align-items: center; }
.wfc-wide > * { width: 100%; }
.wfc-free { position: absolute; z-index: 3; left: 56%; width: 39%; bottom: 10%; display: flex; flex-direction: column; gap: 10px; }
.wfc-free[data-pictured="false"] { left: 5%; width: 50%; }
.wfc-free-n { margin: 0; font-size: clamp(48px, min(6.2cqw, 12cqh), 108px); line-height: 1; color: #ff6b61; }
.wfc-free .mny-crew svg { width: 30px; height: 40px; }
.wfc-decide { position: absolute; z-index: 3; left: 5%; width: 41%; bottom: 7%; display: flex; flex-direction: column; gap: 10px; }
.wfc-decide-t { margin: 0; padding: 6px 4px; font-size: clamp(22px, min(2.2cqw, 4.4cqh), 36px); font-weight: 600; color: #e87836; line-height: 1.2; }
.wfc-decide-body { display: flex; flex-direction: column; gap: 10px; }
.wfc-decide-s { margin: 0; font-size: clamp(17px, 1.4cqw, 22px); color: #f5f5f7; line-height: 1.35; }
.wfc-decide-w { margin: 0; font-size: clamp(15px, 1.15cqw, 18px); color: #f5c08f; }
.wfc-decide .pfl { margin: 0; max-width: 440px; text-align: left; }
@container scn (max-height: 620px) {
  .wfc-wide { top: 46%; }
  .wfc-free-n { font-size: clamp(36px, 10cqh, 72px); }
}
@container scn (max-height: 520px) {
  .wfc-wide { top: 50%; bottom: 5%; }
  .wfc-decide { bottom: 6%; }
  .wfc-decide .mny-caveat { display: none; }
}
`);

export const workforceCanvasStyles = [canvasTypeCss, presentationStyles, scheduleCanvasStyles, glowingShadowStyles, progressiveFluxLoaderStyles, partsStyles, stageStyles, cutStyles, stageRingStyles, ownStyles].join('\n');
