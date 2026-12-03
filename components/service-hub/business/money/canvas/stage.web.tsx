/**
 * Money canvas — stage capabilities (always mounted; each beat only changes their pose, so the stage transforms).
 *   StageLight  the atmosphere: warm / neutral / serious light on the solid dark stage (crossfaded, never a gradient
 *               wallpaper); a job with no photo opens on Workshop Light (Forge) instead.
 *   PhotoStage  the job's own photo as a CAMERA: hero full-bleed → receding → a contextual close-up on the subject
 *               (crew, materials, equipment) — one continuous move on the one photo. Honest caption; a label on
 *               anything that is not the customer's own project.
 *   Title       the job's name (Wipe Title) and its worth (Number Flow) — cinematic, then a quiet corner.
 *   Streams     the money flowing out of the contract (Money Flow), by how sure it is or by category.
 *   Cushion     the profit moment: the big number, its share of the contract, and a ruler of how far it sits above
 *               the owner's minimum — with what is threatening it drawn on the same line.
 */
import React, { useEffect, useRef, useState } from 'react';
import { animate, motion } from 'motion/react';
import { IMAGE_REVEAL_MS, imageRevealGeometry, revealMask } from '../../entrances/ImageRevealEntrance.web';
import type { ImageryChoice, Region } from '@/lib/magicCanvas/assets';
import { MONEY, moneyStoryCopy, usd } from '../../copy';
import { WipeTitle } from '@/components/ui/titles/WipeTitle.web';
import { SceneTitle } from '../../composition/SceneTitle.web';
import { WorkshopLight } from '../../atmospheres/WorkshopLight.web';
import { Amount, INOUT, fade, move, scopeMoney } from '../parts.web';
import type { MoneyStory } from '../story';
import type { PhotoShot, Shot, Tone } from './compose';

const T = (reduce: boolean, d = 0) => (reduce ? { duration: 0 } : { duration: 1.15, ease: INOUT, delay: d });

/** The stage's size in px (for the photo camera); a sensible default before the first measure / on the server. */
export function useStageSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 1600, h: 700 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width || 1600, h: e.contentRect.height || 700 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

export function StageLight({ tone, reduce, workshop, ember = false }: { tone: Tone; reduce: boolean; workshop: boolean; ember?: boolean }) {
  const layer = (t: Tone) => ({ opacity: tone === t ? 1 : 0 });
  return (
    <div className="mc-light" aria-hidden="true">
      <motion.div className="mc-light-l" data-tone="warm" initial={false} animate={layer('warm')} transition={T(reduce)} />
      <motion.div className="mc-light-l" data-tone="neutral" initial={false} animate={layer('neutral')} transition={T(reduce)} />
      <motion.div className="mc-light-l" data-tone="serious" initial={false} animate={layer('serious')} transition={T(reduce)} />
      {/* A losing job with no photo opens on embers: a low red heat under the stage, slowly breathing (never a wallpaper). */}
      {ember && <motion.div className="mc-light-ember" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade(reduce, 0.2)}><span /><span /></motion.div>}
      {workshop && <motion.div className="mc-light-w" initial={false} animate={{ opacity: 1 }} transition={fade(reduce)}><WorkshopLight reduce={reduce} /></motion.div>}
    </div>
  );
}

/** Where the image sits so that `region` fills `frame` (cover), clamped so the frame is always covered. */
function camera(frame: { w: number; h: number }, img: { w: number; h: number }, region: Region | null, maxScale = 2.4) {
  const r = region ?? { x: 0, y: 0, w: 1, h: 1 };
  const s = Math.min(Math.max(frame.w / (r.w * img.w), frame.h / (r.h * img.h)), Math.max(frame.w / img.w, frame.h / img.h) * maxScale);
  const W = img.w * s; const H = img.h * s;
  const left = Math.min(0, Math.max(frame.w - W, frame.w / 2 - (r.x + r.w / 2) * W));
  const top = Math.min(0, Math.max(frame.h - H, frame.h / 2 - (r.y + r.h / 2) * H));
  return { left, top, width: W, height: H };
}

export function Photo({ shot, imagery, stage, reduce, firstOpen }: { shot: PhotoShot; imagery: ImageryChoice; stage: { w: number; h: number }; reduce: boolean; firstOpen: boolean }) {
  // Keep the last real image while the shot fades out (no blink to nothing mid-move).
  const last = useRef<ImageryChoice | null>(null);
  if (imagery.kind === 'photo') last.current = imagery;
  const img = imagery.kind === 'photo' ? imagery : last.current;
  if (!img || img.kind !== 'photo') return null;
  const natural = { w: img.asset.width ?? 1536, h: img.asset.height ?? 864 };
  const side = shot.mode === 'closeup' ? shot.side : null;
  const frame = side ? { left: side === 'left' ? 0 : stage.w * 0.48, top: 0, w: stage.w * 0.52, h: stage.h } : { left: 0, top: 0, w: stage.w, h: stage.h };
  const region = shot.mode === 'closeup' ? img.region : null;
  const cam = camera(frame, natural, region);
  const on = shot.mode !== 'off';
  const dim = shot.mode === 'off' ? 0 : shot.mode === 'recede' ? 0.14 : shot.mode === 'hero' ? 0.78 : 0.92;
  const look = { left: cam.left, top: cam.top, width: cam.width, height: cam.height };
  // Each new close-up opens through Image Reveal (21st.dev #2522): the picture arrives blurred and dark, and a clear
  // circle grows until it is sharp.
  const revealKey = shot.mode === 'closeup' ? `${img.asset.id}:${shot.subject}:${side}` : null;
  return (
    <motion.div className="mc-photo" data-side={side ?? 'full'} aria-hidden="true" initial={firstOpen && !reduce ? { opacity: 0 } : false}
      animate={{ left: frame.left, top: frame.top, width: frame.w, height: frame.h, opacity: on ? 1 : 0 }}
      transition={firstOpen && !reduce ? { duration: 1.3, ease: INOUT } : reduce ? { duration: 0 } : { duration: 1.15, ease: INOUT, opacity: { duration: 0.6 } }}>
      <motion.img src={img.asset.src} alt="" className="mc-photo-img" draggable={false} initial={false}
        animate={{ ...look, opacity: dim, filter: shot.mode === 'recede' ? 'blur(10px) saturate(.8)' : 'blur(0px) saturate(1)' }}
        transition={reduce ? { duration: 0 } : { duration: 1.15, ease: INOUT, opacity: { duration: on ? 1.15 : 0.6 } }} />
      {revealKey && !reduce && <RevealVeil key={revealKey} src={img.asset.src} look={look} frame={frame} />}
      <motion.div className="mc-photo-scrim" data-mode={shot.mode} data-side={side ?? 'full'} initial={false} animate={{ opacity: on ? 1 : 0 }} transition={T(reduce)} />
      {/* No words on the picture. The one exception is honesty: an image that is NOT the customer's own job says so. */}
      {shot.mode === 'closeup' && img.label && <span className="mc-photo-label">{img.label}</span>}
    </motion.div>
  );
}

const REVEAL_MS = IMAGE_REVEAL_MS + 260;
/** The Image Reveal veil: the same picture blurred and darkened, with a soft clear circle growing until it is gone. */
function RevealVeil({ src, look, frame }: { src: string; look: { left: number; top: number; width: number; height: number }; frame: { w: number; h: number } }) {
  const el = useRef<HTMLDivElement | null>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const { cx, cy, soft, endRadius } = imageRevealGeometry(frame.w, frame.h);
    const c = animate(0, 1, {
      duration: REVEAL_MS / 1000, delay: 0.25, ease: [0.23, 1, 0.32, 1],
      onUpdate: (v) => {
        const m = revealMask(endRadius * v, cx, cy * 0.9, soft);
        if (el.current) { el.current.style.maskImage = m; el.current.style.setProperty('-webkit-mask-image', m); }
      },
      onComplete: () => setGone(true),
    });
    return () => c.stop();
    // One shot per close-up: geometry is read when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (gone) return null;
  const m0 = revealMask(0.5, frame.w / 2, frame.h / 2, 40);
  return (
    <div ref={el} className="mc-photo-veil" style={{ maskImage: m0, WebkitMaskImage: m0 }}>
      <motion.img src={src} alt="" draggable={false} initial={false} animate={look} transition={{ duration: 1.15, ease: INOUT }} />
    </div>
  );
}

export function Title({ story, mode, reduce }: { story: MoneyStory; mode: Shot['title']; reduce: boolean }) {
  const hero = mode === 'hero';
  const loss = story.profitCents < 0;
  return (
    <>
      <motion.div className="mc-name" initial={false} animate={{ opacity: hero ? 1 : 0, y: hero ? 0 : -10 }} transition={fade(reduce)} aria-hidden={!hero}>
        {/* Particle Title (21st.dev #38000): the job's name gathers out of dust, once per job; Wipe Title if it can't play. */}
        {hero ? (reduce ? <WipeTitle lines={[story.name]} reduce={reduce} /> : <SceneTitle lines={[story.name]} effect="particle" playKey={`money:${story.projectId}`} className="mc-name-h" />) : story.name}
      </motion.div>
      <motion.p className="mc-corner" initial={false} animate={{ opacity: hero ? 0 : 1 }} transition={fade(reduce)}>{story.name}</motion.p>
      <motion.div className="mc-worth" initial={false} animate={{ opacity: hero ? 1 : 0, y: hero ? 0 : -16 }} transition={hero ? move(reduce) : fade(reduce)} aria-hidden={!hero}>
        <span className="mc-worth-n mny-num"><Amount cents={story.contractCents} from={0} reduce={reduce} delay={0.7} /></span>
        <span className="mc-worth-p mny-num" data-tone={loss ? 'risk' : 'accent'}>
          <small>{moneyStoryCopy.worthLabel(story.profitCents, story.completed)}</small>
          {loss ? '−' : ''}<Amount cents={Math.abs(story.profitCents)} from={0} reduce={reduce} delay={1.3} />
        </span>
      </motion.div>
    </>
  );
}

/**
 * A losing job's opening (no photo): the whole story in one line, before Tim says a word. What the job's costs come to
 * runs left → right, passes the white "what it pays" mark, and the part past it turns red and cracks.
 */
export function LossLine({ story, reduce }: { story: MoneyStory; reduce: boolean }) {
  const over = story.costCents - story.contractCents;
  if (over <= 0) return null;
  const pays = (story.contractCents / story.costCents) * 100;
  return (
    <div className="mc-loss" aria-hidden="true">
      <div className="mc-loss-track">
        <motion.span className="mc-loss-fill" initial={reduce ? false : { width: '0%' }} animate={{ width: `${pays}%` }}
          transition={reduce ? { duration: 0 } : { duration: 1.1, ease: INOUT, delay: 1.4 }} />
        <motion.span className="mc-loss-over" style={{ left: `${pays}%` }} initial={reduce ? false : { width: '0%', x: 0 }} animate={{ width: `${100 - pays}%`, x: reduce ? 0 : [0, 0, 6, -4, 2, 0] }}
          transition={reduce ? { duration: 0 } : { width: { duration: 0.45, ease: [0.55, 0, 1, 0.45], delay: 2.55 }, x: { duration: 0.6, delay: 3.0, times: [0, 0.1, 0.3, 0.55, 0.8, 1] } }} />
        <motion.span className="mc-loss-mark" style={{ left: `${pays}%` }} initial={reduce ? false : { scaleY: 0, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }}
          transition={reduce ? { duration: 0 } : { duration: 0.4, delay: 2.4 }} />
      </div>
      <motion.p className="mc-loss-k" style={{ right: `${100 - pays}%` }} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade(reduce, 2.5)}>
        {moneyStoryCopy.paysTag(usd(story.contractCents))}
      </motion.p>
      <motion.p className="mc-loss-r" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={fade(reduce, 3.1)}>
        {moneyStoryCopy.overTag(usd(over))}
      </motion.p>
    </div>
  );
}

// ── Streams (Money Flow) ───────────────────────────────────────────────────────────────────────────────────────────
type Stream = { key: string; cents: number; fill: string; stroke?: string; label: string; tone?: 'accent' | 'risk' };
const VW = 1000; const VH = 600; const SRC_W = 20; const NODE_X = 740; const NODE_W = 20; const GAP = 40; const SRC_TOP = 120; const SRC_H = 360;
const FILL = { actual: '#66666b', committed: 'url(#mc-stripes)', estimate: 'rgba(255,255,255,.05)', projection: '#cc5500', risk: '#ff453a' };
const ribbon = (s0: number, s1: number, t0: number, t1: number, end = NODE_X) => {
  const m = (SRC_W + end) / 2;
  return `M ${SRC_W} ${s0} C ${m} ${s0} ${m} ${t0} ${end} ${t0} L ${end} ${t1} C ${m} ${t1} ${m} ${s1} ${SRC_W} ${s1} Z`;
};

export function Streams({ story, shot, reduce, onPick, hold = 0, accent = FILL.projection, showLabels = true }: { story: Pick<MoneyStory, 'categories' | 'profitCents' | 'pieces' | 'contractCents' | 'costCents'>; shot: Pick<Shot, 'streams' | 'streamsFocus' | 'cushion' | 'beat'>; reduce: boolean; onPick: (key: string) => void; hold?: number; accent?: string; showLabels?: boolean }) {
  const byCategory = shot.streams === 'category' && story.categories.length > 0;
  const profit = Math.max(0, story.profitCents);
  const list: Stream[] = byCategory
    ? [...story.categories.map((c) => ({ key: c.category, cents: c.totalCents, fill: '#66666b', label: c.title })), { key: 'profit', cents: profit, fill: accent, label: MONEY.yourProfit, tone: 'accent' as const }]
    : story.pieces.map((p) => ({ key: p.kind, cents: p.cents, fill: p.basis === 'projection' ? accent : FILL[p.basis], stroke: p.basis === 'estimate' ? 'rgba(255,255,255,.6)' : undefined, label: p.label, tone: p.kind === 'profit' ? 'accent' as const : undefined }));
  const total = Math.max(story.contractCents, story.costCents);
  const visible = list.filter((s) => s.cents > 0).length;
  const avail = VH - GAP * Math.max(0, visible - 1);
  let src = SRC_TOP; let dst = 0;
  const laid = list.map((s) => {
    const sh = (s.cents / total) * SRC_H; const th = (s.cents / total) * avail;
    const o = { ...s, s0: src, s1: src + sh, t0: dst, t1: dst + th };
    src += sh; dst += th + (s.cents > 0 ? GAP : 0);
    return o;
  });
  const on = shot.streams !== 'off';
  const focus = shot.streamsFocus;
  // Profit moment: the flow compresses to the left third and only the profit stream stays lit, leading into the cushion.
  const region = shot.cushion === 'hero' ? { left: 5, width: 24, top: 30, height: 56 } : { left: 5, width: 50, top: 27, height: 62 };
  return (
    <motion.div className="mc-streams" initial={false} animate={{ left: `${region.left}%`, width: `${region.width}%`, top: `${region.top}%`, height: `${region.height}%`, opacity: on ? 1 : 0 }}
      transition={!on ? (reduce ? { duration: 0 } : { duration: 0.35, ease: INOUT }) : T(reduce)} aria-hidden={!on}>
      <svg className="mc-svg" viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="mc-stripes" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="9" height="9" fill="#3f3f44" /><rect width="2.2" height="9" fill="rgba(255,255,255,.3)" />
          </pattern>
        </defs>
        <motion.rect x={0} width={SRC_W} rx={6} fill="rgba(245,245,247,.9)" initial={false} animate={{ y: SRC_TOP, height: on ? (Math.min(story.contractCents, total) / total) * SRC_H : 0 }} transition={T(reduce)} />
        {laid.map((s, i) => {
          const quiet = focus !== null && s.key !== focus;
          const d = on ? ribbon(s.s0, s.s1, s.t0, s.t1) : ribbon(s.s0, s.s1, s.s0, s.s1, SRC_W + 2);
          return (
            <g key={s.key}>
              <motion.path initial={false} animate={{ d, opacity: !on || s.cents <= 0 ? 0 : quiet ? 0.1 : s.tone ? 0.95 : 0.66 }}
                transition={reduce ? { duration: 0 } : { duration: 1.05, ease: INOUT, delay: shot.beat.chapter === 'split' ? 0.07 * i : 0 }}
                fill={s.fill} stroke={s.stroke ?? 'none'} strokeDasharray={s.stroke ? '6 5' : undefined} vectorEffect="non-scaling-stroke" />
              <motion.rect data-stream={s.key} x={NODE_X} width={NODE_W} rx={5} fill={s.stroke ? 'rgba(255,255,255,.14)' : s.fill} initial={false}
                animate={{ y: s.t0, height: Math.max(0, s.t1 - s.t0), opacity: on && s.cents > 0 ? (quiet ? 0.18 : 1) : 0 }} transition={T(reduce)} />
            </g>
          );
        })}
      </svg>
      {showLabels && laid.filter((s) => s.cents > 0).map((s) => {
        const quiet = focus !== null && s.key !== focus;
        const shown = on && !quiet;
        // A label that is leaving clears out at once, so it never shares the screen with the next beat's sentence.
        const move = T(reduce, shot.beat.chapter === 'split' ? Math.max(0.5, hold) : 0);
        return (
          <motion.button key={s.key} type="button" className="mc-slab mny-hit" data-tone={s.tone} initial={false} tabIndex={shown ? 0 : -1}
            animate={{ top: `${(((s.t0 + s.t1) / 2) / VH) * 100}%`, opacity: shown ? 1 : 0 }}
            transition={reduce || shown ? move : { ...move, opacity: { duration: 0.25, delay: 0 } }}
            onClick={() => onPick(s.key)}>
            <span className="mny-label">{s.label}</span>
            <span className="mc-slab-n mny-num"><Amount cents={s.cents} from={0} reduce={reduce} delay={0.5} /></span>
          </motion.button>
        );
      })}
    </motion.div>
  );
}

// ── Cushion: the profit moment ─────────────────────────────────────────────────────────────────────────────────────
export function Cushion({ story, shot, reduce, floorLabel = moneyStoryCopy.tickMinimum }: { story: Pick<MoneyStory, 'profitCents' | 'floorCents' | 'drift' | 'marginPercent' | 'contractCents'>; shot: Pick<Shot, 'cushion' | 'cushionCents' | 'cushionRisk'>; reduce: boolean; floorLabel?: string }) {
  const mode = story.profitCents > 0 && story.floorCents !== null ? shot.cushion : 'off';
  const floor = story.floorCents ?? 0;
  const profit = mode === 'side' ? shot.cushionCents : shot.cushionCents;
  const risk = shot.cushionRisk;
  const signed = story.drift?.signedProfitCents ?? null;
  const values = [floor, profit, ...(risk ? [profit - risk] : []), ...(signed !== null ? [signed] : [])];
  const lo0 = Math.min(...values); const hi0 = Math.max(...values);
  const pad = Math.max((hi0 - lo0) * 0.38, profit * 0.04);
  const lo = lo0 - pad; const hi = hi0 + pad;
  const x = (c: number) => `${((c - lo) / (hi - lo)) * 100}%`;
  const room = profit - floor;
  const left = profit - risk - floor;
  const hero = mode === 'hero';
  // Off-stage the cushion waits in its hero place, so a stream flying into it lands exactly where it will be.
  const box = mode === 'side' ? { left: 56, top: 60, width: 38 } : { left: 34, top: 9, width: 61 };
  return (
    <motion.div className="mc-cushion" data-mode={mode} initial={false} animate={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, opacity: mode === 'off' ? 0 : 1 }}
      transition={mode === 'off' ? (reduce ? { duration: 0 } : { duration: 0.3, ease: INOUT }) : T(reduce, hero ? 0.35 : 0)} aria-hidden={mode === 'off'}>
      <p className="mc-cushion-n mny-num"><Amount cents={profit - (mode === 'side' ? risk : 0)} from={hero ? 0 : profit} reduce={reduce} delay={hero ? 0.6 : 1.4} /></p>
      {hero && <p className="mc-cushion-m">{moneyStoryCopy.margin(story.marginPercent, story.contractCents)}</p>}
      <div className="mc-ruler" style={{ marginTop: hero ? 'var(--mc-ruler-top, 44cqh)' : '7cqh' }}>
        <span className="mc-ruler-line" />
        <motion.span className="mc-ruler-band" initial={reduce ? false : { width: '0%' }} animate={{ left: x(Math.min(floor, profit)), width: `calc(${x(Math.max(floor, profit))} - ${x(Math.min(floor, profit))})` }} transition={T(reduce, hero ? 0.9 : 0)} />
        {risk > 0 && (
          <motion.span className="mc-ruler-risk" initial={false} animate={{ left: x(profit - risk), width: `calc(${x(profit)} - ${x(profit - risk)})`, opacity: mode === 'side' || hero ? 1 : 0 }} transition={T(reduce, hero ? 1.6 : 0.6)} />
        )}
        <span className="mc-tick" data-kind="floor" style={{ left: x(floor) }}><b className="mny-num">{usd(floor)}</b><i>{floorLabel}</i></span>
        {signed !== null && signed !== profit && <span className="mc-tick" data-kind="signed" style={{ left: x(signed) }}><b className="mny-num">{usd(signed)}</b><i>{moneyStoryCopy.tickSigned}</i></span>}
        <span className="mc-dot" style={{ left: x(profit) }} />
        <motion.span className="mc-room mny-num" data-tone={room >= 0 ? 'accent' : 'risk'} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1, left: `calc((${x(floor)} + ${x(profit)}) / 2)` }} transition={fade(reduce, hero ? 1.2 : 0)}>
          {room >= 0 ? '+' : '−'}{usd(Math.abs(room))}
        </motion.span>
        {risk > 0 && (
          <motion.span className="mc-risk-t" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1, left: `calc((${x(profit - risk)} + ${x(profit)}) / 2)` }} transition={fade(reduce, hero ? 1.9 : 0.8)}>
            {moneyStoryCopy.atRiskTag(usd(risk))}{mode === 'side' ? <b> {moneyStoryCopy.leftTag(usd(Math.max(0, left)))}</b> : null}
          </motion.span>
        )}
      </div>
    </motion.div>
  );
}

export const stageStyles = scopeMoney(`
.mc { position: absolute; inset: 0; overflow: hidden; background: #131315; color: #f5f5f7; }
.mc-light { position: absolute; inset: 0; pointer-events: none; }
.mc-light-l { position: absolute; inset: 0; }
.mc-light-l[data-tone="warm"] { background: radial-gradient(70% 80% at 78% 108%, rgba(204,85,0,.13) 0%, rgba(204,85,0,0) 62%), radial-gradient(60% 60% at 10% -10%, rgba(255,255,255,.05) 0%, rgba(255,255,255,0) 60%), #141416; }
.mc-light-l[data-tone="neutral"] { background: radial-gradient(80% 70% at 50% -20%, rgba(255,255,255,.07) 0%, rgba(255,255,255,0) 60%), #141416; }
.mc-light-l[data-tone="serious"] { background: radial-gradient(70% 60% at 30% 0%, rgba(140,150,170,.07) 0%, rgba(140,150,170,0) 60%), #101012; }
.mc-light-w { position: absolute; inset: 0; }
.mc-photo { position: absolute; overflow: hidden; }
.mc-photo-img { position: absolute; max-width: none; user-select: none; }
.mc-photo-scrim { position: absolute; inset: 0; pointer-events: none; }
.mc-photo-scrim[data-mode="hero"] { background: linear-gradient(90deg, rgba(19,19,21,.94) 0%, rgba(19,19,21,.7) 38%, rgba(19,19,21,.12) 100%), linear-gradient(0deg, rgba(19,19,21,.55) 0%, rgba(19,19,21,0) 35%); }
/* Close-ups: the picture melts into the stage on Tim's side, and the top band is the stage's own dark, so the job name
   and the rail sit on the stage — never on the picture. */
.mc-photo-scrim[data-side="left"] { background: linear-gradient(180deg, #131315 0, #131315 58px, rgba(19,19,21,0) 150px), linear-gradient(90deg, rgba(19,19,21,0) 55%, rgba(19,19,21,.75) 88%, #131315 100%), linear-gradient(0deg, rgba(19,19,21,.88) 0%, rgba(19,19,21,0) 50%); }
.mc-photo-scrim[data-side="right"] { background: linear-gradient(180deg, #131315 0, #131315 58px, rgba(19,19,21,0) 150px), linear-gradient(270deg, rgba(19,19,21,0) 55%, rgba(19,19,21,.75) 88%, #131315 100%), linear-gradient(0deg, rgba(19,19,21,.6) 0%, rgba(19,19,21,0) 40%); }
/* Image Reveal veil (over the sharp picture): blurred + dark, cleared by a growing soft circle. */
.mc-photo-veil { position: absolute; inset: 0; pointer-events: none; }
.mc-photo-veil img { position: absolute; max-width: none; filter: blur(16px) brightness(.42) saturate(.8); }
/* Honesty only (never a caption): an image that is not the customer's own job is labelled, small, in its corner. */
.mc-photo-label { position: absolute; right: 16%; bottom: 6%; font-size: 13px; letter-spacing: .02em; padding: 3px 8px; border-radius: 999px; background: rgba(19,19,21,.7); box-shadow: inset 0 0 0 1px rgba(255,255,255,.25); color: #e5e5ea; }
.mc-photo[data-side="right"] .mc-photo-label { right: 5%; }
/* Losing job, no photo: embers — two slow, low red heat pools under the stage. */
.mc-light-ember { position: absolute; inset: 0; overflow: hidden; }
.mc-light-ember span { position: absolute; border-radius: 50%; filter: blur(60px); animation: mc-ember 9s ease-in-out infinite alternate; }
.mc-light-ember span:first-child { width: 70%; height: 70%; right: -14%; bottom: -38%; background: radial-gradient(closest-side, rgba(255,69,58,.30), rgba(255,69,58,0)); }
.mc-light-ember span:last-child { width: 46%; height: 50%; right: 22%; bottom: -30%; background: radial-gradient(closest-side, rgba(204,85,0,.22), rgba(204,85,0,0)); animation-duration: 12s; }
@keyframes mc-ember { from { transform: translate3d(0, 0, 0) scale(1); opacity: .75; } to { transform: translate3d(-3%, -4%, 0) scale(1.08); opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .mc-light-ember span { animation: none; } }
/* The loss line: costs run past what the job pays; the overrun cracks red. */
.mc-loss { position: absolute; z-index: 3; left: 5%; right: 5%; bottom: 13%; height: 92px; }
.mc-loss-track { position: absolute; left: 0; right: 0; top: 36px; height: 14px; border-radius: 7px; background: rgba(255,255,255,.06); }
.mc-loss-fill { position: absolute; left: 0; top: 0; height: 100%; border-radius: 7px 0 0 7px; background: #5a5a60; }
.mc-loss-over { position: absolute; top: 0; height: 100%; border-radius: 0 7px 7px 0; background: repeating-linear-gradient(135deg, rgba(255,69,58,.9) 0 6px, rgba(255,69,58,.4) 6px 11px); }
.mc-loss-mark { position: absolute; top: -16px; bottom: -16px; width: 0; border-left: 2px solid #f5f5f7; transform-origin: top; }
.mc-loss-k { position: absolute; top: 0; margin: 0 10px 0 0; font-size: clamp(14px, 1.1cqw, 17px); color: #f5f5f7; white-space: nowrap; }
.mc-loss-r { position: absolute; right: 0; top: 62px; margin: 0; font-size: clamp(15px, 1.2cqw, 19px); font-weight: 600; color: #ff6b61; white-space: nowrap; }
.mc-name { position: absolute; left: 5%; top: 9%; z-index: 3; font-size: clamp(28px, min(4cqw, 8cqh), 70px); font-weight: 600; letter-spacing: -0.035em; line-height: 1.02; white-space: nowrap; }
.mc-corner { position: absolute; left: 5%; top: 4.5%; margin: 0; z-index: 3; font-size: clamp(16px, 1.3cqw, 21px); font-weight: 600; color: #d1d1d6; }
.mc-worth { position: absolute; left: 5%; top: 25.5%; /* clear air under the job name (the $ never kisses it) */  z-index: 3; display: flex; flex-direction: column; gap: 6px; }
.mc-worth-n { font-size: clamp(72px, min(11cqw, 18cqh), 190px); }
.mc-worth-p { font-size: clamp(30px, min(3.6cqw, 7cqh), 64px); display: flex; align-items: baseline; gap: 14px; }
.mc-worth-p small { font-size: clamp(16px, 1.3cqw, 21px); font-weight: 500; color: #e5e5ea; letter-spacing: 0; }
.mc-worth-p[data-tone="accent"] { color: #e87836; } .mc-worth-p[data-tone="risk"] { color: #ff6b61; }
.mc-streams { position: absolute; z-index: 2; }
.mc-svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.mc-slab { position: absolute; left: calc(${((NODE_X + NODE_W) / VW) * 100}% + 16px); transform: translateY(-50%); border: 0; background: transparent; padding: 0; color: inherit; font: inherit;
  display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; white-space: nowrap; }
.mc-slab-n { font-size: clamp(22px, min(2.2cqw, 4.3cqh), 38px); }
.mc-slab[data-tone="accent"] .mc-slab-n { color: #e87836; }
.mc-cushion { position: absolute; z-index: 3; }
.mc-cushion-n { margin: 0; font-size: clamp(56px, min(9cqw, 17cqh), 170px); color: #e87836; line-height: .95; }
.mc-cushion[data-mode="side"] .mc-cushion-n { font-size: clamp(40px, min(5cqw, 10cqh), 92px); }
.mc-cushion-m { margin: 10px 0 0; font-size: clamp(16px, 1.3cqw, 21px); color: #d1d1d6; }
.mc-ruler { position: relative; height: 18px; }
.mc-ruler-line { position: absolute; left: 0; right: 0; top: 8px; height: 2px; background: rgba(245,245,247,.22); border-radius: 2px; }
.mc-ruler-band { position: absolute; top: 0; height: 18px; border-radius: 9px; background: #cc5500; box-shadow: 0 0 0 1px rgba(232,120,54,.5), 0 6px 28px rgba(204,85,0,.28); }
.mc-ruler-risk { position: absolute; top: 0; height: 18px; border-radius: 0 9px 9px 0; background: repeating-linear-gradient(135deg, #ff453a 0 6px, rgba(255,69,58,.45) 6px 11px); }
.mc-tick { position: absolute; top: -10px; width: 0; height: 38px; border-left: 2px dashed rgba(245,245,247,.85); }
.mc-tick[data-kind="signed"] { border-left: 2px solid rgba(245,245,247,.38); }
.mc-tick b, .mc-tick i { position: absolute; left: 0; transform: translateX(-50%); white-space: nowrap; font-style: normal; }
.mc-tick b { bottom: calc(100% + 26px); font-size: clamp(17px, 1.4cqw, 23px); font-weight: 600; }
.mc-tick i { bottom: calc(100% + 6px); font-size: clamp(14px, 1.05cqw, 16px); color: #a1a1a6; }
.mc-tick[data-kind="signed"] b { color: #a1a1a6; }
.mc-dot { position: absolute; top: -5px; width: 28px; height: 28px; margin-left: -14px; border-radius: 999px; background: #e87836; box-shadow: 0 0 0 6px rgba(19,19,21,.9); }
.mc-room { position: absolute; top: 34px; transform: translateX(-50%); font-size: clamp(26px, min(2.6cqw, 5cqh), 46px); white-space: nowrap; }
.mc-room[data-tone="accent"] { color: #e87836; } .mc-room[data-tone="risk"] { color: #ff6b61; }
.mc-risk-t { position: absolute; top: 84px; transform: translateX(-50%); font-size: clamp(15px, 1.15cqw, 18px); color: #ff8a82; white-space: nowrap; }
.mc-risk-t b { color: #f5f5f7; font-weight: 600; }
.mc-cushion[data-mode="side"] .mc-room { top: 30px; font-size: clamp(22px, min(2cqw, 4cqh), 34px); }
.mc-cushion[data-mode="side"] .mc-risk-t { top: 70px; }
.mc .mny-rail { top: 12px; bottom: auto; }
@container scn (max-width: 1180px) {
  .mc .mny-rail-ch:not([data-on="true"]) .mny-rail-btn { font-size: 0; width: 8px; height: 8px; padding: 0; margin: 0 6px; background: rgba(255,255,255,.28); }
  .mc .mny-rail-ch:not([data-on="true"]) .mny-rail-steps { display: none; }
  .mc .mny-rail { padding: 5px 8px; align-items: center; }
}
@container scn (max-height: 620px) {
  .mc-room { top: 26px; }
  .mc-risk-t { top: 62px; }
  .mc[data-chapter="option"] .mny-support, .mc[data-chapter="problem"] .mny-caveat { display: none; }
  .mc-cushion[data-mode="side"] .mc-risk-t { top: 54px; }
}
@container scn (max-height: 520px) {
  .mc[data-chapter="profit"] .mny-caveat, .mc[data-chapter="watch"] .mny-caveat, .mc[data-chapter="recover"] .mny-caveat { display: none; }
  .mc[data-chapter="profit"] .mny-support { display: none; }
  .mc-worth { top: 27%; /* drops a touch so it never kisses the job name above it */ }
  .mc-worth-n { font-size: clamp(56px, 17cqh, 120px); }
  .mc-cushion { --mc-ruler-top: 38cqh; }
  .mc-risk-t { top: 50px; }
}
/* Back to the story sits in Tim's column (never on the picture): above the answer when the photo is on the left. */
.mc[data-photo="left"] .mc-back { left: 56%; top: 11%; bottom: auto; }
.mc-back { position: absolute; z-index: 6; left: 5%; bottom: 18px; font: inherit; font-size: 15px; font-weight: 600; padding: 9px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,.18); background: rgba(28,28,31,.86); color: #f5f5f7; cursor: pointer; }
.mc-back:focus-visible { outline: 2px solid #e87836; outline-offset: 2px; }
`);
