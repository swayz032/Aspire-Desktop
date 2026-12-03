/**
 * Pendulum Wipe — adapted from the founder-supplied "Pendulum Wipe Hero" (third-party fashion hero, supplied 2026-12-01;
 * reference only, not a 21st.dev registry entry). Technique kept: a damped double pendulum (cord + charm) hangs from a
 * pivot above the visual and the cord's line is a hard WIPE EDGE between two faces of the same decision.
 *
 * Adapted for Aspire (presentation contract):
 *   - face A = option[0], face B = option[1]; each face shows ONLY that option's tag, title, value, detail and footnote.
 *     At rest the cord hangs down the middle and both options read side by side; a face that is fully shown centres its
 *     words.
 *   - OWNER-DRIVEN ONLY: the source's idle energy pump (autoplay swing) is REMOVED. The cord starts a little off-centre
 *     and settles; it moves again only when the owner drags/flings/taps the charm, uses the arrow keys on it, or presses
 *     one of the two option buttons (labelled with the options' own titles).
 *   - physics verbatim (fixed 240 Hz steps, max 40 per frame); the loop stops when the cord is at rest and pauses while
 *     the visual is off-screen. Pointer capture on the charm only — no window listeners.
 *   - the remote charm image is replaced by an Aspire charm (burnt-orange ring + brushed grey tag, inline SVG).
 *   - reduced motion: no physics — a still 50/50 split, cord straight down, the buttons switch the shown face at once.
 *   - both options are read by screen readers from an sr-only list; the drawn faces are aria-hidden.
 */
import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { CurrencyCounter } from '@/components/ui/CurrencyCounter.web';
import { SlidingNumber } from '@/components/ui/SlidingNumber.web';
import { scopeToStage } from '../composition/scopeToStage';
import { typeVar } from '../composition/canvasType';
import { STAGE, type BeatCount, type PresentationProps, type VisualOf } from './contract';

// ─── Physics (verbatim from the source) ─────────────────────────────────────────────────────────────────────────────

export type Swing = { a1: number; w1: number; a2: number; w2: number }; // radians from straight down, + = right
export const SWING = { g: 4.6, l1: 1, l2: 0.08, m1: 1.5, m2: 1, c1: 0.2, c2: 3, hand: 70, lagMax: 1.05, stop: 900, dt: 1 / 240 } as const;

export function swingAcc(s: Swing, torque: number): [number, number] {
  const { g, l1, l2, m1, m2, c1, c2 } = SWING;
  const d = s.a1 - s.a2;
  const den = 2 * m1 + m2 - m2 * Math.cos(2 * d);
  const acc1 = (-g * (2 * m1 + m2) * Math.sin(s.a1) - m2 * g * Math.sin(s.a1 - 2 * s.a2) - 2 * Math.sin(d) * m2 * (s.w2 * s.w2 * l2 + s.w1 * s.w1 * l1 * Math.cos(d))) / (l1 * den);
  const acc2 = (2 * Math.sin(d) * (s.w1 * s.w1 * l1 * (m1 + m2) + g * (m1 + m2) * Math.cos(s.a1) + s.w2 * s.w2 * l2 * m2 * Math.cos(d))) / (l2 * den);
  return [acc1 - c1 * s.w1 + torque, acc2 - c2 * (s.w2 - s.w1)];
}

export function charmAcc(s: Swing, acc1: number): number {
  const { g, l1, l2, c2 } = SWING;
  const ax = l1 * (acc1 * Math.cos(s.a1) - s.w1 * s.w1 * Math.sin(s.a1));
  const ay = l1 * (acc1 * Math.sin(s.a1) + s.w1 * s.w1 * Math.cos(s.a1));
  return -((g + ay) * Math.sin(s.a2) + ax * Math.cos(s.a2)) / l2 - c2 * (s.w2 - s.w1);
}

export function stepSwing(s: Swing, torque: number, dragTo: number | null): void {
  const dt = SWING.dt;
  let acc1: number;
  let acc2: number;
  if (dragTo === null) { [acc1, acc2] = swingAcc(s, torque); } else {
    acc1 = SWING.hand * (dragTo - s.a1) - 2 * Math.sqrt(SWING.hand) * s.w1;
    acc2 = charmAcc(s, acc1);
  }
  const lag = s.a2 - s.a1;
  const over = Math.abs(lag) - SWING.lagMax;
  if (over > 0) acc2 -= Math.sign(lag) * (SWING.stop * over + 14 * Math.abs(s.w2 - s.w1));
  s.w1 += acc1 * dt; s.w2 += acc2 * dt;
  const lim = 1.25;
  if (s.a1 > lim && s.w1 > 0) s.w1 *= 0.9;
  if (s.a1 < -lim && s.w1 < 0) s.w1 *= 0.9;
  s.a1 += s.w1 * dt; s.a2 += s.w2 * dt;
}

export type Pt = [number, number];
export function angleFrom(p: Pt, x: Pt): number { return Math.atan2(x[0] - p[0], x[1] - p[1]); }

/** The part of a w x h box on the right of the line through p at angle a, as a polygon (for clip-path). */
export function rightOfLine(p: Pt, a: number, w: number, h: number): Pt[] {
  const c = Math.cos(a); const s = Math.sin(a);
  const f = (q: Pt) => (q[0] - p[0]) * c - (q[1] - p[1]) * s;
  const box: Pt[] = [[0, 0], [w, 0], [w, h], [0, h]];
  const out: Pt[] = [];
  for (let i = 0; i < 4; i++) {
    const A = box[i]; const B = box[(i + 1) % 4]; const fa = f(A); const fb = f(B);
    if (fa >= 0) out.push(A);
    if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); }
  }
  return out;
}

// ─── Aspire additions (pure) ────────────────────────────────────────────────────────────────────────────────────────

/** Mechanical energy of the free double pendulum (no input). With torque 0 and no drag it only ever drains. */
export function swingEnergy(s: Swing): number {
  const { g, l1, l2, m1, m2 } = SWING;
  const kinetic = 0.5 * (m1 + m2) * l1 * l1 * s.w1 * s.w1 + 0.5 * m2 * l2 * l2 * s.w2 * s.w2 + m2 * l1 * l2 * s.w1 * s.w2 * Math.cos(s.a1 - s.a2);
  const potential = (m1 + m2) * g * l1 * (1 - Math.cos(s.a1)) + m2 * g * l2 * (1 - Math.cos(s.a2));
  return kinetic + potential;
}

export type PendulumGeometry = { w: number; h: number; px: number; py: number; L: number; reveal: number };

/**
 * Source geometry: the pivot sits above the top centre (py < 0) and the ring rests at 66% of the height, inside the
 * box. `reveal` is the cord angle that takes the wipe edge fully past the box (one face fully shown).
 */
export function pendulumGeometry(w: number, h: number): PendulumGeometry {
  const base = Math.max(0.72 * h, Math.min(1.9 * h, 1.25 * w));
  const py = Math.min(0.66 * h - base, -(w / 2) / Math.tan(0.72));
  const L = 0.66 * h - py;
  const reveal = Math.min(1.2, Math.atan2(w / 2, -py) + 0.1);
  return { w, h, px: w / 2, py, L, reveal };
}

export function ringOf(g: PendulumGeometry, a1: number): Pt {
  return [g.px + g.L * Math.sin(a1), g.py + g.L * Math.cos(a1)];
}

/** At rest = the ring and the charm move less than a pixel (the loop stops; nothing runs while idle). */
export function isAtRest(s: Swing, target: number, L: number): boolean {
  const charm = 30;
  return Math.abs(s.a1 - target) * L < 0.6 && Math.abs(s.w1) * L < 1.5 && Math.abs(s.a2) * charm < 0.5 && Math.abs(s.w2) * charm < 1.5;
}

export function clipPolygon(pts: readonly Pt[]): string {
  if (pts.length < 3) return 'polygon(0px 0px, 0px 0px, 0px 0px)';
  return `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;
}

/** The cord starts a little off-centre (the line stays clear of both options' words) and settles. */
export const START_ANGLE = -0.06;
const DRAG_LIMIT = 1.2;
const FLING_MAX = 3.2;
const TAP_PX = 6;
const TUG = 0.75;
const KICK = 0.6;
const SHADE_W = 72;
const CHARM_W = 44;
const RING_Y = 8;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const usd = (cents: number) => `${cents < 0 ? '−' : ''}${(Math.abs(cents) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}`;

// ─── Styles ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export const pendulumWipeStyles = scopeToStage(`
.scn-pw { position: relative; }
.scn-pw-sr { position: absolute; width: 1px; height: 1px; margin: 0; padding: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }
.scn-pw-box { position: relative; height: clamp(300px, 44cqh, 420px); border-radius: 20px; overflow: hidden; box-shadow: 0 0 0 1px ${STAGE.hair}; isolation: isolate; }
.scn-pw-face { position: absolute; inset: 0; }
.scn-pw-face[data-side="a"] { background: ${STAGE.bg}; z-index: 0; }
.scn-pw-face[data-side="b"] { background: #2a2623; z-index: 2; clip-path: inset(0 0 0 50%); }
.scn-pw-shade { position: absolute; left: calc(50% - ${SHADE_W}px); top: 0; width: ${SHADE_W}px; height: 200%; z-index: 1; pointer-events: none;
  transform-origin: ${SHADE_W}px 0; background: linear-gradient(to left, rgba(0,0,0,.22), rgba(0,0,0,0)); }
.scn-pw-copy { position: absolute; top: 0; bottom: 64px; left: 31%; width: 38%; display: flex; flex-direction: column; align-items: center; justify-content: center;
  text-align: center; transition: transform 520ms cubic-bezier(.23,1,.32,1); }
.scn-pw-face[data-side="a"] .scn-pw-copy[data-pos="home"] { transform: translateX(-65.8%); }
.scn-pw-face[data-side="b"] .scn-pw-copy[data-pos="home"] { transform: translateX(65.8%); }
.scn-pw[data-reduce="true"] .scn-pw-copy { transition: none; }
.scn-pw-rule { display: block; width: 36px; height: 2px; border-radius: 2px; margin: 0 0 14px; background: transparent; }
.scn-pw-face[data-selected="true"] .scn-pw-rule { background: ${STAGE.accent}; }
.scn-pw-tag { margin: 0 0 8px; font-size: ${typeVar('label')}; font-weight: 500; color: ${STAGE.text3}; }
.scn-pw-face[data-selected="true"] .scn-pw-tag { color: ${STAGE.accentText}; }
.scn-pw-copy h3 { margin: 0; font-size: ${typeVar('itemTitle')}; font-weight: 500; color: ${STAGE.text}; }
.scn-pw-v { margin: 14px 0 0; font-size: ${typeVar('figure')}; font-weight: 500; letter-spacing: -0.035em; line-height: 1; color: ${STAGE.text};
  display: flex; align-items: flex-end; justify-content: center; gap: 10px; }
.scn-pw[data-unit="working_days"] .scn-pw-v { font-size: ${typeVar('figureDays')}; }
.scn-pw-u { font-size: ${typeVar('figureUnit')}; color: ${STAGE.text2}; letter-spacing: 0; margin-bottom: .3em; }
.scn-pw-d { margin: 12px 0 0; font-size: ${typeVar('support')}; color: ${STAGE.text2}; line-height: 1.4; }
.scn-pw-f { margin: 6px 0 0; font-size: ${typeVar('support')}; color: ${STAGE.text3}; line-height: 1.4; }
.scn-pw-cord { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; z-index: 3; pointer-events: none; }
.scn-pw-charm { position: absolute; left: calc(50% - ${CHARM_W / 2}px); top: calc(66% - ${RING_Y}px); width: ${CHARM_W}px; height: 72px; z-index: 4;
  transform-origin: ${CHARM_W / 2}px ${RING_Y}px; border-radius: 12px; cursor: grab; touch-action: none; filter: drop-shadow(0 6px 8px rgba(0,0,0,.35)); }
.scn-pw-charm:active { cursor: grabbing; }
.scn-pw-charm:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 2px; }
.scn-pw[data-reduce="true"] .scn-pw-charm { cursor: default; }
.scn-pw-charm svg { display: block; }
.scn-pw-btns { position: absolute; left: 0; right: 0; bottom: 16px; z-index: 5; display: grid; grid-template-columns: 1fr 1fr; justify-items: center; pointer-events: none; }
.scn-pw-btns button { pointer-events: auto; appearance: none; margin: 0; padding: 7px 15px; border-radius: 999px; border: 0; cursor: pointer; font: inherit;
  font-size: ${typeVar('label')}; color: ${STAGE.text2}; background: rgba(255,255,255,.06); box-shadow: inset 0 0 0 1px ${STAGE.hair}; white-space: nowrap;
  transition: background 160ms ease, color 160ms ease; }
.scn-pw-btns button:hover { color: ${STAGE.text}; background: rgba(255,255,255,.1); }
.scn-pw-btns button[aria-pressed="true"] { color: ${STAGE.text}; background: rgba(255,255,255,.14); }
.scn-pw-btns button:focus-visible { outline: 2px solid ${STAGE.accentText}; outline-offset: 2px; }
@container scn (max-height: 720px) { .scn-pw-box { height: clamp(240px, 40cqh, 300px); } .scn-pw-copy { bottom: 56px; } .scn-pw-v { margin-top: 10px; } }
@container scn (max-height: 620px) { .scn-pw-box { height: 220px; } .scn-pw-f { display: none; } }
`);

// ─── Pieces ─────────────────────────────────────────────────────────────────────────────────────────────────────────

type Option = VisualOf<'compare-pair'>['options'][number];

function Face({ o, side, unit, tagged, centred, faceRef }: {
  o: Option; side: 'a' | 'b'; unit: VisualOf<'compare-pair'>['unit']; tagged: boolean; centred: boolean; faceRef?: React.Ref<HTMLDivElement>;
}) {
  return (
    <div ref={faceRef} className="scn-pw-face" data-side={side} data-selected={o.selected} aria-hidden="true">
      <div className="scn-pw-copy" data-pos={centred ? 'center' : 'home'}>
        <i className="scn-pw-rule" />
        {tagged && <p className="scn-pw-tag">{o.tag ?? ' '}</p>}
        <h3>{o.title}</h3>
        <p className="scn-pw-v">
          {unit === 'usd_cents'
            ? <CurrencyCounter cents={o.value} />
            : <><SlidingNumber value={o.value} decimals={Number.isInteger(o.value) ? 0 : 1} /><small className="scn-pw-u">days of work left</small></>}
        </p>
        <p className="scn-pw-d">{o.detail}</p>
        {o.footnote && <p className="scn-pw-f">{o.footnote}</p>}
      </div>
    </div>
  );
}

/** Aspire charm: a burnt-orange ring and a brushed grey tag (the ring centre is the cord's end). */
function Charm({ uid }: { uid: string }) {
  const metal = `pw-metal-${uid}`;
  const brush = `pw-brush-${uid}`;
  return (
    <svg width={CHARM_W} height="72" viewBox={`0 0 ${CHARM_W} 72`} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={metal} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c2c2c7" />
          <stop offset=".42" stopColor="#7c7c81" />
          <stop offset=".68" stopColor="#a8a8ad" />
          <stop offset="1" stopColor="#6c6c70" />
        </linearGradient>
        <pattern id={brush} width={CHARM_W} height="1.6" patternUnits="userSpaceOnUse">
          <rect width={CHARM_W} height=".6" fill="rgba(255,255,255,.08)" />
        </pattern>
      </defs>
      <rect x="11" y="12" width="22" height="44" rx="6" fill={`url(#${metal})`} />
      <rect x="11" y="12" width="22" height="44" rx="6" fill={`url(#${brush})`} />
      <rect x="11.4" y="12.4" width="21.2" height="43.2" rx="5.6" fill="none" stroke="rgba(255,255,255,.3)" strokeWidth=".8" />
      <circle cx="22" cy="16.5" r="2.1" fill={STAGE.bg} />
      <circle cx="22" cy={RING_Y} r="6" fill="none" stroke={STAGE.accent} strokeWidth="2.4" />
    </svg>
  );
}

// ─── Component ──────────────────────────────────────────────────────────────────────────────────────────────────────

type Shown = 'a' | 'b' | null;
type Hold = 'a' | 'b' | 'split' | null;

/**
 * Tim's beats: 0 = the first option fully shown (where things stand), 1 = Tim swings the cord to the second option,
 * 2 = the cord settles in the middle with both options side by side (last beat: everything readable).
 */
export const pendulumWipeBeats: BeatCount<'compare-pair'> = () => 3;
export function poseForBeat(beat: number | undefined): Shown {
  if (beat === undefined) return null;
  return beat <= 0 ? 'a' : beat === 1 ? 'b' : null;
}

export function PendulumWipe({ v, reduce, beat }: PresentationProps<'compare-pair'>) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [shown, setShown] = useState<Shown>(() => poseForBeat(beat));
  const boxRef = useRef<HTMLDivElement>(null);
  const faceBRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const charmRef = useRef<HTMLDivElement>(null);
  const cordRef = useRef<SVGSVGElement>(null);
  const geo = useRef<PendulumGeometry | null>(null);
  const sim = useRef({
    s: { a1: START_ANGLE, w1: 0, a2: START_ANGLE, w2: 0 } as Swing,
    hold: null as Hold,
    drag: null as number | null,
    raf: 0,
    last: 0,
    acc: 0,
    visible: true,
    hist: [] as { t: number; a: number }[],
    down: null as { x: number; y: number; moved: boolean; left: number; top: number } | null,
  });

  const holdAngle = useCallback((): number | null => {
    const g = geo.current;
    const hold = sim.current.hold;
    if (!g || hold === null) return null;
    return hold === 'a' ? g.reveal : hold === 'b' ? -g.reveal : 0;
  }, []);

  /** Paint the current swing onto the DOM (no React render per frame). */
  const draw = useCallback(() => {
    const g = geo.current;
    if (!g) return;
    const { a1, a2 } = sim.current.s;
    const faceB = faceBRef.current;
    if (faceB) faceB.style.clipPath = clipPolygon(rightOfLine([g.px, g.py], a1, g.w, g.h));
    const [rx, ry] = ringOf(g, a1);
    const lines = cordRef.current?.querySelectorAll('line');
    lines?.forEach((line, i) => {
      const [ox, oy] = i === 0 ? [7, 11] : [0, 0];
      line.setAttribute('x1', String(g.px + ox)); line.setAttribute('y1', String(g.py + oy));
      line.setAttribute('x2', String(rx + ox)); line.setAttribute('y2', String(ry + oy));
    });
    const shade = shadeRef.current;
    if (shade) {
      shade.style.left = '0px'; shade.style.top = '0px'; shade.style.height = `${g.L + 2 * g.h}px`;
      shade.style.transform = `translate(${g.px - SHADE_W}px, ${g.py}px) rotate(${-a1}rad)`;
    }
    const charm = charmRef.current;
    if (charm) {
      charm.style.left = '0px'; charm.style.top = '0px';
      charm.style.transform = `translate(${rx - CHARM_W / 2}px, ${ry - RING_Y}px) rotate(${-a2}rad)`;
    }
  }, []);

  const frame = useCallback((now: number) => {
    const m = sim.current;
    m.raf = 0;
    const g = geo.current;
    if (!g) return;
    m.acc += Math.min(0.05, Math.max(0, (now - m.last) / 1000));
    m.last = now;
    const target = m.drag ?? holdAngle();
    let n = 0;
    while (m.acc >= SWING.dt && n < 40) { stepSwing(m.s, 0, target); m.acc -= SWING.dt; n += 1; }
    if (n === 40) m.acc = 0;
    if (m.drag === null && isAtRest(m.s, target ?? 0, g.L)) {
      m.s = { a1: target ?? 0, w1: 0, a2: 0, w2: 0 };
      draw();
      return; // at rest: the loop stops
    }
    draw();
    if (m.visible) m.raf = requestAnimationFrame(frame);
  }, [draw, holdAngle]);

  const wake = useCallback(() => {
    const m = sim.current;
    if (reduce || m.raf || !m.visible) return;
    m.last = performance.now();
    m.acc = 0;
    m.raf = requestAnimationFrame(frame);
  }, [frame, reduce]);

  // Measure the box (and follow resizes); geometry is recomputed, the swing keeps its angles.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    const measure = () => {
      const r = box.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      geo.current = pendulumGeometry(r.width, r.height);
      draw();
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [draw]);

  // Motion: settle from the start angle; pause off-screen; stop at rest.
  useEffect(() => {
    if (reduce) return undefined;
    const m = sim.current;
    const box = boxRef.current;
    let io: IntersectionObserver | null = null;
    if (box && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(([entry]) => {
        m.visible = entry?.isIntersecting ?? true;
        if (!m.visible && m.raf) { cancelAnimationFrame(m.raf); m.raf = 0; } else if (m.visible) wake();
      });
      io.observe(box);
    }
    wake();
    return () => { io?.disconnect(); if (m.raf) cancelAnimationFrame(m.raf); m.raf = 0; };
  }, [reduce, wake]);

  // Reduced motion: the cord is placed, never swung.
  useLayoutEffect(() => {
    if (!reduce) return;
    const g = geo.current;
    const a = !g ? 0 : shown === 'a' ? g.reveal : shown === 'b' ? -g.reveal : 0;
    sim.current.s = { a1: a, w1: 0, a2: 0, w2: 0 };
    draw();
  }, [reduce, shown, draw]);

  // Tim's gesture for the current beat (undefined = owner-driven only; the settled split).
  useEffect(() => {
    if (beat === undefined) return;
    const pose = poseForBeat(beat);
    setShown(pose);
    if (reduce) return;
    sim.current.hold = pose ?? 'split';
    wake();
  }, [beat, reduce, wake]);

  const release = () => { sim.current.hold = null; if (shown !== null) setShown(null); };

  const tug = () => {
    const s = sim.current.s;
    const dir = Math.sign(s.w1) || (s.a1 > 0 ? -1 : 1);
    s.w1 += TUG * dir;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || !boxRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = boxRef.current.getBoundingClientRect();
    sim.current.down = { x: e.clientX, y: e.clientY, moved: false, left: r.left, top: r.top };
    sim.current.hist = [];
    release();
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const m = sim.current;
    const d = m.down;
    const g = geo.current;
    if (!d || !g) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < TAP_PX) return;
    d.moved = true;
    const a = clamp(angleFrom([g.px, g.py], [e.clientX - d.left, e.clientY - d.top]), -DRAG_LIMIT, DRAG_LIMIT);
    m.drag = a;
    const t = performance.now();
    m.hist.push({ t, a });
    while (m.hist.length > 2 && t - m.hist[0].t > 90) m.hist.shift();
    wake();
  };
  const endPointer = (tap: boolean) => {
    const m = sim.current;
    const d = m.down;
    m.down = null;
    if (!d) return;
    if (!d.moved) { if (tap) tug(); } else {
      const h = m.hist;
      const first = h[0];
      const last = h[h.length - 1];
      const span = first && last ? (last.t - first.t) / 1000 : 0;
      m.s.w1 = span > 0 ? clamp((last.a - first.a) / span, -FLING_MAX, FLING_MAX) : 0;
    }
    m.drag = null;
    wake();
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (reduce) return;
    const s = sim.current.s;
    if (e.key === 'ArrowLeft') s.w1 -= KICK;
    else if (e.key === 'ArrowRight') s.w1 += KICK;
    else if (e.key === 'Enter' || e.key === ' ') tug();
    else return;
    e.preventDefault();
    release();
    wake();
  };

  const show = (side: 'a' | 'b') => {
    const next: Shown = shown === side ? null : side;
    setShown(next);
    if (reduce) return;
    sim.current.hold = next ?? 'split';
    wake();
  };

  if (v.options.length !== 2) return null;
  const [A, B] = v.options;
  const tagged = v.options.some((o) => o.tag);
  const fmt = (x: number) => (v.unit === 'usd_cents' ? usd(x) : `${x} days of work left`);
  const charmLabel = `Swing the cord between ${A.title} and ${B.title}`;

  return (
    <div className="scn-pw" data-qa="visual" data-unit={v.unit} data-reduce={reduce}>
      <ul className="scn-pw-sr">
        {v.options.map((o) => (
          <li key={o.key}>{[o.tag, `${o.title}: ${fmt(o.value)}.`, o.detail, o.footnote].filter(Boolean).join(' ')}</li>
        ))}
      </ul>
      <div ref={boxRef} className="scn-pw-box">
        <Face o={A} side="a" unit={v.unit} tagged={tagged} centred={shown === 'a'} />
        <div ref={shadeRef} className="scn-pw-shade" aria-hidden="true" />
        <Face o={B} side="b" unit={v.unit} tagged={tagged} centred={shown === 'b'} faceRef={faceBRef} />
        <svg ref={cordRef} className="scn-pw-cord" aria-hidden="true" focusable="false">
          <line x1="50%" y1="0" x2="50%" y2="66%" stroke="rgba(0,0,0,.14)" strokeWidth="3" strokeLinecap="round" />
          <line x1="50%" y1="0" x2="50%" y2="66%" stroke="#7d7870" strokeWidth="2" strokeLinecap="round" />
          <line x1="50%" y1="0" x2="50%" y2="66%" stroke="rgba(255,255,255,.3)" strokeWidth=".8" strokeLinecap="round" />
        </svg>
        {/* Hands-free: Tim swings the cord on his beats; the owner has nothing to grab or press. */}
        <div ref={charmRef} className="scn-pw-charm" aria-hidden="true" data-label={charmLabel}>
          <Charm uid={uid} />
        </div>
      </div>
    </div>
  );
}
