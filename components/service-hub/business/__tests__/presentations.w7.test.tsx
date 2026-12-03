import React from 'react';
import fs from 'fs';
import path from 'path';
import type { VisualOf } from '../presentations/contract';
import { ScrollStackingCards, scrollStackingCardsStyles, stackPose } from '../presentations/ScrollStackingCards.web';
import { ScrollStackingTilt, scrollStackingTiltStyles, tiltPose } from '../presentations/ScrollStackingTilt.web';
import { WorksWheel, worksWheelStyles, wheelPlace } from '../presentations/WorksWheel.web';
import { FeatureCarousel, featureCarouselStyles } from '../presentations/FeatureCarousel.web';
import { highlightedFirst, highlightedIndex } from '../presentations/researchDeck.web';

// This React Native project ships no @types/react-dom; the server renderer's one function is typed here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server') as { renderToStaticMarkup: (el: React.ReactElement) => string };

type Evidence = VisualOf<'evidence-list'>;

/** Real gated blocks (plans.json: evidence:P-03, evidence:P-03:E-09, evidence:P-01). */
const ORDER = { key: 'E-07', tag: 'Update on your order', title: 'Your order from Capital Roofing Supply', detail: 'It was meant to arrive Wednesday, Dec 2, and now comes Friday, Dec 4. It costs $4,250.' };
const GULF = { key: 'E-08', tag: 'Quote', title: 'Gulf Materials quoted $4,480', detail: 'They could deliver Wednesday, Dec 2, but haven\'t confirmed they have the right roofing membrane in stock.' };
const PINE = { key: 'E-09', tag: 'Quote', title: 'Pine Belt Building Supply quoted $3,890', detail: 'They could deliver Saturday, Dec 5. It\'s $360 cheaper, but it comes after your own order, so it won\'t fix the delay.' };
const P03: Evidence = { primitive: 'evidence-list', items: [{ ...ORDER, highlighted: false }, { ...GULF, highlighted: true }, { ...PINE, highlighted: false }] };
const P03_E09: Evidence = { primitive: 'evidence-list', items: [{ ...ORDER, highlighted: false }, { ...GULF, highlighted: false }, { ...PINE, highlighted: true }] };
const P01: Evidence = { primitive: 'evidence-list', items: [{ key: 'O-01', tag: 'Update on your order', title: 'Your order from Gulf Materials', detail: 'It cost $6,400.', highlighted: true }] };

type Comp = (p: { v: Evidence; reduce: boolean; photos: Record<string, string> }) => React.ReactElement;
const COMPONENTS: [string, Comp, string, string][] = [
  ['ScrollStackingCards', ScrollStackingCards, 'ScrollStackingCards.web.tsx', scrollStackingCardsStyles],
  ['ScrollStackingTilt', ScrollStackingTilt, 'ScrollStackingTilt.web.tsx', scrollStackingTiltStyles],
  ['WorksWheel', WorksWheel, 'WorksWheel.web.tsx', worksWheelStyles],
  ['FeatureCarousel', FeatureCarousel, 'FeatureCarousel.web.tsx', featureCarouselStyles],
];
const PLANS: [string, Evidence][] = [['P-03', P03], ['P-03:E-09', P03_E09], ['P-01', P01]];

// motion schedules its frame loop through the React Native jest rAF polyfill; let that frame flush before teardown.
afterAll(() => new Promise<void>((done) => { setTimeout(done, 50); }));

const render = (C: Comp, v: Evidence, reduce: boolean) => renderToStaticMarkup(<C v={v} reduce={reduce} photos={{}} />);
const NBSP = new RegExp(String.fromCharCode(0xa0), 'g');
const decode = (s: string) => s.replace(/&#x27;/g, '\'').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(NBSP, ' ');

// The React Native jest setup aliases `window` to the global without DOM events; motion's projection layer subscribes
// to window resize when a motion element mounts. Give it inert listeners so server rendering can run here.
const win = globalThis as unknown as { addEventListener?: unknown; removeEventListener?: unknown };
if (typeof win.addEventListener !== 'function') win.addEventListener = () => undefined;
if (typeof win.removeEventListener !== 'function') win.removeEventListener = () => undefined;
/** Every text node in the markup (visible or not), decoded. */
const textNodes = (html: string) => html.split(/<[^>]+>/).map((t) => decode(t).trim()).filter(Boolean);
const planStrings = (v: Evidence) => v.items.flatMap((i) => [i.tag, i.title, i.detail ?? '']).filter(Boolean);

describe.each(COMPONENTS)('%s — W7 research presentation', (_name, C, file, styles) => {
  const source = fs.readFileSync(path.join(__dirname, '..', 'presentations', file), 'utf8');

  it.each(PLANS)('shows every record of %s and invents nothing', (_plan, v) => {
    for (const reduce of [false, true]) {
      const html = render(C, v, reduce);
      const text = decode(html.replace(/<[^>]+>/g, '\n'));
      for (const s of planStrings(v)) expect(text).toContain(s);
      const allowed = planStrings(v);
      for (const t of textNodes(html)) expect(allowed.some((s) => s.includes(t))).toBe(true);
    }
  });

  it.each(PLANS)('marks only the highlighted record of %s', (_plan, v) => {
    const html = render(C, v, false);
    const hk = v.items.find((i) => i.highlighted)?.key;
    const pairs = [...html.matchAll(/data-key="([^"]+)" data-highlighted="(true|false)"/g)].map((m) => [m[1], m[2]] as const);
    for (const it of v.items) expect(pairs.some(([k]) => k === it.key)).toBe(true);
    for (const [k, h] of pairs) expect(h === 'true').toBe(k === hk);
  });

  it('renders the same content with reduced motion', () => {
    for (const [, v] of PLANS) {
      expect(textNodes(render(C, v, true)).sort()).toEqual(textNodes(render(C, v, false)).sort());
    }
  });

  it('is hands-free: no owner controls, no scroll region, Tim’s beat picks the record (founder 2026-12-02)', () => {
    const html = render(C, P03, false);
    expect(html).not.toMatch(/<button|tabindex="0"|onclick/i);
    expect(html).toMatch(/aria-label="[^"]*records"/);
  });

  it('owner-driven only: no timers, frame loops, window listeners or GSAP', () => {
    expect(source).not.toMatch(/setInterval|setTimeout|requestAnimationFrame|addEventListener|gsap/);
  });

  it('scopes every style under the stage with its own prefix', () => {
    const prefix = /scn-(sk|st|ww|fc)-?/.exec(styles)?.[0].replace(/-$/, '') ?? '';
    const selectors = styles.match(/(^|[{}])\s*([^@{}][^{}]*)\{/g) ?? [];
    expect(selectors.length).toBeGreaterThan(5);
    for (const s of selectors) {
      const sel = s.replace(/^[{}]\s*/, '').replace(/\{$/, '').trim();
      if (sel.startsWith('@')) continue;
      for (const part of sel.split(',')) expect(part.trim()).toMatch(new RegExp(`^\\.scn \\.${prefix}`));
    }
    expect(styles).not.toMatch(/font-size:\s*\d/);
  });
});

describe('research deck helpers', () => {
  it('puts the highlighted record first and finds it', () => {
    expect(highlightedFirst(P03.items).map((i) => i.key)).toEqual(['E-08', 'E-07', 'E-09']);
    expect(highlightedFirst(P03_E09.items).map((i) => i.key)).toEqual(['E-09', 'E-07', 'E-08']);
    expect(highlightedIndex(P03.items)).toBe(1);
    expect(highlightedIndex(P01.items)).toBe(0);
  });

  it('shared deck helper has no timers or window listeners either', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'presentations', 'researchDeck.web.ts'), 'utf8');
    expect(src).not.toMatch(/setInterval|setTimeout|requestAnimationFrame|addEventListener|gsap/);
  });

  it('stack poses: the front card is flat and sharp, cards behind recede, the next one waits below', () => {
    const front = stackPose(1, 1, 3);
    expect(front).toMatchObject({ rotateX: 0, scale: 1, blur: 0, dim: 0, opacity: 1 });
    const behind = stackPose(0, 1, 3);
    expect(behind.scale).toBeLessThan(1);
    expect(behind.dim).toBeGreaterThan(0);
    expect(stackPose(2, 0, 3).opacity).toBe(0);
    expect(stackPose(1, 0, 3).opacity).toBe(1);
    const rest = tiltPose(0, 0);
    expect([rest.rotateX, rest.rotateZ, rest.shade].map(Math.abs)).toEqual([0, 0, 0]);
    expect(rest.opacity).toBe(1);
    expect(tiltPose(0, 1).rotateX).toBeLessThan(0);
  });

  it('wheel: the front record sits flat on the picture plane, neighbours turn away', () => {
    const f = wheelPlace(0);
    expect(f.rotateX === 0).toBe(true);
    expect(f.z).toContain('0.0000');
    expect(wheelPlace(1).rotateX).toBe(-38);
    expect(wheelPlace(2).opacity).toBe(0);
  });
});
