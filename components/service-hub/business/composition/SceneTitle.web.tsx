/**
 * The scene headline. Always the REAL heading in the regular text set (`.scn-headline`, role "headline") — screen
 * readers get the final words immediately. When the Director picked a title effect, it plays ONCE over the heading
 * (Particle / Vapour / Liquid, components/ui/titles) and then hands back to the regular text:
 *   - plays once per `playKey` for the session — a data refresh or returning to the scene never replays it
 *   - Escape or any pointer press cancels it at once (owner control); a hidden tab skips it
 *   - reduced motion → no effect (the caller's pick already says 'none'; checked again here)
 * The words are drawn from the heading's own layout, so the hand-off does not move a pixel of text.
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { hashSeed, rasterizeHeading, type HeadingRaster, type TitleEffectRun } from '@/components/ui/titles/headingRaster';
import { runParticleTitle } from '@/components/ui/titles/particleTitle';
import { runVapourTitle } from '@/components/ui/titles/vapourTitle';
import { runLiquidTitle } from '@/components/ui/titles/liquidTitle';
import type { TitleEffectChoice, TitleEffectId } from './titleEffects';

const RUNS: Record<TitleEffectId, TitleEffectRun> = { particle: runParticleTitle, vapour: runVapourTitle, liquid: runLiquidTitle };
const HANDOFF_MS = 220;

/** Scenes whose title already played this session (bounded). */
const played = new Set<string>();
const remember = (key: string) => {
  played.add(key);
  if (played.size > 200) played.delete(played.values().next().value as string);
};
/** Test/lab hook: forget what has played. */
export const resetPlayedTitles = () => played.clear();

type Phase = 'idle' | 'playing' | 'handoff';

export function SceneTitle({ lines, effect, playKey, className }: { lines: readonly string[]; effect: TitleEffectChoice; playKey: string; className?: string }) {
  const reduce = useReducedMotion() ?? false;
  const wanted = effect !== 'none' && !reduce && playKey !== '' && !played.has(playKey);
  const [phase, setPhase] = useState<Phase>(wanted ? 'playing' : 'idle');
  const [raster, setRaster] = useState<HeadingRaster | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Picture the real heading once fonts are ready (a late font would otherwise shift the hand-off).
  useLayoutEffect(() => {
    if (phase !== 'playing' || raster) return undefined;
    let cancelled = false;
    const go = () => {
      const el = headingRef.current;
      if (cancelled || !el) return;
      if (document.hidden) { setPhase('idle'); return; }
      const r = rasterizeHeading(el, Math.round(parseFloat(getComputedStyle(el).fontSize) * 1.2));
      remember(playKey);
      if (r) setRaster(r); else setPhase('idle');
    };
    if (document.fonts?.status === 'loaded') go(); else void document.fonts.ready.then(go);
    return () => { cancelled = true; };
  }, [phase, raster, playKey]);

  // Run the effect on the overlay; when it finishes, cross-fade to the regular text. The run is stopped only when the
  // overlay goes away (raster cleared below), so its last frame stays on screen during the cross-fade.
  useEffect(() => {
    if (!raster || effect === 'none') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    return RUNS[effect](canvas, raster, { seed: hashSeed(playKey), done: () => setPhase((p) => (p === 'playing' ? 'handoff' : p)) });
  }, [raster, effect, playKey]);

  useEffect(() => {
    if (phase === 'idle') { if (raster) setRaster(null); return undefined; }
    if (phase !== 'handoff') return undefined;
    const t = window.setTimeout(() => setPhase('idle'), HANDOFF_MS + 40);
    return () => window.clearTimeout(t);
  }, [phase, raster]);

  // Owner control: Escape or any press shows the regular heading immediately.
  useEffect(() => {
    if (phase === 'idle') return undefined;
    const cancel = () => setPhase('idle');
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') cancel(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', cancel, true);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', cancel, true); };
  }, [phase]);

  const active = phase !== 'idle';
  const textStyle: React.CSSProperties | undefined = active
    ? { opacity: phase === 'handoff' ? 1 : 0, transition: `opacity ${HANDOFF_MS}ms ease-out` }
    : undefined;
  return (
    <h2 ref={headingRef} className={className} style={active ? { position: 'relative' } : undefined} data-title-fx={active ? effect : undefined}>
      {lines.map((l) => <span key={l} style={textStyle}>{l}</span>)}
      {active && raster && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          style={{
            position: 'absolute', left: -raster.margin, top: -raster.margin, pointerEvents: 'none',
            opacity: phase === 'handoff' ? 0 : 1, transition: `opacity ${HANDOFF_MS}ms ease-out`,
          }}
        />
      )}
    </h2>
  );
}
