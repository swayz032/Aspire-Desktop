/**
 * Job profile canvas — the guided way into a job (the approved manual job view never changes). Tim performs every
 * gesture; the owner never has to touch anything:
 *   open      the job's own photo as the opening shot + its name gathering out of dust (Particle Title)
 *             → profile through the Glyph Portal: the job's name is cut out of the dark and the camera flies through it
 *   profile   the job's glass profile card (Glassmorphism Portfolio technique, as in Glass Crews): what it is on the
 *             left, who and what's next on the right — no picture behind any words
 *   progress  Radial Progress fills to the reported percent; the Growth Story Timeline walks to the deadline
 *   journal   the 3D Journal Page Carousel: Tim turns the job's real pages; the bad-news page arrives with the glitch
 *   record    the Frosted Folder: Tim opens it and lifts the supplier's update
 *   needs     one closing line (Parallax Reveal — the Parallax Scroll section's layers, timed by Tim, not scrolled)
 *   decide    the Money story's own decision (one decision, one approval path)
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { chooseImagery, projectPhotoProvider, type VisualAsset } from '@/lib/magicCanvas/assets';
import { jobProfileCopy as J } from '../copy';
import { Say, fade, partsStyles, scopeMoney } from '../money/parts.web';
import { Photo, StageLight, Title, stageStyles, useStageSize } from '../money/canvas/stage.web';
import { MomentLayer, momentStyles } from '../money/canvas/moments.web';
import { composeShot } from '../money/canvas/compose';
import type { MoneySession } from '../money/timSync';
import { CUT_MS, SceneCut, cutStyles, glitchFilter, type Cut, type CutKind } from '../stagekit/SceneCut.web';
import { StoryRail } from '../stagekit/StoryRail.web';
import { StageRing, stageRingStyles } from '../stagekit/StageRing.web';
import { GrowthStory } from '../presentations/GrowthStory.web';
import { JournalCarousel } from '../presentations/JournalCarousel.web';
import { FrostedFolder, frostedFolderBeats } from '../presentations/FrostedFolder.web';
import { presentationStyles } from '../presentations/index.web';
import { ParallaxReveal, parallaxRevealStyles } from '@/components/ui/ParallaxReveal.web';
import { rollingTitleStyles } from '@/components/ui/titles/RollingTitle.web';
import { wipeTitleStyles } from '@/components/ui/titles/WipeTitle.web';
import { glowingShadowStyles } from '@/components/ui/GlowingShadow.web';
import { progressiveFluxLoaderStyles } from '@/components/ui/ProgressiveFluxLoader.web';
import { canvasTypeCss } from '../composition/canvasType';
import type { JobBeat, JobProfileStory } from './story';

const NO_PHOTOS: Record<string, string> = {};

/** The word the camera flies through: the job's first name word ("Maple Court" → "MAPLE"), short enough to read. */
export function portalWord(name: string): string | null {
  const w = name.trim().split(/\s+/)[0]?.replace(/[^A-Za-z0-9&]/g, '') ?? '';
  return w.length >= 2 && w.length <= 10 ? w.toUpperCase() : null;
}

export function jobCutFor(story: JobProfileStory, from: JobBeat, to: JobBeat): CutKind | null {
  if (from.id === to.id) return null;
  if (from.chapter === 'journal' && to.chapter === 'journal') {
    // Turning a page is the carousel's own move — except the page that brings the bad news, which glitches in.
    return story.journal.items[to.inner ?? 0]?.highlighted ? 'glitch' : null;
  }
  if (from.chapter === 'open' && to.chapter === 'profile') return portalWord(story.name) ? 'glyph' : 'ink';
  if (to.chapter === 'record' || to.chapter === 'decide') return 'circle';
  return 'ink';
}

export function JobProfileCanvas({ story, session, onDecision, assets, mode, onOwnerJump, reducedMotion }: {
  story: JobProfileStory; session: MoneySession; onDecision?: (o: 'approve' | 'reject' | 'defer' | 'reconsider') => void;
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
  const providers = useMemo(() => [projectPhotoProvider(assets)], [assets]);
  const site = chooseImagery({ subject: 'site', projectId: story.projectId }, providers);
  // The job's own photo fills the letters of its name on the way in (the same picture as the opening shot).
  const siteSrc = site.kind === 'photo' ? site.asset.src : null;
  useEffect(() => {
    if (shown === wanted) return undefined;
    const kind = reduce ? null : jobCutFor(story, story.beats[shown], story.beats[wanted]);
    if (!kind) { setShown(wanted); return undefined; }
    runs.current += 1;
    const R = root.current?.getBoundingClientRect();
    setCut({ kind, phase: 'cover', x: (R?.width ?? 1600) * 0.62, y: (R?.height ?? 700) * 0.5, run: runs.current, word: portalWord(story.name) ?? undefined, image: siteSrc ?? undefined });
    const t1 = window.setTimeout(() => { setShown(wanted); setShotGen((g) => g + 1); setCut((c) => (c ? { ...c, phase: 'reveal' } : c)); }, CUT_MS[kind].cover);
    const t2 = window.setTimeout(() => setCut(null), CUT_MS[kind].cover + CUT_MS[kind].reveal + 40);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, story.projectId, reduce]);

  const beat = story.beats[shown];
  // Tim opens the folder, then lifts the record (his gesture, timed — the owner never has to touch it).
  const [lift, setLift] = useState(0);
  useEffect(() => {
    if (beat.chapter !== 'record' || !story.folder) return undefined;
    const last = frostedFolderBeats(story.folder) - 1;
    if (reduce) { setLift(last); return undefined; }
    setLift(0);
    const id = window.setInterval(() => setLift((p) => (p >= last ? p : p + 1)), 1200);
    return () => window.clearInterval(id);
  }, [beat.chapter, shotGen, reduce, story.folder]);

  const money = story.money;
  const moneyDecide = money?.beats.find((b) => b.chapter === 'decide') ?? null;
  const moneyShot = money && moneyDecide ? composeShot(money, moneyDecide, (subject) => chooseImagery({ subject, projectId: story.projectId }, providers)) : null;

  const say = beat.chapter === 'open' ? { left: '5%', top: '64%', width: '48%' }
    : beat.chapter === 'decide' ? (moneyShot?.say ?? { left: '5%', top: '8%', width: '58%' })
      : beat.chapter === 'progress' ? { left: '5%', top: '12%', width: '36%' }
        : beat.chapter === 'needs' || beat.chapter === 'calm' ? { left: '5%', top: '62%', width: '60%' }
          : { left: '5%', top: '12%', width: '40%' };
  const photoMode = beat.chapter === 'open' && site.kind === 'photo' ? 'hero' : beat.chapter === 'decide' && moneyShot?.photo.mode === 'closeup' ? moneyShot.photo.side : 'off';

  return (
    <section ref={root} className="mny mc jpc" data-qa="job" data-beat={beat.id} data-chapter={beat.chapter} data-mode={mode} data-photo={photoMode} aria-label={`${story.name}, job profile`}>
      <div className="mc-scene" style={glitch > 0.01 ? { filter: glitchFilter(glitch), opacity: 1 - glitch * 0.85, transform: `translateX(${(Math.sin(glitch * 40) * glitch * 6).toFixed(1)}px)` } : undefined}>
        <React.Fragment key={`shot${shotGen}`}>
          <StageLight tone={beat.chapter === 'journal' && story.journal.items[beat.inner ?? 0]?.highlighted ? 'neutral' : 'warm'} reduce={reduce} workshop={beat.chapter === 'open' && site.kind !== 'photo'} />
          {beat.chapter === 'open' && site.kind === 'photo' && <Photo shot={{ mode: 'hero' }} imagery={site} stage={stage} reduce={reduce} firstOpen={!reduce} />}
          {beat.chapter === 'decide' && moneyShot && moneyShot.imagery.kind === 'photo' && <Photo shot={moneyShot.photo} imagery={moneyShot.imagery} stage={stage} reduce={reduce} firstOpen={false} />}
          {money && <Title story={money} mode={beat.chapter === 'open' ? 'hero' : 'corner'} reduce={reduce} />}
          {!money && <p className="mc-corner">{story.name}</p>}
        </React.Fragment>
        {beat.chapter === 'profile' && <ProfileCard story={story} reduce={reduce} photo={site.kind === 'photo' ? site.asset.src : null} />}
        {beat.chapter === 'progress' && (
          <>
            <StageRing key={`ring${shotGen}`} value={story.progress} name={story.name} stageHeight={stage.h} reduce={reduce} place={{ left: '5%', bottom: '10%' }} />
            <div className="jpc-track"><GrowthStory v={story.milestones} reduce={reduce} photos={NO_PHOTOS} /></div>
          </>
        )}
        {beat.chapter === 'journal' && <div className="jpc-center"><JournalCarousel v={story.journal} reduce={reduce} beat={beat.inner ?? 0} photos={NO_PHOTOS} /></div>}
        {beat.chapter === 'record' && story.folder && <div className="jpc-right"><FrostedFolder v={story.folder} reduce={reduce} beat={lift} photos={NO_PHOTOS} /></div>}
        {(beat.chapter === 'needs' || beat.chapter === 'calm') && (
          <ParallaxReveal key={`plx${shotGen}`} title={beat.line} support={beat.support} reduce={reduce} />
        )}
        {beat.chapter === 'decide' && money && moneyShot && (
          <MomentLayer story={money} shot={moneyShot} reduce={reduce} onPick={() => undefined} onInspect={() => undefined} onAction={() => undefined} notice={null}
            session={session} onDecision={(o) => onDecision?.(o)} />
        )}
        {/* The closing line IS the big title; Tim's words underneath carry only the support. */}
        {beat.chapter === 'needs' || beat.chapter === 'calm'
          ? null
          : beat.chapter === 'journal' ? <p className="mny-sr" aria-live="polite">{beat.line}</p>
          : cut?.kind === 'glyph' && cut.phase === 'reveal' ? null // Tim's line waits until the camera is through the name (no words seen through letters)
          : <Say key={`say${shotGen}`} beat={{ ...beat, chapter: 'job' } as never} reduce={reduce} place={say} rolling hideSupport={beat.chapter === 'decide'} quietLine={beat.chapter === 'open'} />}
      </div>
      <SceneCut cut={cut} stage={stage} onAmp={setGlitch} />
      <StoryRail beats={story.beats.map((b) => ({ chapter: b.chapter }))} beatIndex={wanted}
        chapterLabel={(c) => J.chapters[c as keyof typeof J.chapters] ?? c} onJump={onOwnerJump} ariaLabel="Job story chapters" />
      {story.demo && <span className="mny-chip">Sample data</span>}
    </section>
  );
}

/** The job's profile card: clear glass, what it is on the left, who and what's next on the right. No picture behind words. */
function ProfileCard({ story, reduce, photo }: { story: JobProfileStory; reduce: boolean; photo: string | null }) {
  const rows = [
    { k: J.rows.crew, v: story.card.crew }, { k: J.rows.worth, v: story.card.worth }, { k: J.rows.next, v: story.card.next }, { k: J.rows.latest, v: story.card.latest },
  ].filter((r) => r.v);
  return (
    <motion.section className="jpc-card" aria-label={`${story.name}, profile`} initial={reduce ? false : { opacity: 0, y: 18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={reduce ? { duration: 0 } : { duration: 0.8, ease: [0.23, 1, 0.32, 1], delay: 0.4 }}>
      <div className="jpc-head">
        <div>
          <p className="jpc-eyebrow">{J.eyebrow}</p>
          <h3 className="jpc-name">{story.name}</h3>
          <p className="jpc-kind">{story.kind}</p>
        </div>
        {photo && <motion.img className="jpc-portrait" src={photo} alt="" aria-hidden="true" initial={reduce ? false : { opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={reduce ? { duration: 0 } : { duration: 0.8, ease: [0.23, 1, 0.32, 1], delay: 0.7 }} />}
      </div>
      <dl className="jpc-rows">
        {rows.map((r, i) => (
          <motion.div key={r.k} className="jpc-row" initial={reduce ? false : { opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={fade(reduce, 0.8 + i * 0.15)}>
            <dt>{r.k}</dt><dd>{r.v}</dd>
          </motion.div>
        ))}
      </dl>
    </motion.section>
  );
}

const ownStyles = scopeMoney(`
.jpc-right { position: absolute; z-index: 3; left: 50%; right: 4%; top: 13%; bottom: 8%; display: flex; align-items: center; justify-content: center; }
.jpc-center { position: absolute; z-index: 3; left: 12%; right: 12%; top: 11%; bottom: 7%; display: flex; align-items: center; justify-content: center; }
.jpc-center > * { width: 100%; height: 100%; }
/* Journal pages as real pages: tall, large type; a page turned away shows only its paper (no squeezed words). */
.jpc-center .scn-jr-page { min-height: min(58cqh, 440px); padding: clamp(22px, 5cqh, 48px) clamp(24px, 3.4cqw, 56px); }
.jpc-center .scn-jr-tag { font-size: clamp(13px, 1.05cqw, 16px); }
.jpc-center .scn-jr-t { margin-top: clamp(10px, 2cqh, 18px); font-size: clamp(24px, min(2.6cqw, 5.4cqh), 46px); font-weight: 600; line-height: 1.18; text-wrap: balance; }
.jpc-center .scn-jr-page[aria-hidden="true"] > * { opacity: 0; }
.jpc-ring { position: absolute; z-index: 3; left: 5%; bottom: 10%; }
.jpc-track { position: absolute; z-index: 3; left: 44%; right: 4%; top: 12%; bottom: 8%; display: flex; align-items: center; }
.jpc-track > * { width: 100%; }
.jpc-card { position: absolute; z-index: 3; left: 50%; right: 5%; top: 14%; bottom: 10%; padding: clamp(18px, 2.4cqw, 34px); border-radius: 22px;
  background: rgba(255,255,255,.045); box-shadow: inset 0 0 0 1px rgba(255,255,255,.12), 0 30px 60px -30px rgba(0,0,0,.8); backdrop-filter: blur(18px);
  display: flex; flex-direction: column; gap: 6px; overflow: hidden; }
.jpc-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 18px; }
.jpc-portrait { width: clamp(72px, min(9cqw, 18cqh), 132px); aspect-ratio: 1; border-radius: 50%; object-fit: cover; box-shadow: 0 0 0 3px rgba(204,85,0,.55), 0 18px 40px -18px rgba(0,0,0,.9); flex: none; }
.jpc-eyebrow { margin: 0; font-size: 13px; letter-spacing: .14em; text-transform: uppercase; color: #e87836; font-weight: 600; }
.jpc-name { margin: 4px 0 0; font-size: clamp(24px, min(2.6cqw, 5cqh), 42px); font-weight: 600; letter-spacing: -0.02em; color: #f5f5f7; line-height: 1.1; }
.jpc-kind { margin: 0; font-size: clamp(15px, 1.15cqw, 18px); color: #a1a1a6; }
.jpc-rows { margin: auto 0 0; display: flex; flex-direction: column; gap: clamp(8px, 1.6cqh, 16px); }
.jpc-row { display: grid; grid-template-columns: minmax(110px, 30%) 1fr; gap: 14px; padding-top: clamp(8px, 1.4cqh, 14px); border-top: 1px solid rgba(255,255,255,.1); }
.jpc-row dt { font-size: clamp(14px, 1.05cqw, 16px); color: #a1a1a6; }
.jpc-row dd { margin: 0; font-size: clamp(15px, 1.2cqw, 19px); color: #f5f5f7; font-weight: 500; line-height: 1.3; }
@container scn (max-height: 520px) {
  .jpc-row dt { font-size: 13px; }
  .jpc-rows { gap: 6px; }
  .jpc-ring { bottom: 6%; }
}
`);

export const jobProfileCanvasStyles = [canvasTypeCss, presentationStyles, stageRingStyles, parallaxRevealStyles, rollingTitleStyles, wipeTitleStyles, glowingShadowStyles, progressiveFluxLoaderStyles, partsStyles, stageStyles, momentStyles, cutStyles, ownStyles].join('\n');
