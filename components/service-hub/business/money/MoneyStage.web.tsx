/**
 * Money stage — hosts one Money direction for one story, in either mode, on the canvas stage (`.scn`).
 *   GUIDED — Tim sets `beatIndex`; the owner can interrupt at any time (jump a chapter, open a number, pick an option):
 *            `onOwnerJump` tells the host so Tim pauses and the owner leads until they hand back.
 *   MANUAL — the owner leads from the start: the same story, the same pictures, explored at their own pace.
 * Nothing here advances by itself (no timers move the story). Reduced motion → every beat's final picture at once.
 * Actions are never executed here: the host routes them to Tim (governed: approval + receipt in the app).
 */
import React, { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { moneyStoryCopy } from '../copy';
import type { MoneyStory } from './story';
import type { DirectionId } from './director';
import { ChapterRail, InspectSheet, partsStyles, type DirectionProps, type InspectTarget } from './parts.web';
import { KeynoteDirection, keynoteStyles } from './KeynoteDirection.web';
import { FlowDirection, flowStyles } from './FlowDirection.web';
import { SiteDirection, siteStyles } from './SiteDirection.web';
import { ScenarioDirection, scenarioStyles } from './ScenarioDirection.web';
import type { StoryVisuals } from './visuals';
import { presentationStyles } from '../presentations/index.web';
import { rollingTitleStyles } from '@/components/ui/titles/RollingTitle.web';
import { wipeTitleStyles } from '@/components/ui/titles/WipeTitle.web';
import { revealTitleStyles } from '@/components/ui/titles/RevealTitle.web';
import { fallTitleStyles } from '@/components/ui/titles/FallTitle.web';

const DIRECTIONS: Record<DirectionId, (p: DirectionProps) => React.ReactElement> = {
  keynote: KeynoteDirection, flow: FlowDirection, site: SiteDirection, scenario: ScenarioDirection,
};

/** Library styles the directions compose (title effects + every adapted presentation) and the directions' own. */
export const moneyStageStyles = [presentationStyles, rollingTitleStyles, wipeTitleStyles, revealTitleStyles, fallTitleStyles, partsStyles, keynoteStyles, flowStyles, siteStyles, scenarioStyles].join('\n');

export type MoneyStageProps = {
  story: MoneyStory;
  visuals: StoryVisuals;
  direction: DirectionId;
  mode: 'guided' | 'manual';
  beatIndex: number;
  photos: Record<string, string>;
  /** The owner moved the story (Guided: this interrupts Tim). */
  onOwnerJump: (beatIndex: number) => void;
  /** The owner asked for something: the host routes it to Tim (never executed here). */
  onAction?: (a: 'check' | 'keep' | 'ask', context: string) => void;
  /** Force reduced motion (tests / lab); otherwise the OS setting. */
  reducedMotion?: boolean;
};

export function MoneyStage({ story, visuals, direction, mode, beatIndex, photos, onOwnerJump, onAction, reducedMotion }: MoneyStageProps) {
  const osReduce = useReducedMotion() ?? false;
  const reduce = reducedMotion ?? osReduce;
  const [inspect, setInspect] = useState<InspectTarget | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const i = Math.min(story.beats.length - 1, Math.max(0, beatIndex));
  const beat = story.beats[i];
  useEffect(() => { setInspect(null); setNotice(null); }, [i, story.projectId, direction]);

  const act = (a: 'check' | 'keep' | 'ask', context = beat.line) => {
    setNotice(moneyStoryCopy.labOnly);
    onAction?.(a, context);
  };
  const Direction = DIRECTIONS[direction];
  return (
    <section className="mny" data-qa="money" data-direction={direction} data-beat={beat.id} data-mode={mode} aria-label={`Money on ${story.name}`}>
      <Direction story={story} visuals={visuals} beat={beat} beatIndex={i} photos={photos} reduce={reduce}
        onPick={(n) => onOwnerJump(n)} onInspect={setInspect} onAction={(a) => act(a)} notice={notice} />
      <InspectSheet story={story} target={inspect} reduce={reduce} onClose={() => setInspect(null)}
        onAsk={() => act('ask', inspect?.kind === 'piece' ? inspect.piece.sentence : inspect?.kind === 'option' ? inspect.option.line : story.problem?.headline ?? beat.line)} />
      {notice && !story.recommendation && <p className="mny-toast" role="status">{notice}</p>}
      <ChapterRail story={story} beatIndex={i} onJump={onOwnerJump} />
      {story.demo && <span className="mny-chip">{moneyStoryCopy.sample}</span>}
    </section>
  );
}
