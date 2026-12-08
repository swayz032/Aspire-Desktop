/**
 * @jest-environment jsdom
 */
import React from 'react';
import fixture from '../../../../dev/magic-canvas-demo/demo_world.json';
import type { CompositionPlan } from '@/lib/magicCanvas/composition';
import type { BusinessWorld } from '../businessWorld';
import { composeScene } from '../composition/director';
import type { VisualOf } from '../presentations/contract';
import { ChartPie, chartPieStyles } from '../presentations/ChartPie.web';
import { ImageComparison, imageComparisonStyles, sliderKeyTarget } from '../presentations/ImageComparison.web';
import { ProgressiveFluxLoader, progressiveFluxLoaderStyles } from '@/components/ui/ProgressiveFluxLoader.web';
import { GlowingShadow, glowingShadowStyles } from '@/components/ui/GlowingShadow.web';

// recharts' ESM dependencies (immer) don't load under jest-expo (see canvasType.test.ts). This stand-in records exactly
// what the pie is asked to draw — values, colours, inner radius, padding, animation — so the truth checks still run.
type MockReact = typeof React;
type MockKids = { children?: React.ReactNode };
type MockPieProps = MockKids & { data: { cents: number }[]; innerRadius?: number | string; paddingAngle?: number; isAnimationActive?: boolean };
jest.mock('recharts', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const R = require('react') as MockReact;
  return {
    ResponsiveContainer: ({ children }: MockKids) => R.createElement('div', { 'data-mock': 'responsive' }, children),
    PieChart: ({ children }: MockKids) => R.createElement('svg', { 'data-mock': 'pie-chart' }, children),
    Pie: ({ data, children, innerRadius, paddingAngle, isAnimationActive }: MockPieProps) => R.createElement('g', {
      'data-mock': 'pie', 'data-values': data.map((d) => d.cents).join(','), 'data-inner': String(innerRadius),
      'data-padding': String(paddingAngle ?? 0), 'data-animate': String(isAnimationActive),
    }, children),
    Cell: ({ fill }: { fill: string }) => R.createElement('path', { 'data-fill': fill }),
  };
});

// This React Native project ships no @types/react-dom; the server renderer's one function is typed here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (el: React.ReactElement) => string };

const world = fixture as unknown as BusinessWorld;
const DESK = { viewportWidth: 1440, reducedMotion: false };
const plan = (intent: 'cost_composition', projectId: string): CompositionPlan => {
  const r = composeScene(world, { intent, projectId }, DESK);
  if (!r.ok) throw new Error(JSON.stringify(r.violations));
  return r.plan;
};
const donutOf = (p: CompositionPlan): VisualOf<'proportion-donut'> => {
  if (p.visual.primitive !== 'proportion-donut') throw new Error('expected a proportion-donut visual');
  return p.visual;
};

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#x27;': "'", '&#39;': "'", '&nbsp;': ' ' };
const decode = (s: string) => s.replace(/&(?:amp|lt|gt|quot|nbsp|#x27|#39);/g, (m) => ENTITIES[m]);
const VOID = new Set(['img', 'br', 'hr', 'input', 'meta', 'link', 'source', 'wbr']);

/** Text a sighted reader sees: every text node outside `aria-hidden` subtrees (Sliding Number's decorative digit stacks). */
function visibleText(html: string): string[] {
  const out: string[] = [];
  const hidden: boolean[] = [];
  const re = /<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>|([^<]+)/g;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    const [, closing, tag, attrs, selfClosing, text] = m;
    if (text !== undefined) { if (!hidden.includes(true)) out.push(decode(text)); continue; }
    if (closing) { hidden.pop(); continue; }
    if (selfClosing || VOID.has(tag.toLowerCase())) continue;
    hidden.push(/\baria-hidden="true"/.test(attrs));
  }
  return out;
}
const joined = (html: string) => visibleText(html).join('');
/** Every visible text node must come from the plan (or be a formatted plan figure): nothing invented. */
const expectOnlyFrom = (html: string, allowed: readonly string[]) => {
  const corpus = allowed.join('\n');
  for (const node of visibleText(html).map((t) => t.trim()).filter(Boolean)) expect(corpus).toContain(node);
};

/** A rule whose selector starts with a class that is not under the `.scn` stage (decimals like `,.12` are not classes). */
const UNSCOPED = /(^|[{},]\s*)\.(?=[a-z])(?!scn )/m;
const usd = (cents: number) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

describe('ChartPie — the donut’s alternative, from the Director’s real plans', () => {
  const cases = [plan('cost_composition', 'P-03'), plan('cost_composition', 'P-01')];

  it.each(cases.map((p) => [p.subjectId, p] as const))('%s: every caption, centre label and legend sentence from the plan is on screen', (_id, p) => {
    const v = donutOf(p);
    const html = renderToStaticMarkup(<ChartPie v={v} reduce={false} photos={{}} />);
    const text = joined(html);
    expect(v.caption).toBeTruthy();
    expect(text).toContain(v.caption);
    expect(text).toContain(v.center.label);
    for (const s of v.slices) expect(text).toContain(s.explain ?? s.label);
    // The centre figure is the plan's percent, one decimal, exposed exactly (rolling digits are decorative).
    expect(html).toContain(`${v.center.percent.toFixed(1)}%`);
    // Each legend amount is bold inside its own sentence.
    for (const s of v.slices) expect(html).toContain(`<b>${usd(s.cents)}</b>`);
  });

  it('invents nothing: every visible string is a plan string or a formatted plan figure', () => {
    for (const p of cases) {
      const v = donutOf(p);
      const allowed = [v.caption ?? '', v.center.label, `${v.center.percent.toFixed(1)}%`, ...v.slices.flatMap((s) => [s.label, s.explain ?? '', usd(s.cents)])];
      expectOnlyFrom(renderToStaticMarkup(<ChartPie v={v} reduce={false} photos={{}} />), allowed);
    }
  });

  it('falls back to label + amount for a slice without a sentence, and draws exactly the plan’s slices', () => {
    const v = donutOf(cases[0]);
    const bare: VisualOf<'proportion-donut'> = { ...v, slices: v.slices.map(({ explain: _explain, ...s }) => s) };
    const text = joined(renderToStaticMarkup(<ChartPie v={bare} reduce={false} photos={{}} />));
    for (const s of bare.slices) expect(text).toContain(`${s.label}${usd(s.cents)}`);
    expect(v.slices.reduce((n, s) => n + s.cents, 0)).toBe(v.totalCents);
  });

  it('is a true pie: slices exactly the plan’s cents, no centre hole, no gaps, the composer’s tones (one orange)', () => {
    for (const p of cases) {
      const v = donutOf(p);
      const html = renderToStaticMarkup(<ChartPie v={v} reduce={false} photos={{}} />);
      expect(html).toContain(`data-values="${v.slices.map((s) => s.cents).join(',')}"`);
      expect(html).toContain('data-inner="0"');
      expect(html).toContain('data-padding="0"');
      const TONE: Record<string, string> = { 'neutral-1': '#b0b0b5', 'neutral-2': '#8e8e93', 'neutral-3': '#6c6c70', accent: '#cc5500', risk: '#ff453a', caution: '#ffd60a' };
      expect([...html.matchAll(/data-fill="([^"]+)"/g)].map((m) => m[1])).toEqual(v.slices.map((s) => TONE[s.tone]));
      expect(html.match(/#cc5500/g)?.length).toBe(2); // one slice + its legend swatch
      // The chart is decorative to assistive tech; the legend carries the facts.
      expect(html).toMatch(/<div class="scn-pie-chart" aria-hidden="true">/);
    }
  });

  it('reduced motion renders the same text and draws the pie at once', () => {
    const v = donutOf(cases[0]);
    const still = renderToStaticMarkup(<ChartPie v={v} reduce photos={{}} />);
    const live = renderToStaticMarkup(<ChartPie v={v} reduce={false} photos={{}} />);
    expect(visibleText(still)).toEqual(visibleText(live));
    expect(still).toContain('data-animate="false"');
    expect(live).toContain('data-animate="true"');
  });

  it('styles stay on the stage, under its own prefix, with role-based type only', () => {
    expect(chartPieStyles).not.toMatch(UNSCOPED);
    expect(chartPieStyles.match(/\.scn-[\w-]+/g)?.every((c) => c.startsWith('.scn-pie'))).toBe(true);
    expect(chartPieStyles).not.toMatch(/font-size:\s*\d/);
  });
});

describe('ImageComparison — Living Project History', () => {
  // The Director emits no image-compare plan yet; this block uses the world's real photo id for "today" and follows the
  // primitive's contract for the planned-finish image (labelled as an illustration).
  const project = (world.projects as unknown as { id: string; heroAssetId: string }[]).find((p) => p.id === 'P-03');
  if (!project) throw new Error('P-03 missing from the demo world');
  const v: VisualOf<'image-compare'> = {
    primitive: 'image-compare',
    before: { assetId: project.heroAssetId, label: 'Today' },
    after: { assetId: 'IMG-P-03-finish', label: 'Planned finish (illustration)' },
    caption: "The roof as the crew photographed it today, beside the planned finish.",
  };
  const both = { [v.before.assetId]: 'blob:test/before', [v.after.assetId]: 'blob:test/after' };

  it('draws both labels on their sides, the caption under, and starts at 50%', () => {
    const html = renderToStaticMarkup(<ImageComparison v={v} reduce={false} photos={both} />);
    const text = joined(html);
    for (const s of [v.before.label, v.after.label, v.caption]) expect(text).toContain(s);
    expect(html).toMatch(/data-side="before"[^>]*>Today</);
    expect(html).toMatch(/data-side="after"[^>]*>Planned finish \(illustration\)</);
    expect(html).toContain('src="blob:test/before"');
    expect(html).toContain('src="blob:test/after"');
    expect(html).toContain('clip-path:inset(0 0 0 50%)');
    expect(html).toMatch(/<figcaption class="scn-ic-cap">The roof as the crew photographed it today, beside the planned finish\.<\/figcaption><\/figure>$/);
  });

  it('is a keyboard slider with full ARIA', () => {
    const html = renderToStaticMarkup(<ImageComparison v={v} reduce={false} photos={both} />);
    expect(html).toMatch(/role="slider"/);
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-valuemin="0"');
    expect(html).toContain('aria-valuemax="100"');
    expect(html).toContain('aria-valuenow="50"');
    expect(html).toContain('aria-valuetext="Today 50%, Planned finish (illustration) 50%"');
    expect([sliderKeyTarget('ArrowRight', 50), sliderKeyTarget('ArrowUp', 50), sliderKeyTarget('ArrowLeft', 50), sliderKeyTarget('ArrowDown', 50)]).toEqual([55, 55, 45, 45]);
    expect([sliderKeyTarget('Home', 50), sliderKeyTarget('End', 50), sliderKeyTarget('PageUp', 50), sliderKeyTarget('PageDown', 50)]).toEqual([0, 100, 60, 40]);
    expect([sliderKeyTarget('ArrowRight', 98), sliderKeyTarget('ArrowLeft', 3), sliderKeyTarget('ArrowRight', 47.3)]).toEqual([100, 0, 52]);
    expect(sliderKeyTarget('Enter', 50)).toBeNull();
    expect(sliderKeyTarget('Tab', 50)).toBeNull();
  });

  it('invents nothing, and reduced motion renders the same text', () => {
    const live = renderToStaticMarkup(<ImageComparison v={v} reduce={false} photos={both} />);
    const still = renderToStaticMarkup(<ImageComparison v={v} reduce photos={both} />);
    expectOnlyFrom(live, [v.before.label, v.after.label, v.caption]);
    expect(visibleText(still)).toEqual(visibleText(live));
    expect(still).toContain('data-motion="none"');
  });

  it('a missing image → the available one full with its own label; no slider, no empty box', () => {
    const onlyBefore = renderToStaticMarkup(<ImageComparison v={v} reduce={false} photos={{ [v.before.assetId]: 'blob:test/before' }} />);
    expect(onlyBefore.match(/<img /g)?.length).toBe(1);
    expect(onlyBefore).toContain('src="blob:test/before"');
    expect(joined(onlyBefore)).toContain(v.before.label);
    expect(joined(onlyBefore)).not.toContain(v.after.label);
    expect(onlyBefore).not.toContain('role="slider"');

    const onlyAfter = renderToStaticMarkup(<ImageComparison v={v} reduce={false} photos={{ [v.after.assetId]: 'blob:test/after' }} />);
    expect(onlyAfter.match(/<img /g)?.length).toBe(1);
    expect(joined(onlyAfter)).toContain(v.after.label);
    expect(joined(onlyAfter)).not.toContain(v.before.label);

    const none = renderToStaticMarkup(<ImageComparison v={v} reduce={false} photos={{}} />);
    expect(none).not.toContain('<img');
    expect(none).not.toContain('scn-ic-frame');
    expect(joined(none)).toBe(v.caption);
  });

  it('styles stay on the stage under the scn-ic- prefix, role-based type only, no window-level listeners', () => {
    expect(imageComparisonStyles).not.toMatch(UNSCOPED);
    expect(imageComparisonStyles.match(/\.scn-[\w-]+/g)?.every((c) => c.startsWith('.scn-ic'))).toBe(true);
    expect(imageComparisonStyles).not.toMatch(/font-size:\s*\d/);
    expect(imageComparisonStyles).toContain('aspect-ratio: 16 / 9');
    expect(imageComparisonStyles).toContain('border-radius: 16px');
    expect(imageComparisonStyles).toContain('object-fit: cover');
    expect(ImageComparison.toString()).not.toMatch(/window\.|document\.addEventListener|setInterval|setTimeout/);
  });
});

describe('ProgressiveFluxLoader — real phases, never a percentage', () => {
  const PHASES = [
    { key: 'map', label: 'Loading the map' },
    { key: 'jobs', label: 'Placing your jobs' },
    { key: 'frame', label: 'Framing the view' },
  ] as const;
  const render = (current: number) => renderToStaticMarkup(<ProgressiveFluxLoader phases={PHASES} current={current} label="Getting your job map ready" />);
  const states = (html: string) => [...html.matchAll(/data-state="(\w+)"/g)].map((m) => m[1]);

  it('is a polite status that names the step happening now', () => {
    const html = render(1);
    expect(html).toMatch(/^<div class="pfl" role="status" aria-live="polite"/);
    expect(joined(html)).toBe('Getting your job map readyPlacing your jobs');
    expect(states(html)).toEqual(['done', 'now', 'next']);
  });

  it('only `current` moves it: first step, and every step settled once done', () => {
    expect(states(render(0))).toEqual(['now', 'next', 'next']);
    expect(joined(render(0))).toContain('Loading the map');
    expect(states(render(-2))).toEqual(['now', 'next', 'next']);
    expect(states(render(3))).toEqual(['done', 'done', 'done']);
    expect(states(render(Number.NaN))).toEqual(['now', 'next', 'next']);
    expect(render(2)).toBe(render(2));
  });

  it('never renders a percentage or a progress value', () => {
    for (const c of [0, 1, 2, 3]) {
      const html = render(c);
      expect(html).not.toMatch(/\d\s*%|%/);
      expect(html).not.toMatch(/aria-valuenow|aria-valuetext|role="progressbar"|<progress/);
      expect(visibleText(html).join(' ')).not.toMatch(/\d/);
    }
  });

  it('styles are self-contained (pfl-), accent fills #cc5500, motion off when reduced', () => {
    expect(progressiveFluxLoaderStyles).toContain('#cc5500');
    expect(progressiveFluxLoaderStyles.match(/\.[a-z][\w-]*/g)?.every((c) => c.startsWith('.pfl'))).toBe(true);
    expect(progressiveFluxLoaderStyles).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*transition: none/);
    expect(progressiveFluxLoaderStyles).not.toMatch(/animation|@keyframes|infinite/); // no perpetual motion (Aspire standards)
    expect(progressiveFluxLoaderStyles).not.toMatch(/font-size:\s*\d/);
  });
});

describe('GlowingShadow — the one supporting accent', () => {
  it('wraps the object without changing it; inactive = no glow', () => {
    const html = renderToStaticMarkup(<GlowingShadow active={false}><p>Crew C</p></GlowingShadow>);
    expect(html).toContain('data-active="false"');
    expect(html).toContain('<p>Crew C</p>');
    expect(html).toMatch(/class="gls-glow" aria-hidden="true" style="opacity:0/);
  });

  it('marks the active object and follows its radius', () => {
    const html = renderToStaticMarkup(<GlowingShadow active radius={24}><p>Crew C</p></GlowingShadow>);
    expect(html).toContain('data-active="true"');
    expect(html).toContain('--gls-r:24px');
    expect(joined(html)).toBe('Crew C');
  });

  it('is burnt orange, outside the box, and never loops or pulses', () => {
    expect(glowingShadowStyles).toContain('rgba(204,85,0');
    expect(glowingShadowStyles).not.toMatch(/animation|@keyframes|infinite|hue/);
    expect(glowingShadowStyles).toMatch(/pointer-events: none/);
    expect(glowingShadowStyles).not.toMatch(/inset \d|margin|padding/);
  });
});
