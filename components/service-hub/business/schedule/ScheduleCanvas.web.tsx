/**
 * Schedule canvas — the guided Schedule as ONE living stage (same playbook as the Money canvas):
 *   the BOARD     your crews' two working weeks; blocks GLIDE between arrangements (the plan → if you wait → each
 *                 option), a ghost marks where moved work was, your deadline is a line with its spare days
 *   the CLOSE-UP  the crew the late delivery strands (Image Reveal; no words on the picture)
 *   the DECISION  Money's decision panel — the same decision, one approval path, never inferred from silence
 * Between chapters the scene is replaced through the shared library cuts (stagekit/SceneCut): the bad news glitches,
 * the story moving on inks, the decision opens from the option you'd pick. Within a chapter (option → option) the
 * board itself moves — no cut. Nothing executes here; actions go to the host (Tim; approval + receipt in the app).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { chooseImagery, projectPhotoProvider, type VisualAsset } from '@/lib/magicCanvas/assets';
import { scheduleStoryCopy } from '../copy';
import { Say, fade, partsStyles, scopeMoney } from '../money/parts.web';
import { Photo, StageLight, stageStyles, useStageSize } from '../money/canvas/stage.web';
import { MomentLayer, momentStyles } from '../money/canvas/moments.web';
import { composeShot } from '../money/canvas/compose';
import type { MoneySession } from '../money/timSync';
import { CUT_MS, SceneCut, cutStyles, glitchFilter, type Cut, type CutKind } from '../stagekit/SceneCut.web';
import { StoryRail } from '../stagekit/StoryRail.web';
import { StageRing, stageRingStyles } from '../stagekit/StageRing.web';
import { rollingTitleStyles } from '@/components/ui/titles/RollingTitle.web';
import { glowingShadowStyles } from '@/components/ui/GlowingShadow.web';
import { progressiveFluxLoaderStyles } from '@/components/ui/ProgressiveFluxLoader.web';
import { sceneRiseStyles } from '../composition/SceneRise.web';
import type { Board, SchedBeat, ScheduleStory } from './story';

export type ScheduleCanvasProps = {
  story: ScheduleStory;
  session: MoneySession;
  onDecision?: (outcome: 'approve' | 'reject' | 'defer' | 'reconsider') => void;
  assets: readonly VisualAsset[];
  mode: 'guided' | 'manual';
  onOwnerJump: (beatIndex: number) => void;
  reducedMotion?: boolean;
};

/** Which library cut carries the Schedule story between two beats (null = the board itself moves). */
export function scheduleCutFor(from: SchedBeat, to: SchedBeat): CutKind | null {
  if (from.id === to.id) return null;
  if (from.chapter === 'option' && to.chapter === 'option') return null;
  if (from.chapter === 'ripple' && to.chapter === 'option') return null; // the same board keeps moving
  if (from.chapter === 'week' && to.chapter === 'risk') return 'glitch';
  if (to.chapter === 'decide') return 'circle';
  return 'ink';
}

const BOARD_CHAPTERS = new Set(['week', 'ripple', 'option', 'watch']);

export function ScheduleCanvas({ story, session, onDecision, assets, mode, onOwnerJump, reducedMotion }: ScheduleCanvasProps) {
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
    const kind = reduce ? null : scheduleCutFor(story.beats[shown], story.beats[wanted]);
    if (!kind) { setShown(wanted); return undefined; }
    runs.current += 1;
    const R = root.current?.getBoundingClientRect();
    setCut({ kind, phase: 'cover', x: (R?.width ?? 1600) * 0.62, y: (R?.height ?? 700) * 0.5, run: runs.current });
    const t1 = window.setTimeout(() => { setShown(wanted); setShotGen((g) => g + 1); setCut((c) => (c ? { ...c, phase: 'reveal' } : c)); }, CUT_MS[kind].cover);
    const t2 = window.setTimeout(() => setCut(null), CUT_MS[kind].cover + CUT_MS[kind].reveal + 40);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, story.projectId, reduce]);

  const beat = story.beats[shown];
  const providers = useMemo(() => [projectPhotoProvider(assets)], [assets]);
  const crewPhoto = chooseImagery({ subject: 'crew', projectId: story.projectId }, providers);
  const onBoard = BOARD_CHAPTERS.has(beat.chapter);
  const option = beat.optionId ? story.options.find((o) => o.id === beat.optionId) ?? null : null;
  const board: Board = beat.chapter === 'ripple' ? story.options.find((o) => o.kind === 'wait')?.board ?? story.board : option?.board ?? story.board;
  const spare = beat.chapter === 'ripple' ? story.ripple?.spareAfter : option ? option.spareAfter : story.deadline?.spareBefore;
  const showGhosts = beat.chapter === 'ripple' || beat.chapter === 'option';

  // Decision: Money's own composition for its decide beat (photo of the material + the decision panel).
  const money = story.money;
  const moneyDecide = money?.beats.find((b) => b.chapter === 'decide') ?? null;
  const moneyShot = money && moneyDecide ? composeShot(money, moneyDecide, (subject) => chooseImagery({ subject, projectId: story.projectId }, providers)) : null;

  const pictured = beat.chapter === 'risk' && crewPhoto.kind === 'photo';
  const say = beat.chapter === 'risk'
    ? (pictured ? { left: '56%', top: '9%', width: '39%' } : { left: '5%', top: '12%', width: '50%' })
    : beat.chapter === 'decide' ? (moneyShot?.say ?? { left: '5%', top: '8%', width: '58%' })
      // On the board, Tim's line gets the full width (short, one or two lines) and the board sits under it.
      : beat.chapter === 'week' ? { left: '5%', top: '8%', width: '64%' } : { left: '5%', top: '8%', width: '86%' };

  return (
    <section ref={root} className="mny mc sch" data-qa="schedule" data-beat={beat.id} data-chapter={beat.chapter} data-mode={mode}
      data-photo={pictured ? 'left' : beat.chapter === 'decide' && moneyShot?.photo.mode === 'closeup' ? moneyShot.photo.side : 'off'} aria-label={`Schedule on ${story.name}`}>
      <div className="mc-scene" style={glitch > 0.01 ? { filter: glitchFilter(glitch), opacity: 1 - glitch * 0.85, transform: `translateX(${(Math.sin(glitch * 40) * glitch * 6).toFixed(1)}px)` } : undefined}>
        <React.Fragment key={`shot${shotGen}`}>
          <StageLight tone={beat.chapter === 'risk' ? 'neutral' : 'warm'} reduce={reduce} workshop={false} />
          {beat.chapter === 'risk' && crewPhoto.kind === 'photo' && (
            <Photo shot={{ mode: 'closeup', subject: 'crew', side: 'left' }} imagery={crewPhoto} stage={stage} reduce={reduce} firstOpen={false} />
          )}
          {beat.chapter === 'decide' && moneyShot && moneyShot.imagery.kind === 'photo' && (
            <Photo shot={moneyShot.photo} imagery={moneyShot.imagery} stage={stage} reduce={reduce} firstOpen={false} />
          )}
          <p className="mc-corner">{story.name}</p>
        </React.Fragment>
        {/* The board stays mounted while it's on stage, so a new arrangement GLIDES (if you wait → each option). */}
        {beat.chapter === 'week' && story.money?.progressPercent != null && (
          <StageRing key={`ring${shotGen}`} value={story.money.progressPercent} name={story.name} stageHeight={stage.h} reduce={reduce} place={{ right: '5%', top: '8%' }} />
        )}
        {onBoard && (
          <WeekBoard story={story} board={board} reduce={reduce} ghosts={showGhosts} spare={spare ?? null}
            focusTask={story.problem?.taskId ?? null} />
        )}
        {beat.chapter === 'risk' && story.problem && <RiskDays story={story} reduce={reduce} pictured={pictured} />}
        {beat.chapter === 'decide' && money && moneyShot && (
          <MomentLayer story={money} shot={moneyShot} reduce={reduce} onPick={() => undefined} onInspect={() => undefined} onAction={() => undefined} notice={null}
            session={session} onDecision={(o) => onDecision?.(o)} />
        )}
        <Say key={`say${shotGen}`} beat={{ ...beat, chapter: 'job' } as never} reduce={reduce} place={say} rolling hideSupport={beat.chapter === 'decide' || beat.chapter === 'risk' || beat.chapter === 'ripple'} />
      </div>
      <SceneCut cut={cut} stage={stage} onAmp={setGlitch} />
      <StoryRail beats={story.beats.map((b) => ({ chapter: b.chapter, label: b.optionId ? story.options.find((o) => o.id === b.optionId)?.money.title : undefined }))}
        beatIndex={wanted} chapterLabel={(c) => scheduleStoryCopy.chapters[c as keyof typeof scheduleStoryCopy.chapters] ?? c} onJump={onOwnerJump} ariaLabel="Schedule story chapters" />
      {story.demo && <span className="mny-chip">Sample data</span>}
    </section>
  );
}

// ── The board ───────────────────────────────────────────────────────────────────────────────────────────────────
const dayLabel = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
const ymdOf = (iso: string, tz: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: tz });

export function WeekBoard({ story, board, reduce, ghosts, spare, focusTask }: { story: ScheduleStory; board: Board; reduce: boolean; ghosts: boolean; spare: number | null; focusTask: string | null }) {
  const days = story.days;
  const n = days.length;
  const col = (ymd: string) => { const i = days.indexOf(ymd); return i < 0 ? (ymd < days[0] ? 0 : n - 1) : i; };
  const base = new Map(story.board.lanes.flatMap((l) => l.blocks.map((b) => [b.id, b])));
  const deadlineCol = story.deadline ? days.indexOf(story.deadline.ymd) : -1;
  const pct = (i: number) => `${(i / n) * 100}%`;
  const move = reduce ? { duration: 0 } : { duration: 0.9, ease: [0.65, 0, 0.35, 1] as const, delay: 0.5 };
  return (
    <motion.div className="sch-board" initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={fade(reduce, 0.3)}>
      <div className="sch-head">
        {days.map((d, i) => (
          <span key={d} className="sch-day" data-today={d === story.todayYmd} data-gap={i > 0 && Date.parse(`${d}T12:00:00Z`) - Date.parse(`${days[i - 1]}T12:00:00Z`) > 86_400_000} style={{ left: `${((i + 0.5) / n) * 100}%` }}>{dayLabel(d)}</span>
        ))}
      </div>
      <div className="sch-lanes">
        {board.lanes.map((lane) => (
          <div key={lane.crewId} className="sch-lane" data-focus={lane.blocks.some((b) => b.focus)}>
            <p className="sch-crew"><b>{lane.crew.split('·')[0].trim()}</b><i>{scheduleStoryCopy.people(lane.people)}</i></p>
            <div className="sch-track">
              {/* Where moved work was AND nothing is now: the day the crew loses (never under another block). */}
              {ghosts && (() => {
                const busy = new Set<number>();
                for (const b of lane.blocks) for (let d = col(ymdOf(b.start, story.tz)); d <= col(ymdOf(b.end, story.tz)); d += 1) busy.add(d);
                const freed = new Set<number>();
                for (const b of lane.blocks) {
                  const was = base.get(b.id);
                  if (!was || (was.start === b.start && was.end === b.end)) continue;
                  for (let d = col(ymdOf(was.start, story.tz)); d <= col(ymdOf(was.end, story.tz)); d += 1) if (!busy.has(d)) freed.add(d);
                }
                return [...freed].map((d) => (
                  <motion.span key={`g${lane.crewId}${d}`} className="sch-ghost" style={{ left: pct(d), width: pct(1) }} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade(reduce, 0.5)} aria-hidden="true" />
                ));
              })()}
              {lane.blocks.map((b, k) => {
                const s = col(ymdOf(b.start, story.tz)); const e = col(ymdOf(b.end, story.tz));
                // Another crew's job is named once per run of its blocks (no wall of repeated names).
                const named = b.focus || k === 0 || lane.blocks[k - 1].projectId !== b.projectId;
                return (
                  <motion.div key={b.id} className="sch-block" data-focus={b.focus} data-key={b.id === focusTask} data-loan={b.id === 'LOAN'} initial={false}
                    animate={{ left: pct(s), width: pct(e - s + 1) }} transition={move}>
                    <span>{b.focus || b.id === 'LOAN' ? b.task : named ? b.job : ''}</span>
                  </motion.div>
                );
              })}
            </div>
          </div>
        ))}
        {deadlineCol >= 0 && (
          <div className="sch-deadline" style={{ left: `calc(var(--sch-label) + (100% - var(--sch-label)) * ${(deadlineCol + 1) / n})` }}>
            {/* One label at the top of the line: how much room is left before it. */}
            <span className="sch-deadline-t" data-none={spare !== null && spare <= 0}>{spare === null ? scheduleStoryCopy.deadlineTag : scheduleStoryCopy.spareBefore(spare)}</span>
          </div>
        )}
      </div>
    </motion.div>
  );
}

/** The bad news in three days beside the crew: done, needed (red), arrives (after). */
function RiskDays({ story, reduce, pictured }: { story: ScheduleStory; reduce: boolean; pictured: boolean }) {
  const p = story.problem!;
  const need = ymdOf(p.needIso, story.tz);
  const arrives = ymdOf(p.arrivesIso, story.tz);
  const i = story.days.indexOf(need);
  const before = i > 0 ? story.days[i - 1] : null;
  type Cell = { ymd: string; label: string; risk: boolean; cost?: string };
  const all: (Cell | null)[] = [
    before ? { ymd: before, label: story.board.lanes.find((l) => l.crewId === p.crewId)?.blocks.find((b) => ymdOf(b.end, story.tz) === before)?.task ?? '', risk: false } : null,
    { ymd: need, label: scheduleStoryCopy.neededTag, risk: true, cost: story.money?.problem ? scheduleStoryCopy.waitCost(story.money.problem.costCents) : undefined },
    { ymd: arrives, label: scheduleStoryCopy.arrivesTag(p.material, p.arrivesIso, story.tz), risk: false },
  ];
  const cells = all.filter((c): c is Cell => !!c && !!c.label);
  return (
    <div className="sch-risk" data-pictured={pictured}>
      {cells.map((c, k) => (
        <motion.div key={c.ymd} className="sch-rday" data-risk={c.risk} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={fade(reduce, 0.6 + k * 0.12)}>
          <span className="sch-rday-w">{new Date(`${c.ymd}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })}</span>
          <span className="sch-rday-n mny-num">{Number(c.ymd.slice(8, 10))}</span>
          <span className="sch-rday-l">{c.label}</span>
          {c.cost && <span className="sch-rday-c">{c.cost}</span>}
        </motion.div>
      ))}
    </div>
  );
}

const boardStyles = scopeMoney(`
.sch-board { position: absolute; z-index: 3; left: 5%; right: 5%; top: 50%; bottom: 8%; --sch-label: 15%; display: flex; flex-direction: column; }
.sch-head { position: relative; height: 26px; margin-left: var(--sch-label); }
.sch-day { position: absolute; top: 0; transform: translateX(-50%); text-align: center; font-size: clamp(13px, 1cqw, 15px); color: #8e8e93; white-space: nowrap; }
.sch-day[data-today="true"] { color: #f5f5f7; font-weight: 600; }
.sch-day[data-gap="true"]::before { content: ""; position: absolute; left: -40%; top: 2px; bottom: -6px; border-left: 1px solid rgba(255,255,255,.12); }
.sch-lanes { position: relative; flex: 1; display: flex; flex-direction: column; gap: 8px; }
.sch-lane { position: relative; flex: 1; display: flex; align-items: stretch; min-height: 0; }
.sch-crew { width: var(--sch-label); margin: 0; display: flex; flex-direction: column; justify-content: center; gap: 2px; padding-right: 12px; }
.sch-crew b { font-size: clamp(15px, 1.2cqw, 19px); font-weight: 600; color: #d1d1d6; }
.sch-lane[data-focus="true"] .sch-crew b { color: #f5f5f7; }
.sch-crew i { font-style: normal; font-size: clamp(13px, 1cqw, 15px); color: #8e8e93; }
.sch-track { position: relative; flex: 1; border-radius: 10px; background: rgba(255,255,255,.03); }
.sch-block { position: absolute; top: 6%; bottom: 6%; padding: 0 3px; box-sizing: border-box; }
.sch-block > span { display: flex; align-items: center; height: 100%; padding: 0 10px; border-radius: 8px; background: #3a3a3e; color: #d1d1d6; font-size: clamp(12px, 0.95cqw, 15px); line-height: 1.2; overflow: hidden; }
.sch-block[data-focus="true"] > span { background: #cc5500; color: #fff; font-weight: 600; }
.sch-block[data-loan="true"] > span { background: rgba(204,85,0,.14); color: #f5c08f; font-weight: 600; box-shadow: inset 0 0 0 1.5px #e87836; }
.sch-ghost { position: absolute; top: 6%; bottom: 6%; border-radius: 8px; box-shadow: inset 0 0 0 1.5px rgba(255,107,97,.7); background: repeating-linear-gradient(135deg, rgba(255,69,58,.12) 0 6px, rgba(255,69,58,0) 6px 12px); margin: 0 3px; }
.sch-deadline { position: absolute; top: -8px; bottom: -6px; width: 0; transform: translateX(2px); border-left: 2px dashed rgba(245,245,247,.8); }
.sch-deadline-t { position: absolute; top: -56px; right: 8px; white-space: nowrap; font-size: clamp(13px, 1cqw, 15px); color: #e87836; font-weight: 600; }
.sch-deadline-t[data-none="true"] { color: #ff6b61; }
.sch-risk { position: absolute; z-index: 3; left: 56%; width: 39%; bottom: 6%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4%; }
.sch-risk[data-pictured="false"] { left: 5%; width: 50%; }
.sch-rday { display: flex; flex-direction: column; gap: 4px; padding-top: 12px; border-top: 2px solid rgba(245,245,247,.6); }
.sch-rday[data-risk="true"] { border-top-color: #ff453a; }
.sch-rday-w { font-size: clamp(15px, 1.2cqw, 19px); color: #e5e5ea; }
.sch-rday-n { font-size: clamp(48px, min(6.2cqw, 12cqh), 108px); line-height: 1; }
.sch-rday[data-risk="true"] .sch-rday-n { color: #ff6b61; }
.sch-rday-l { font-size: clamp(15px, 1.15cqw, 18px); color: #f5f5f7; line-height: 1.3; }
.sch-rday-c { font-size: clamp(14px, 1.05cqw, 17px); color: #ff8a82; line-height: 1.3; }
@container scn (max-height: 620px) {
  .sch-board { top: 52%; }
  .sch-lanes { gap: 5px; }
  .sch-rday-n { font-size: clamp(36px, 10cqh, 72px); }
}
@container scn (max-height: 520px) {
  .sch-board { top: 55%; bottom: 6%; }
  .sch-crew i { display: none; }
  .sch-rday-n { font-size: clamp(30px, 8cqh, 54px); }
  .sch-risk { bottom: 5%; }
}
`);

export const scheduleCanvasStyles = [rollingTitleStyles, glowingShadowStyles, progressiveFluxLoaderStyles, sceneRiseStyles, partsStyles, stageStyles, momentStyles, cutStyles, stageRingStyles, boardStyles].join('\n');
