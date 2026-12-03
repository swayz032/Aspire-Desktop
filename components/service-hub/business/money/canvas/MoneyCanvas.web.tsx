/**
 * Money canvas — ONE continuous stage for the whole money story (founder brief 2026-12-02: "directions are capabilities,
 * not templates"; "one continuous, evolving experience"). The Creative Director (compose.ts) decides, for every beat and
 * every owner question, which capabilities are on stage and how; this component keeps them all mounted so a new beat
 * TRANSFORMS the stage (the photo camera moves, the flow compresses into the profit, the cushion slides aside…).
 *   GUIDED  Tim sets the beat; any owner click interrupts (the host pauses Tim) — `onOwnerJump`.
 *   MANUAL  the owner leads with the same story and pictures.
 *   ASK     a question ("why so much on materials?") opens an answer focus without leaving the story (`answer`).
 * Imagery: Visual Asset Intelligence picks the honest image for each subject; one job photo can carry the whole story.
 * Nothing executes here — actions go to the host (Tim; approval + receipt in the app).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CUT_MS, SceneCut, cutStyles, glitchFilter, type Cut } from '../../stagekit/SceneCut.web';
import { cutFor, cutOrigin } from './moneyCuts';
import { StageRing, stageRingStyles } from '../../stagekit/StageRing.web';
import { useReducedMotion } from 'motion/react';
import { chooseImagery, projectPhotoProvider, stockProviderPlaceholder, type AssetSubject, type VisualAsset } from '@/lib/magicCanvas/assets';
import { moneyStoryCopy } from '../../copy';
import { ChapterRail, InspectSheet, Say, partsStyles, type InspectTarget } from '../parts.web';
import type { MoneyStory } from '../story';
import type { CostCategory } from '../labSamples';
import { composeShot } from './compose';
import type { MoneySession } from '../timSync';
import { glowingShadowStyles } from '@/components/ui/GlowingShadow.web';
import { progressiveFluxLoaderStyles } from '@/components/ui/ProgressiveFluxLoader.web';
import { sceneRiseStyles } from '../../composition/SceneRise.web';
import { Cushion, LossLine, Photo, StageLight, Streams, Title, stageStyles, useStageSize } from './stage.web';
import { MomentLayer, momentStyles } from './moments.web';
import { rollingTitleStyles } from '@/components/ui/titles/RollingTitle.web';
import { wipeTitleStyles } from '@/components/ui/titles/WipeTitle.web';
import { workshopLightStyles } from '../../atmospheres/WorkshopLight.web';

export const moneyCanvasStyles = [rollingTitleStyles, wipeTitleStyles, workshopLightStyles, glowingShadowStyles, progressiveFluxLoaderStyles, sceneRiseStyles, partsStyles, stageStyles, momentStyles, cutStyles, stageRingStyles].join('\n');

export type MoneyCanvasProps = {
  story: MoneyStory;
  /** Tim's session for this story (timSync.ts): beat, question in focus, decision, follow-up, opened record. */
  session: MoneySession;
  /** The owner answered the decision on the canvas (an explicit click — never inferred). */
  onDecision?: (outcome: 'approve' | 'reject' | 'defer' | 'reconsider') => void;
  /** The customer's own project imagery (with regions) and any licensed library assets. */
  assets: readonly VisualAsset[];
  mode: 'guided' | 'manual';
  onOwnerJump: (beatIndex: number) => void;
  /** The owner asked about a category (clicking a stream, or a question the host understood). */
  onAsk?: (category: CostCategory | null) => void;
  onAction?: (a: 'check' | 'keep' | 'ask', context: string) => void;
  reducedMotion?: boolean;
};

export function MoneyCanvas({ story, session, onDecision, assets, mode, onOwnerJump, onAsk, onAction, reducedMotion }: MoneyCanvasProps) {
  const osReduce = useReducedMotion() ?? false;
  const reduce = reducedMotion ?? osReduce;
  const root = useRef<HTMLElement | null>(null);
  const stage = useStageSize(root);
  const [inspect, setInspect] = useState<InspectTarget | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const answer = session.answer;
  const i = Math.min(story.beats.length - 1, Math.max(0, session.beatIndex));
  // Tim opened a record (present_evidence): show it in the inspect sheet.
  useEffect(() => {
    const id = session.evidenceId;
    if (!id) return;
    const opt = story.options.find((o) => o.evidence?.id === id);
    const driver = story.drift?.drivers.find((d) => d.evidence?.id === id);
    const rec = story.recovery?.options.find((o) => o.evidence?.id === id);
    if (opt) setInspect({ kind: 'option', option: opt });
    else if (story.problem?.evidence?.id === id) setInspect({ kind: 'problem' });
    else if (driver) setInspect({ kind: 'record', title: driver.label, cents: -driver.deltaCents, line: `${driver.label}.`, evidence: driver.evidence });
    else if (rec) setInspect({ kind: 'record', title: rec.title, cents: rec.deltaCents, line: rec.detail, evidence: rec.evidence });
  }, [session.evidenceId, story]);
  // What Tim asked for (the rail follows it at once) vs what the stage SHOWS: on a cut, the old scene is covered first,
  // the story swaps underneath, then the cut reveals the new scene (cuts.web.tsx).
  const wanted = { i, answer: answer ?? null };
  const [shown, setShown] = useState(wanted);
  const [cut, setCut] = useState<Cut | null>(null);
  const [glitch, setGlitch] = useState(0);
  const [shotGen, setShotGen] = useState(0);
  const runs = useRef(0);
  const beatAt = (v: { i: number; answer: CostCategory | null }) => (v.answer ? story.answers[v.answer] ?? null : null) ?? story.beats[v.i];
  useEffect(() => {
    if (shown.i === wanted.i && shown.answer === wanted.answer) return undefined;
    const from = beatAt(shown);
    const to = beatAt(wanted);
    const kind = reduce ? null : cutFor(from, to);
    if (!kind) { setShown(wanted); setCut(null); return undefined; }
    runs.current += 1;
    const o = cutOrigin(root.current, kind, from, to);
    setCut({ kind, phase: 'cover', x: o.x, y: o.y, run: runs.current });
    const ms = CUT_MS[kind];
    const t1 = window.setTimeout(() => { setShown(wanted); setShotGen((g) => g + 1); setCut((c) => (c ? { ...c, phase: 'reveal' } : c)); }, ms.cover);
    const t2 = window.setTimeout(() => setCut(null), ms.cover + ms.reveal + 40);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted.i, wanted.answer, story.projectId, reduce]);
  const answerBeat = shown.answer ? story.answers[shown.answer] ?? null : null;
  const beat = beatAt(shown);
  const providers = useMemo(() => [projectPhotoProvider(assets), stockProviderPlaceholder()], [assets]);
  const imagery = (subject: AssetSubject) => chooseImagery({ subject, projectId: story.projectId }, providers);
  const shot = composeShot(story, beat, imagery);
  const firstOpen = useRef(i === 0 && !answer);
  useEffect(() => { if (!session.evidenceId) setInspect(null); setNotice(null); if (i !== 0) firstOpen.current = false; }, [i, answer, story.projectId, session.evidenceId]);

  const act = (a: 'check' | 'keep' | 'ask', context = beat.line) => { setNotice(moneyStoryCopy.labOnly); onAction?.(a, context); };
  const pickStream = (key: string) => {
    const piece = story.pieces.find((p) => p.kind === key);
    if (piece) setInspect({ kind: 'piece', piece });
    else if (story.categories.some((c) => c.category === key)) onAsk?.(key as CostCategory);
  };
  const noPhoto = imagery('site').kind === 'none';
  const losingOpen = noPhoto && beat.chapter === 'job' && story.profitCents <= 0 && !story.completed;
  return (
    <section ref={root} className="mny mc" data-qa="money" data-beat={beat.id} data-chapter={beat.chapter} data-mode={mode} data-moment={shot.moment}
      data-photo={shot.photo.mode === 'closeup' ? shot.photo.side : shot.photo.mode} aria-label={`Money on ${story.name}`}>
      {/* The whole scene is one layer, so a cut (or the glitch) acts on everything Tim is showing at once. */}
      <div className="mc-scene" style={glitch > 0.01 ? {
        // The tear peaks at the midpoint, where the scene is nearly dark — the swap itself is never seen.
        filter: glitchFilter(glitch), opacity: 1 - glitch * 0.85, transform: `translateX(${(Math.sin(glitch * 40) * glitch * 6).toFixed(1)}px)`,
      } : undefined}>
        {/* A cut is a NEW SHOT: the stage pieces re-mount in their new pose (nothing slides across from the old shot);
            their own entrances — counters, the cushion's bar, Image Reveal on a close-up — still play. */}
        <React.Fragment key={`shot${shotGen}`}>
          <StageLight tone={shot.tone} reduce={reduce} workshop={noPhoto && beat.chapter === 'job' && !losingOpen} ember={losingOpen} />
          <Photo shot={shot.photo} imagery={shot.imagery.kind === 'photo' ? shot.imagery : imagery('site')} stage={stage} reduce={reduce} firstOpen={firstOpen.current} />
          <Title story={story} mode={shot.title} reduce={reduce} />
          {losingOpen && <LossLine story={story} reduce={reduce} />}
          <Streams story={story} shot={shot} reduce={reduce} onPick={pickStream} />
          <Cushion story={story} shot={shot} reduce={reduce} />
        </React.Fragment>
        <MomentLayer story={story} shot={shot} reduce={reduce} onPick={onOwnerJump} onInspect={setInspect} onAction={(a) => act(a)} notice={notice}
          session={session} onDecision={(o) => onDecision?.(o)} />
        {/* What the stage already shows is not said twice (option vs minimum, a category's remaining spend, the decision's caveat,
            an answer's biggest line — it heads the list beside it). */}
        {beat.chapter === 'job' && story.progressPercent !== null && (
          <StageRing key={`ring${shotGen}`} value={story.progressPercent} name={story.name} stageHeight={stage.h} reduce={reduce} place={{ left: '5%', bottom: '6%' }} delay={1.6} />
        )}
        <Say key={`say${shotGen}`} beat={beat} reduce={reduce} place={shot.say} rolling hideSupport={beat.chapter === 'decide' || beat.chapter === 'answer' || (beat.chapter === 'job' && story.progressPercent !== null)} hideCaveat={beat.chapter === 'option' || beat.chapter === 'answer'}
          quietLine={beat.chapter === 'job'} />
        <InspectSheet story={story} target={inspect} reduce={reduce} onClose={() => setInspect(null)}
          onAsk={() => act('ask', inspect?.kind === 'piece' ? inspect.piece.sentence : inspect?.kind === 'option' ? inspect.option.line : inspect?.kind === 'record' ? inspect.line : story.problem?.headline ?? beat.line)} />
      </div>
      <SceneCut cut={cut} stage={stage} onAmp={setGlitch} />
      {answerBeat ? (
        <button type="button" className="mc-back" onClick={() => onAsk?.(null)}>{moneyStoryCopy.backToStory}</button>
      ) : null}
      <ChapterRail story={story} beatIndex={i} onJump={(n) => { onAsk?.(null); onOwnerJump(n); }} />
      {story.demo && <span className="mny-chip">{moneyStoryCopy.sample}</span>}
    </section>
  );
}
