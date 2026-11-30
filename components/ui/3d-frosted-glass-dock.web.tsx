/**
 * 3D Frosted Glass Dock by @ghufrnainun (MIT).
 * Adapted from the upstream component source supplied for Aspire.
 * https://dev.21st.dev/@ghufrnainun/components/3d-frosted-glass-dock
 */
import React, { useEffect, useRef, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';

export type DockAppId = string;
export type DockAppItem = { id: DockAppId; label: string; icon: ReactNode; onClick: () => void; expanded?: boolean };
export const aspireDockGlass = {
  border: '#c5d3e240',
  background: 'linear-gradient(148deg,#555963,#292e36 43%,#171a21)',
  shadow: '0 4px 8px #06070bad,inset 0 1px 1px #fff4,inset 0 -1px 0 #000a',
};
export const aspireDockSelection = {
  icon: '#8ac0ff',
  border: '#77acff88',
  background: 'linear-gradient(145deg,#365985,#233b61 55%,#152236)',
};

// The preview's smoothstep falloff distributes the lift across neighboring icons.
function computeProximityIntensity(distance: number, radius: number) {
  if (radius <= 0) return 0;
  const proximity = Math.max(0, 1 - Math.abs(distance) / radius);
  return proximity * proximity * (3 - 2 * proximity);
}

// Semi-implicit Euler integration with the preview's two substeps and tuning.
function stepSpring(value: number, velocity: number, target: number, delta: number, threshold: number, velocityThreshold: number) {
  const step = Math.min(0.032, Math.max(0.001, delta)) * 0.5;
  for (let index = 0; index < 2; index++) {
    const acceleration = (target - value) * 460 - velocity * 36;
    velocity += acceleration * step;
    value += velocity * step;
  }
  const settled = Math.abs(target - value) < threshold && Math.abs(velocity) < velocityThreshold;
  return settled ? { value: target, velocity: 0, settled } : { value, velocity, settled };
}

const css = `
.aspire-glass-dock{position:relative;display:flex;justify-content:center;max-width:100%;--icon-size:56px;--dock-gap:9px;--shelf-lip:calc(var(--icon-size) * .29);--shelf-top:calc(var(--icon-size) * .58);--shelf-height:calc(var(--shelf-lip) + var(--shelf-top));font-family:system-ui,sans-serif}
.aspire-dock-track{position:relative;min-width:0;max-width:100%;padding:48px 18px calc(var(--shelf-lip) + 8px);box-sizing:border-box}
.aspire-dock-row{position:relative;display:flex;gap:var(--dock-gap);align-items:end;width:max-content;z-index:1}
.aspire-dock-shelf{position:absolute;bottom:4px;inset-inline:0;height:var(--shelf-height);border-radius:18px;pointer-events:none;background:linear-gradient(180deg,#2b2930aa,#171a22b8 60%,#14161cea);border:1px solid #d5deed65;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 13px 24px #08090bb0,inset 0 -2px 2px #bbcbe534}
.aspire-dock-shelf::before{content:"";position:absolute;inset:0 0 auto;height:var(--shelf-top);border-radius:inherit;border:1px solid #e2eaff38;background:linear-gradient(180deg,#e9e6df22,#bcbfc908 55%,#a3b2cd1a);box-shadow:inset 0 1px 4px #ffffff35}
.aspire-dock-shelf::after{content:"";position:absolute;inset-inline:16px;top:calc(var(--shelf-top) - 1px);height:1px;background:linear-gradient(90deg,transparent,#d1dfff80,transparent)}
.aspire-dock-reflections{position:absolute;top:calc(var(--shelf-top) - var(--icon-size) * .17);left:50%;display:flex;gap:var(--dock-gap);width:max-content;height:var(--shelf-lip);overflow:hidden;transform:translateX(-50%);filter:blur(1.2px) saturate(1.15);opacity:.24;mask-image:linear-gradient(to bottom,#000e,#0007 50%,transparent)}
.aspire-dock-reflection{width:var(--icon-size);height:var(--icon-size);display:grid;place-items:center;color:#c8d7e9;background:#afc3dd28;border-radius:24%;transform:scaleY(-.52);transform-origin:center 26%}
.aspire-dock-reflection svg{width:50%;height:50%}
.aspire-dock-item{position:relative;display:grid;place-items:center;flex:none;width:var(--icon-size);height:var(--icon-size);padding:0;border:0;background:none;color:#f0f3fa;cursor:pointer;outline-offset:4px;border-radius:24%}
.aspire-dock-item:focus-visible{outline:2px solid #8abaff}
.aspire-dock-icon{display:grid;place-items:center;box-sizing:border-box;width:100%;height:100%;border-radius:24%;border:1px solid ${aspireDockGlass.border};background:${aspireDockGlass.background};box-shadow:${aspireDockGlass.shadow};transform-origin:50% 100%}
.aspire-dock-icon svg{width:50%;height:50%;filter:drop-shadow(0 1px 1px #0007)}
.aspire-dock-item:is([aria-current="page"],[aria-expanded="true"]) .aspire-dock-icon{color:${aspireDockSelection.icon};border-color:${aspireDockSelection.border};background:${aspireDockSelection.background}}
.aspire-dock-item[aria-current="page"]::after{content:"";position:absolute;bottom:-8px;width:4px;height:4px;border-radius:50%;background:#86bcff;box-shadow:0 0 6px #72abff9c}
.aspire-dock-tooltip{position:absolute;bottom:calc(100% + 34px);left:50%;transform:translateX(-50%);padding:5px 9px;background:#15171fee;border:1px solid #ffffff38;border-radius:7px;font-size:11px;font-weight:600;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity 120ms}
.aspire-dock-item:hover .aspire-dock-tooltip,.aspire-dock-item:focus-visible .aspire-dock-tooltip{opacity:1}
@keyframes aspire-dock-bounce{0%,100%{transform:translate3d(0,0,0) scaleY(1)}26%{transform:translate3d(0,-18px,0) scaleY(1.03)}52%{transform:scaleY(.98)}74%{transform:translate3d(0,-7px,0) scaleY(1.01)}}
.aspire-dock-bounce{animation:aspire-dock-bounce 500ms cubic-bezier(.34,1.36,.64,1)}
@media(max-width:780px){.aspire-glass-dock{--icon-size:43px;--dock-gap:7px}}
@media(max-width:590px){.aspire-glass-dock{--icon-size:39px;--dock-gap:6px}.aspire-dock-track{overflow-x:auto;scrollbar-width:none;padding-inline:12px;overscroll-behavior-x:contain}.aspire-dock-shelf{width:max(100%,var(--track-width))}}
@media(prefers-reduced-motion:reduce){.aspire-dock-tooltip{transition:none}.aspire-dock-bounce{animation:none}}
`;

export default function GlassDock({ items, activeAppId }: { items: DockAppItem[]; activeAppId: DockAppId }) {
  const row = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const pointer = useRef<number | null>(null);
  const wakeAnimation = useRef<() => void>(() => {});
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const buttons = Array.from(row.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    const glyphs = buttons.map(button => button.querySelector<HTMLElement>('.aspire-dock-icon')!);
    const states = buttons.map(() => ({ scale: 1, scaleVelocity: 0, lift: 0, liftVelocity: 0 }));
    const track = row.current?.parentElement;
    let lastFrame = 0;
    let centers: number[] = [];
    let iconSize = 56;

    const measure = () => {
      const rect = row.current?.getBoundingClientRect();
      if (!rect) return;
      iconSize = buttons[0]?.offsetWidth ?? 56;
      centers = buttons.map(button => button.offsetLeft + iconSize / 2);
      track?.style.setProperty('--track-width', `${rect.width + 24}px`);
    };
    const tick = (time: number) => {
      const bounds = row.current?.getBoundingClientRect();
      const x = pointer.current === null || !bounds ? null : pointer.current - bounds.left;
      const delta = (time - (lastFrame || time - 16.667)) / 1000;
      lastFrame = time;
      let moving = false;
      states.forEach((state, index) => {
        const strength = x === null ? 0 : computeProximityIntensity(x - centers[index], 155 * Math.max(0.55, iconSize / 84));
        const scale = stepSpring(state.scale, state.scaleVelocity, 1 + 0.30 * strength, delta, 5e-4, 0.002);
        const lift = stepSpring(state.lift, state.liftVelocity, -16 * Math.max(0.5, iconSize / 84) * strength, delta, 0.02, 0.08);
        Object.assign(state, { scale: scale.value, scaleVelocity: scale.velocity, lift: lift.value, liftVelocity: lift.velocity });
        buttons[index].style.zIndex = String(3 + Math.round(10 * strength));
        glyphs[index].style.transform = `translate3d(0,${lift.value.toFixed(2)}px,0) scale(${scale.value.toFixed(4)})`;
        moving ||= !scale.settled || !lift.settled;
      });
      frame.current = moving ? requestAnimationFrame(tick) : 0;
      if (!moving) lastFrame = 0;
    };
    const wake = () => {
      if (!reducedMotion && !frame.current) frame.current = requestAnimationFrame(tick);
    };
    wakeAnimation.current = wake;
    const clearPointer = () => { pointer.current = null; wake(); };
    measure();
    const observer = new ResizeObserver(measure);
    if (row.current) observer.observe(row.current);
    window.addEventListener('blur', clearPointer);
    return () => {
      observer.disconnect();
      window.removeEventListener('blur', clearPointer);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      glyphs.forEach(glyph => { glyph.style.transform = ''; });
    };
  }, [items, reducedMotion]);

  return <nav
    aria-label="Aspire pages"
    className="aspire-glass-dock"
    data-testid="aspire-depth-dock"
    onPointerMove={event => {
      if (event.pointerType === 'mouse') {
        pointer.current = event.clientX;
        wakeAnimation.current();
      }
    }}
    onPointerLeave={() => { pointer.current = null; wakeAnimation.current(); }}
  >
    <style>{css}</style>
    <div className="aspire-dock-track">
      <div className="aspire-dock-shelf" aria-hidden="true">
        <div className="aspire-dock-reflections">
          {items.map(item => <span className="aspire-dock-reflection" key={item.id}>{item.icon}</span>)}
        </div>
      </div>
      <div ref={row} className="aspire-dock-row">
        {items.map(item => <button
          key={item.id}
          className="aspire-dock-item"
          type="button"
          aria-label={item.label}
          aria-current={item.id === activeAppId ? 'page' : undefined}
          aria-expanded={item.expanded}
          data-header-panel={item.expanded !== undefined ? 'true' : undefined}
          onFocus={event => {
            if (!event.currentTarget.matches(':focus-visible')) return;
            const bounds = event.currentTarget.getBoundingClientRect();
            pointer.current = bounds.left + bounds.width / 2;
            wakeAnimation.current();
          }}
          onBlur={() => { pointer.current = null; wakeAnimation.current(); }}
          onClick={event => {
            if (!reducedMotion) event.currentTarget.classList.add('aspire-dock-bounce');
            item.onClick();
          }}
          onAnimationEnd={event => event.currentTarget.classList.remove('aspire-dock-bounce')}
        >
          <span className="aspire-dock-icon" aria-hidden="true">{item.icon}</span>
          <span className="aspire-dock-tooltip" aria-hidden="true">{item.label}</span>
        </button>)}
      </div>
    </div>
  </nav>;
}
