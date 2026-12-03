/**
 * Stage kit — SCENE CUTS (shared by every guided scene; first used by Money) (founder 2026-12-02: "we have real components for transition… you keep ignoring it";
 * "movies bring surprises"). One whole scene replaces the next through a real library transition — nothing flies:
 *   Ink Blot Reveal (21st.dev #36224, entrances/InkBlotEntrance)   calm, organic — the story moving on
 *   Circular Reveal (21st.dev #35718, entrances/CircularReveal…)    focus — opens from the thing that leads there
 *                                                                    (the profit stream → your profit; the option you'd
 *                                                                    choose → the decision)
 *   RGB Glitch (21st.dev rgb-glitch-carousel, components/ui/RgbGlitch) the plan just broke — used only on bad news
 *   Glyph Portal (21st.dev glyph-portal, components/ui/GlyphPortal) a NAME opens the next scene: the word is cut out of
 *                                                                    the dark and the camera flies through its biggest letter
 *   Image Reveal (21st.dev #2522) opens a close-up photo (stage.web.tsx), so a question needs no cut of its own.
 * Every cut COVERS the old scene, the story swaps underneath, then the cut REVEALS the new scene (the glitch swaps at its
 * midpoint, like the original). The technique code is the entrance components' own (inkDrops, reach, CIRCULAR_MS).
 */
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { animate, motion } from 'motion/react';
import { inkDrops } from '../entrances/InkBlotEntrance.web';
import { CIRCULAR_MS } from '../entrances/CircularRevealEntrance.web';
import { EASE, reach } from '../entrances/entranceRuntime';
import { GlyphPortal, glyphPortalStyles } from '@/components/ui/GlyphPortal.web';
import { GlitchBands, glitchAmp, glitchFilter, rgbGlitchStyles, useGlitchClock } from '@/components/ui/RgbGlitch.web';

export type CutKind = 'ink' | 'circle' | 'glitch' | 'glyph';
/** `word` is the glyph cut's word (a name; falls back to the circle when missing); `image` fills its letters. */
export type Cut = { kind: CutKind; phase: 'cover' | 'reveal'; x: number; y: number; run: number; word?: string; image?: string };

export const CUT_MS: Record<CutKind, { cover: number; reveal: number }> = {
  ink: { cover: 440, reveal: 720 },
  circle: { cover: 200, reveal: CIRCULAR_MS },
  glitch: { cover: 350, reveal: 350 }, // the swap lands at the midpoint (showsNext)
  glyph: { cover: 420, reveal: 2200 }, // the scene dims into the name; it holds a beat, the camera dives, the photo dissolves
};

const FILL = '#131315';

/**
 * The cut overlay (above the scene, below the rail). Ink and circle draw the stage's own dark as the "ink"; the glitch
 * tears the scene itself (the host applies `filter` from `onAmp`).
 */
export function SceneCut({ cut, stage, onAmp }: { cut: Cut | null; stage: { w: number; h: number }; onAmp: (amp: number) => void }) {
  const id = `mccut${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const circles = useRef<(SVGCircleElement | null)[]>([]);
  const veil = useRef<HTMLDivElement | null>(null);
  const [amp, setAmp] = useState(0);
  const { w, h } = stage;
  const parts = useMemo<[number, number, number][]>(
    () => [[0, 0, 1] as [number, number, number]].concat(inkDrops(Math.round((cut?.x ?? 0) * 7 + (cut?.y ?? 0) * 13), 3, Math.min(w, h))),
    [cut?.x, cut?.y, w, h],
  );
  const bleed = Math.min(36, Math.max(14, Math.min(w, h) * 0.05));
  const R = cut ? reach(cut.x, cut.y, w, h) + bleed + 8 : 0;

  // Ink + circle: grow the shapes for this phase (one shot per run+phase).
  useEffect(() => {
    if (!cut || cut.kind === 'glitch' || (cut.kind === 'glyph' && cut.word)) return undefined;
    const ms = cut.phase === 'cover' ? CUT_MS[cut.kind].cover : CUT_MS[cut.kind].reveal;
    if (cut.kind !== 'ink' && cut.phase === 'cover') {
      // Circle: the old scene dims away quickly; the new one then opens from the origin.
      const c = animate(0, 1, { duration: ms / 1000, ease: [...EASE], onUpdate: (v) => { if (veil.current) veil.current.style.opacity = String(v); } });
      return () => c.stop();
    }
    const c = animate(0, 1, {
      duration: ms / 1000, ease: [...EASE],
      onUpdate: (e) => parts.forEach((p, i) => circles.current[i]?.setAttribute('r', String(R * e * (cut.kind === 'ink' && i ? p[2] * 1.6 : 1)))),
    });
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cut?.run, cut?.phase]);

  // Glitch: one sine over cover+reveal; the scene swaps at the midpoint (the host's timer).
  const g = cut?.kind === 'glitch' ? CUT_MS.glitch : null;
  useGlitchClock(cut?.run ?? 0, g ? g.cover + g.reveal : 1, !!g, (t) => { const a = glitchAmp(t); setAmp(a); onAmp(a); });
  useEffect(() => { if (!cut) { setAmp(0); onAmp(0); } }, [cut, onAmp]);

  if (!cut) return null;
  if (cut.kind === 'glitch') return <div className="mc-cut" aria-hidden="true"><GlitchBands amp={amp} seed={cut.run} /></div>;
  if (cut.kind === 'glyph' && cut.word && cut.image) {
    // One shot, no seams: the scene dims into the name holding the job's photo (cover), then the camera flies in (reveal).
    return (
      <div className="mc-cut" aria-hidden="true">
        <motion.div className="mc-cut-fill" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: CUT_MS.glyph.cover / 1000, ease: [...EASE] }}>
          <GlyphPortal word={cut.word} image={cut.image} stage={stage} ms={CUT_MS.glyph.reveal} runKey={cut.run} playing={cut.phase === 'reveal'} fill={FILL} />
        </motion.div>
      </div>
    );
  }
  if (cut.kind === 'glyph' && cut.word) {
    return (
      <div className="mc-cut" aria-hidden="true">
        {cut.phase === 'cover'
          ? <motion.div className="mc-cut-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: CUT_MS.glyph.cover / 1000, ease: [...EASE] }} />
          : <GlyphPortal word={cut.word} stage={stage} ms={CUT_MS.glyph.reveal} runKey={cut.run} fill={FILL} />}
      </div>
    );
  }
  if ((cut.kind === 'circle' || cut.kind === 'glyph') && cut.phase === 'cover') return <div className="mc-cut" aria-hidden="true"><div ref={veil} className="mc-cut-veil" style={{ opacity: 0 }} /></div>;
  const reveal = cut.phase === 'reveal';
  const shapes = (cut.kind !== 'ink' ? parts.slice(0, 1) : parts).map((p, i) => (
    <circle key={`${cut.run}-${cut.phase}-${i}`} ref={(el) => { circles.current[i] = el; }} cx={cut.x + (cut.kind === 'ink' ? p[0] : 0)} cy={cut.y + (cut.kind === 'ink' ? p[1] : 0)} r={0} fill={reveal ? 'black' : 'white'} />
  ));
  return (
    <div className="mc-cut" aria-hidden="true">
      <svg className="mc-cut-svg" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
        <defs>
          <filter id={`${id}f`} x="-25%" y="-25%" width="150%" height="150%">
            <feTurbulence type="fractalNoise" baseFrequency="0.008" numOctaves={2} seed={3} />
            <feDisplacementMap in="SourceGraphic" scale={cut.kind === 'ink' ? bleed : 0} xChannelSelector="R" yChannelSelector="G" />
            <feGaussianBlur stdDeviation={cut.kind === 'ink' ? 2.5 : 0.6} />
          </filter>
          <mask id={`${id}m`} maskUnits="userSpaceOnUse" x={0} y={0} width={w} height={h}>
            <rect width={w} height={h} fill={reveal ? 'white' : 'black'} />
            <g filter={`url(#${id}f)`}>{shapes}</g>
          </mask>
        </defs>
        <rect width={w} height={h} fill={FILL} mask={`url(#${id}m)`} />
      </svg>
    </div>
  );
}

export { glitchFilter };

export const cutStyles = `
.scn .mc-scene { position: absolute; inset: 0; z-index: 1; }
.scn .mc-cut { position: absolute; inset: 0; z-index: 5; pointer-events: none; }
.scn .mc-cut-svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.scn .mc-cut-fill { position: absolute; inset: 0; }
.scn .mc-cut-veil { position: absolute; inset: 0; background: ${FILL}; }
${rgbGlitchStyles.replace(/\.rgl-/g, '.scn .rgl-')}
${glyphPortalStyles}
`;
