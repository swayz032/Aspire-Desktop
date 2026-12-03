/**
 * @jest-environment jsdom
 */
// motion/react touches window.addEventListener at render; the default react-native env's window has none.
import React from 'react';
import fs from 'fs';
import path from 'path';
import {
  PendulumWipe, SWING, START_ANGLE, isAtRest, pendulumGeometry, pendulumWipeBeats, poseForBeat, rightOfLine, ringOf, stepSwing, swingEnergy, type Swing,
} from '../presentations/PendulumWipe.web';
import type { VisualOf } from '../presentations/contract';
import { RollingTitle, staggerStep } from '@/components/ui/titles/RollingTitle.web';
import { WorkshopLight } from '../atmospheres/WorkshopLight.web';
import { XRayLensTitle } from '@/components/ui/titles/XRayLensTitle.web';
import { WipeTitle, wipeTiming, WIPE_TITLE_TOTAL_S } from '@/components/ui/titles/WipeTitle.web';
import { SceneRise } from '../composition/SceneRise.web';

// The number library is not under test: render the plain value (CurrencyCounter keeps its own aria-label).
jest.mock('@number-flow/react', () => ({
  __esModule: true,
  default: ({ value }: { value: number }) => require('react').createElement('span', null, String(value)),
}));

// This React Native project ships no @types/react-dom; the server renderer's one function is typed here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (el: React.ReactElement) => string };

const ROOT = path.resolve(__dirname, '../../../..');
const source = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const decode = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const count = (hay: string, needle: string) => hay.split(needle).length - 1;
const srText = (html: string, cls: string) => {
  const m = new RegExp(`class="${cls}"[^>]*>([\\s\\S]*?)</(span|ul)>`).exec(html);
  return m ? decode(m[1].replace(/<[^>]+>/g, ' ')) : '';
};

/** compare_outcomes:P-03 — wait for the late membrane vs switch to Gulf Materials (money in cents). */
const P03: VisualOf<'compare-pair'> = {
  primitive: 'compare-pair', unit: 'usd_cents', scaleMax: 3000000,
  options: [
    { key: 'O-03', title: 'Wait for your order', value: 2820000, detail: 'You’d pay your crew $1,800 to wait.', footnote: 'Your order arrives Friday, Dec 4.', selected: false },
    { key: 'Q-01', title: 'Switch to Gulf Materials', tag: 'More profit', value: 2977000, detail: 'You’d pay $230 more for the roofing membrane.', footnote: 'It could arrive Wednesday, Dec 2, if they confirm.', selected: true },
  ],
};
const OPTION_STRINGS = ['Wait for your order', 'You’d pay your crew $1,800 to wait.', 'Your order arrives Friday, Dec 4.', 'Switch to Gulf Materials', 'More profit',
  'You’d pay $230 more for the roofing membrane.', 'It could arrive Wednesday, Dec 2, if they confirm.'];

const run = (s: Swing, seconds: number, each?: (s: Swing) => void) => {
  for (let i = 0; i < Math.round(seconds / SWING.dt); i += 1) { stepSwing(s, 0, null); each?.(s); }
};

describe('PendulumWipe — physics and geometry', () => {
  it('a free swing loses amplitude (damping)', () => {
    const s: Swing = { a1: 0.5, w1: 0, a2: 0.5, w2: 0 };
    let early = 0; let late = 0; let t = 0;
    run(s, 40, (x) => { t += SWING.dt; if (t < 5) early = Math.max(early, Math.abs(x.a1)); if (t > 35) late = Math.max(late, Math.abs(x.a1)); });
    expect(early).toBeCloseTo(0.5, 2);
    expect(late).toBeLessThan(0.05);
  });

  it('has no idle pump: with torque 0 and no drag, energy never increases from a released cord', () => {
    for (const a of [START_ANGLE, -0.22, 0.6, 1.1]) {
      const s: Swing = { a1: a, w1: 0, a2: a, w2: 0 };
      let prev = swingEnergy(s);
      const e0 = prev;
      run(s, 60, (x) => { const e = swingEnergy(x); expect(e).toBeLessThanOrEqual(prev + 1e-12); prev = e; });
      expect(prev).toBeLessThan(e0 * 0.01);
    }
    // A flung cord with the charm out of line also only drains overall.
    const flung: Swing = { a1: 1.2, w1: -3.2, a2: 0.4, w2: 2 };
    const start = swingEnergy(flung);
    run(flung, 60);
    expect(swingEnergy(flung)).toBeLessThan(start * 0.001);
  });

  it('rightOfLine at a = 0 through the centre is the right half; past `reveal` it is empty or the whole box', () => {
    expect(rightOfLine([600, -100], 0, 1200, 380)).toEqual([[600, 0], [1200, 0], [1200, 380], [600, 380]]);
    const g = pendulumGeometry(1200, 380);
    expect(rightOfLine([g.px, g.py], g.reveal, g.w, g.h)).toHaveLength(0);
    expect(rightOfLine([g.px, g.py], -g.reveal, g.w, g.h)).toEqual([[0, 0], [1200, 0], [1200, 380], [0, 380]]);
  });

  it('keeps the pivot above the visual and the resting charm inside it', () => {
    for (const [w, h] of [[1000, 300], [1200, 380], [1500, 420], [760, 260]]) {
      const g = pendulumGeometry(w, h);
      expect(g.py).toBeLessThan(0);
      const [rx, ry] = ringOf(g, 0);
      expect(rx).toBeCloseTo(w / 2);
      expect(ry).toBeGreaterThan(0);
      expect(ry + 64).toBeLessThan(h);
    }
  });

  it('comes to rest so the loop can stop', () => {
    const s: Swing = { a1: START_ANGLE, w1: 0, a2: START_ANGLE, w2: 0 };
    const g = pendulumGeometry(1200, 380);
    expect(isAtRest(s, 0, g.L)).toBe(false);
    run(s, 60);
    expect(isAtRest(s, 0, g.L)).toBe(true);
  });
});

describe('PendulumWipe — render', () => {
  const html = decode(renderToStaticMarkup(<PendulumWipe v={P03} reduce={false} photos={{}} />));

  it('shows every option string and nothing else invented', () => {
    for (const s of OPTION_STRINGS) expect(html).toContain(s);
  });

  it('reads both options from the accessible list (drawn faces are aria-hidden)', () => {
    const sr = srText(html, 'scn-pw-sr');
    for (const s of OPTION_STRINGS) expect(sr).toContain(s);
    expect(sr).toContain('$28,200');
    expect(sr).toContain('$29,770');
    expect(count(html, 'class="scn-pw-face"')).toBe(2);
    expect(html).toMatch(/class="scn-pw-face" data-side="a"[^>]*aria-hidden="true"/);
    // Hands-free: the charm is Tim's to swing — nothing for the owner to grab.
    expect(html).not.toMatch(/role="button"|tabindex="0"|<button/);
  });

  it('carries the single accent on the selected option only', () => {
    expect(html).toMatch(/data-side="b" data-selected="true"/);
    expect(html).toMatch(/data-side="a" data-selected="false"/);
  });

  it('reduced motion: a still split, no interactive charm or buttons', () => {
    const r = decode(renderToStaticMarkup(<PendulumWipe v={P03} reduce photos={{}} />));
    expect(r).toContain('data-reduce="true"');
    for (const s of ['Wait for your order', 'Switch to Gulf Materials']) expect(r).toContain(s);
    expect(r).not.toMatch(/role="button"|<button/);
  });

  it('follows Tim’s beats: first option, then the second, then both (last beat = undefined = settled split)', () => {
    expect(pendulumWipeBeats(P03)).toBe(3);
    expect([0, 1, 2, 7, undefined].map(poseForBeat)).toEqual(['a', 'b', null, null, null]);
  });

  it('source has no idle pump, autoplay timers or window listeners', () => {
    const src = source('components/service-hub/business/presentations/PendulumWipe.web.tsx');
    expect(src).not.toMatch(/window\.addEventListener/);
    expect(src).not.toMatch(/setInterval|setTimeout/);
    expect(src).toMatch(/stepSwing\(m\.s, 0, target\)/);
  });
});

describe('RollingTitle', () => {
  const LINES = ['Switching to Gulf Materials would', 'leave you $1,570 better off.'];
  const full = LINES.join(' ');

  it('has the full text once, in the accessible span; the rolling letters are aria-hidden', () => {
    const html = renderToStaticMarkup(<RollingTitle lines={LINES} reduce={false} className="scn-headline" />);
    expect(count(html, full)).toBe(1);
    expect(srText(html, 'rtl-sr')).toBe(full);
    expect(html).toContain('class="rtl-vis" aria-hidden="true"');
    expect(html).toContain('class="rtl-w"');
  });

  it('reduced motion renders plain lines', () => {
    const html = renderToStaticMarkup(<RollingTitle lines={LINES} reduce className="scn-headline" />);
    expect(html).toBe(`<h2 class="rtl scn-headline" data-reduce="true"><span class="rtl-plain">${LINES[0]}</span> <span class="rtl-plain">${LINES[1]}</span></h2>`);
  });

  it('caps the letter stagger at 0.45 s for long lines', () => {
    expect(staggerStep(10)).toBe(0.03);
    expect(staggerStep(60) * 59).toBeCloseTo(0.45);
    expect(staggerStep(1)).toBe(0);
  });
});

describe('WorkshopLight', () => {
  it('renders the CSS fallback under the canvas, aria-hidden', () => {
    const html = renderToStaticMarkup(<WorkshopLight reduce={false} />);
    expect(html).toBe('<div class="wsl" data-reduce="false" aria-hidden="true"><div class="wsl-fallback"></div><canvas class="wsl-canvas" data-ready="false"></canvas></div>');
  });

  it('uses no pointer listeners and no constant loop', () => {
    const src = source('components/service-hub/business/atmospheres/WorkshopLight.web.tsx');
    expect(src).not.toContain("window.addEventListener('pointermove'");
    expect(src).not.toMatch(/addEventListener\('pointer/);
    expect(src).toContain('if (!done()) raf = requestAnimationFrame(tick)');
  });
});

describe('XRayLensTitle', () => {
  const TITLE = ['You should make $30,000 on this job.'];
  const HIDDEN = ['If the membrane stays late, that drops to $28,200.'];

  it('reads both sentences once from the accessible span; the drawn layers are aria-hidden', () => {
    const html = renderToStaticMarkup(<XRayLensTitle title={TITLE} hidden={HIDDEN} reduce={false} />);
    const sr = srText(html, 'xrl-sr');
    expect(count(sr, TITLE[0])).toBe(1);
    expect(count(sr, HIDDEN[0])).toBe(1);
    expect(html).toContain('class="xrl-layers" aria-hidden="true"');
    expect(decode(html)).toContain('aria-label="Show what’s underneath"');
  });

  it('reduced motion shows both sentences plainly', () => {
    const html = renderToStaticMarkup(<XRayLensTitle title={TITLE} hidden={HIDDEN} reduce label="Show the what-if" />);
    expect(html).toContain(`<h2 class="xrl-head"><span>${TITLE[0]}</span></h2><p class="xrl-plain">${HIDDEN[0]}</p>`);
    expect(html).not.toContain('xrl-sr');
  });

  it('has no idle drift and no window listeners', () => {
    const src = source('components/ui/titles/XRayLensTitle.web.tsx');
    expect(src).not.toMatch(/useAnimationFrame\s*[(,}]/);
    expect(src).not.toMatch(/import[^;]*useAnimationFrame/);
    expect(src).not.toMatch(/window\.addEventListener/);
  });
});

describe('WipeTitle', () => {
  const LINES = ['Your crew finishes', 'two days early.'];

  it('reads the full text from the accessible span; the drawn lines are aria-hidden', () => {
    const html = renderToStaticMarkup(<WipeTitle lines={LINES} reduce={false} />);
    expect(srText(html, 'wpt-sr')).toBe(LINES.join(' '));
    expect(html).toContain('class="wpt-vis" aria-hidden="true"');
  });

  it('reduced motion renders plain lines', () => {
    const html = renderToStaticMarkup(<WipeTitle lines={LINES} reduce />);
    expect(html).toBe(`<h2 class="wpt" data-reduce="true"><span class="wpt-ln" data-last="false">${LINES[0]}</span><span class="wpt-ln" data-last="true">${LINES[1]}</span></h2>`);
  });

  it('fits the intro in 1.3 s', () => {
    for (const n of [1, 2, 3]) expect(wipeTiming(n).total).toBeLessThanOrEqual(WIPE_TITLE_TOTAL_S + 1e-9);
  });
});

describe('SceneRise', () => {
  it('renders its children (reduced motion: at once)', () => {
    const html = renderToStaticMarkup(<SceneRise reduce><p>Scene</p></SceneRise>);
    expect(html).toContain('<p>Scene</p>');
    expect(html).toContain('data-settled="true"');
    expect(renderToStaticMarkup(<SceneRise reduce={false}><p>Scene</p></SceneRise>)).toContain('<p>Scene</p>');
  });

  it('uses no window or scroll listeners', () => {
    const src = source('components/service-hub/business/composition/SceneRise.web.tsx');
    expect(src).not.toMatch(/window\.addEventListener/);
    expect(src).not.toMatch(/['"]scroll['"]|onScroll|useScroll/);
  });
});
