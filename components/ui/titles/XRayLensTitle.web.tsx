/**
 * X-Ray Lens Title — the lens technique from the founder-supplied "X-Ray Lens Hero" (third-party, supplied 2026-12-01;
 * reference only), adapted as a lab-tier headline reveal for the Magic Canvas:
 *   - two headline layers share one grid cell with identical padding: the title everyone reads (top) and the line
 *     underneath (the what-if) on a burnt-orange surface in italic serif; a radial mask cuts a lens through the top layer
 *     and the inverse mask shows the line underneath inside it, with a thin ring following the lens
 *   - the lens follows the pointer from listeners ON THIS ELEMENT only (springs as in the source), radius 0 → 124 px
 *   - NO autoplay: the source's idle figure-of-eight drift (useAnimationFrame) is removed — when nobody steers, the lens
 *     is closed (radius 0)
 *   - keyboard: the headline's toggle button (Enter/Space) opens the lens fully at the centre, again to close
 *   - accessibility: the heading holds both sentences in a visually-hidden span; the drawn layers are aria-hidden
 *   - reduced motion → no lens: the line underneath is a plain sentence below the title
 * Surface #a84600 (5.4:1 with #f5f5f7; #cc5500 is 3.96:1 and fails AA for text).
 */
import React, { useRef, useState } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'motion/react';

const FOLLOW = { stiffness: 160, damping: 22, mass: 0.6 } as const;
const GROW = { stiffness: 240, damping: 30 } as const;
const LENS_R = 124;
export const XRAY_SURFACE = '#a84600';

export const xRayLensTitleStyles = `
.scn .xrl { position: relative; }
.scn .xrl-sr { position: absolute; width: 1px; height: 1px; margin: 0; padding: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }
.scn .xrl-head { margin: 0; }
.scn .xrl-head span::before { content: none; }
.scn .xrl-layers { position: relative; display: grid; }
.scn .xrl-top, .scn .xrl-under { grid-area: 1 / 1; display: block; padding: .14em .3em; margin: 0 -.3em; }
.scn .xrl-top { color: #f5f5f7; }
.scn .xrl-under { color: #f5f5f7; background: ${XRAY_SURFACE}; border-radius: .3em; font-family: "Iowan Old Style", "Palatino Linotype", Georgia, serif;
  font-style: italic; font-weight: 400; letter-spacing: -0.01em; }
.scn .xrl-top span, .scn .xrl-under span { display: inline; }
.scn .xrl-ring { position: absolute; left: 0; top: 0; border-radius: 50%; pointer-events: none;
  box-shadow: 0 0 0 1px rgba(204,85,0,.3), 0 12px 32px rgba(0,0,0,.35); }
.scn .xrl-toggle { position: absolute; inset: 0; z-index: 1; appearance: none; margin: 0; padding: 0; border: 0; background: transparent;
  pointer-events: none; border-radius: 12px; }
.scn .xrl-toggle:focus-visible { outline: 2px solid #e87836; outline-offset: 4px; }
.scn .xrl-plain { margin: .5em 0 0; color: #d1d1d6; font-size: .62em; font-weight: 400; letter-spacing: 0; line-height: 1.3; }
`;

const lineSpans = (lines: readonly string[]) => lines.map((l, i) => <React.Fragment key={i}>{i > 0 && ' '}<span>{l}</span></React.Fragment>);

export function XRayLensTitle({ title, hidden, reduce, className, label }: {
  title: readonly string[]; hidden: readonly string[]; reduce: boolean; className?: string; label?: string;
}) {
  const layersRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const target = useMotionValue(0);
  const sx = useSpring(x, FOLLOW);
  const sy = useSpring(y, FOLLOW);
  const r = useSpring(target, GROW);
  const topMask = useMotionTemplate`radial-gradient(circle ${r}px at ${sx}px ${sy}px, transparent 98%, black 100%)`;
  const underMask = useMotionTemplate`radial-gradient(circle ${r}px at ${sx}px ${sy}px, black 98%, transparent 100%)`;
  const ringX = useTransform(() => sx.get() - r.get());
  const ringY = useTransform(() => sy.get() - r.get());
  const ringD = useTransform(() => r.get() * 2);
  const ringO = useTransform(r, [0, 12], [0, 1]);

  const text = `${title.join(' ')} ${hidden.join(' ')}`;
  if (reduce) {
    return (
      <div className={['xrl', className].filter(Boolean).join(' ')} data-reduce="true">
        <h2 className="xrl-head">{lineSpans(title)}</h2>
        <p className="xrl-plain">{hidden.join(' ')}</p>
      </div>
    );
  }

  const local = (e: React.PointerEvent) => {
    const rect = layersRef.current?.getBoundingClientRect();
    return rect ? [e.clientX - rect.left, e.clientY - rect.top] as const : null;
  };
  const onEnter = (e: React.PointerEvent) => {
    if (open) return;
    const p = local(e);
    if (!p) return;
    x.jump(p[0]); y.jump(p[1]); sx.jump(p[0]); sy.jump(p[1]);
    target.set(LENS_R);
  };
  const onMove = (e: React.PointerEvent) => {
    if (open) return;
    const p = local(e);
    if (!p) return;
    x.set(p[0]); y.set(p[1]);
    if (target.get() !== LENS_R) target.set(LENS_R);
  };
  const onLeave = () => { if (!open) target.set(0); };
  const toggle = () => {
    const rect = layersRef.current?.getBoundingClientRect();
    if (!rect) return;
    const next = !open;
    setOpen(next);
    x.set(rect.width / 2); y.set(rect.height / 2);
    target.set(next ? Math.hypot(rect.width, rect.height) / 2 + 24 : 0);
  };

  return (
    <div className={['xrl', className].filter(Boolean).join(' ')} onPointerEnter={onEnter} onPointerMove={onMove} onPointerLeave={onLeave}>
      <h2 className="xrl-head">
        <span className="xrl-sr">{text}</span>
        <span ref={layersRef} className="xrl-layers" aria-hidden="true">
          <motion.span className="xrl-under" style={{ maskImage: underMask, WebkitMaskImage: underMask }}>{lineSpans(hidden)}</motion.span>
          <motion.span className="xrl-top" style={{ maskImage: topMask, WebkitMaskImage: topMask }}>{lineSpans(title)}</motion.span>
          <motion.span className="xrl-ring" style={{ x: ringX, y: ringY, width: ringD, height: ringD, opacity: ringO }} />
        </span>
      </h2>
      <button type="button" className="xrl-toggle" aria-pressed={open} aria-label={label ?? 'Show what’s underneath'} onClick={toggle} />
    </div>
  );
}
