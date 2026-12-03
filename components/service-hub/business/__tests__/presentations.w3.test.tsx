/**
 * @jest-environment jsdom
 */
// motion/react touches window.addEventListener at render; the default react-native env's window has none.
import React from 'react';
import { ProductTimeline, productTimelineStyles } from '../presentations/ProductTimeline.web';
import { VisualizeBooking, visualizeBookingStyles, bookedDays } from '../presentations/VisualizeBooking.web';
import { GrowthStory, growthStoryStyles, railSegment } from '../presentations/GrowthStory.web';
import type { PresentationProps, VisualOf } from '../presentations/contract';

// This React Native project ships no @types/react-dom; the server renderer's one function is typed here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (el: React.ReactElement) => string };

type Track = VisualOf<'timeline-track'>;

/** Real gated blocks (demo world): time_dependency:P-03 — the late-delivery story with the job photo. */
const P03: Track = {
  primitive: 'timeline-track',
  photoAssetId: 'IMG-P-03-hero',
  points: [
    { key: 'O-03:planned', date: 'Dec 2', label: 'Membrane was due', sub: 'Original date', accent: false },
    { key: 'S-03', date: 'Dec 3', label: "Crew C's work day", sub: 'At risk', accent: true },
    { key: 'O-03:reported', date: 'Dec 4', label: 'Membrane arrives', sub: 'New date', accent: false },
  ],
};

/** time_dependency:P-05 — a non-delay job whose two points share one date (Dec 7). */
const P05: Track = {
  primitive: 'timeline-track',
  photoAssetId: 'IMG-P-05-hero',
  points: [
    { key: 'S-05', label: 'Site setup', sub: 'No crew yet', accent: false, date: 'Dec 7' },
    { key: 'P-05:milestone', label: 'Crew starts on site', sub: 'Deadline', accent: true, date: 'Dec 7' },
  ],
};

const PHOTOS = { 'IMG-P-03-hero': 'blob:p03-hero', 'IMG-P-05-hero': 'blob:p05-hero' };

type Presentation = (props: PresentationProps<'timeline-track'>) => React.ReactElement;
const CASES: readonly { name: string; C: Presentation; prefix: string; css: string }[] = [
  { name: 'Product Timeline', C: ProductTimeline, prefix: 'scn-ptl', css: productTimelineStyles },
  { name: 'Visualize Booking', C: VisualizeBooking, prefix: 'scn-bk', css: visualizeBookingStyles },
  { name: 'Growth Story', C: GrowthStory, prefix: 'scn-gs', css: growthStoryStyles },
];
const BLOCKS: readonly [string, Track][] = [['P-03 (delay)', P03], ['P-05 (next deadline)', P05]];

const render = (C: Presentation, v: Track, reduce: boolean) => renderToStaticMarkup(<C v={v} reduce={reduce} photos={PHOTOS} />);
const decode = (s: string) => s.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** Every visible text node, in document order. */
const texts = (html: string) => html.split(/<[^>]*>/).map((s) => decode(s).trim()).filter(Boolean);
const allowed = (v: Track) => new Set(v.points.flatMap((p) => [p.date, p.label, p.sub]));
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

describe.each(CASES)('$name — Show time presentation (W3)', ({ C, prefix, css }) => {
  describe.each(BLOCKS)('%s', (_label, v) => {
    const html = render(C, v, false);
    const still = render(C, v, true);

    it('renders every point’s date, label and sub', () => {
      const seen = texts(html);
      for (const p of v.points) {
        expect(seen).toContain(p.date);
        expect(seen).toContain(p.label);
        expect(seen).toContain(p.sub);
      }
    });

    it('invents no visible text, labels or captions', () => {
      const ok = allowed(v);
      for (const t of texts(html)) expect(ok.has(t)).toBe(true);
      for (const [, , value] of html.matchAll(/(aria-label|title|alt)="([^"]*)"/g)) expect(value === '' || ok.has(decode(value))).toBe(true);
    });

    it('is an ordered list with one item per point, in the plan’s order', () => {
      expect(count(html, /<ol\b/g)).toBe(1);
      expect(count(html, /<li\b/g)).toBe(v.points.length);
      const order = v.points.map((p) => texts(html).indexOf(p.label));
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    });

    it('marks exactly the accent point', () => {
      const accent = v.points.find((p) => p.accent);
      expect(accent).toBeDefined();
      const items = [...html.matchAll(/<li\b[^>]*>[\s\S]*?<\/li>/g)].map((m) => m[0]);
      const marked = items.filter((li) => /^<li\b[^>]*data-accent="true"/.test(li));
      expect(marked).toHaveLength(1);
      expect(decode(marked[0])).toContain(accent?.label ?? '∅');
      expect(count(html, /<li\b[^>]*data-accent="false"/g)).toBe(v.points.length - 1);
    });

    it('reduced motion renders the same content in its final state', () => {
      expect(texts(still)).toEqual(texts(html));
      expect(still).not.toMatch(/opacity:0(?![.\d])|scale[XY]?\(0\)|translateY\(1[01]\d%\)/);
      // …and the animated render really starts from an entrance state (proves the reveal exists).
      expect(html).toMatch(/opacity:0(?![.\d])|scale[XY]?\(0\)|translateY\(110%\)/);
    });

    it('uses only its own class prefix', () => {
      const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/)).filter(Boolean);
      expect(classes.length).toBeGreaterThan(0);
      for (const c of classes) expect(c === prefix || c.startsWith(`${prefix}-`)).toBe(true);
    });
  });

  it('styles: every rule is scoped under the stage, own prefix only, sizes only from type roles, 14px floor', () => {
    for (const m of css.matchAll(/(?:^|[{},])\s*(\.scn[^\s{,]*)/gm)) expect(m[1]).toBe('.scn');
    for (const [cls] of css.matchAll(/\.scn-[\w-]+/g)) expect(cls === `.${prefix}` || cls.startsWith(`.${prefix}-`)).toBe(true);
    const sizes = [...css.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1].trim());
    expect(sizes.length).toBeGreaterThan(0);
    for (const s of sizes) expect(s).toMatch(/^var\(--type-[a-z-]+\)$/);
    expect(css).not.toMatch(/\b(gsap|tailwind)\b/i);
    // Aspire design standards: no glow halos, no decorative gradients, 4/8 px rhythm on every spacing value.
    expect(css).not.toMatch(/box-shadow:\s*0 0 0 [2-9]px rgba\(204/);
    expect(css).not.toMatch(/gradient\(/);
    for (const [, decl] of css.matchAll(/(?:^|[;{\s])((?:margin|padding|gap|column-gap|row-gap|min-height)[\w-]*:[^;]+);/g)) {
      for (const [, px] of decl.matchAll(/(-?\d+(?:\.\d+)?)px/g)) if (Number.isInteger(Number(px))) expect(Math.abs(Number(px)) % 4).toBe(0); // fractional = centring a dot/hairline
    }
  });
});

describe('Product Timeline — the job photo', () => {
  it('leads the composition when the plan references one, never stretched', () => {
    const html = render(ProductTimeline, P03, false);
    expect(html).toContain('<img class="scn-ptl-photo" src="blob:p03-hero" alt=""');
    expect(productTimelineStyles).toMatch(/\.scn-ptl-photo \{[^}]*object-fit: cover;[^}]*border-radius: 16px;/);
  });

  it('renders the track alone when the photo is missing', () => {
    expect(renderToStaticMarkup(<ProductTimeline v={P03} reduce={false} photos={{}} />)).not.toContain('<img');
    expect(renderToStaticMarkup(<ProductTimeline v={{ ...P03, photoAssetId: undefined }} reduce={false} photos={PHOTOS} />)).not.toContain('<img');
  });

  it('alternates milestones above and below the line', () => {
    const sides = [...render(ProductTimeline, P03, true).matchAll(/data-side="(top|bottom)"/g)].map((m) => m[1]);
    expect(sides).toEqual(['top', 'bottom', 'top']);
  });
});

describe('Visualize Booking — days are the plan’s own date labels', () => {
  it('gives each distinct date one tile, in order, and books each point on its day', () => {
    expect(bookedDays(P03.points).map((d) => [d.date, d.bookings.length, d.accent])).toEqual([['Dec 2', 1, false], ['Dec 3', 1, true], ['Dec 4', 1, false]]);
    expect(bookedDays(P05.points).map((d) => [d.date, d.bookings.length, d.accent])).toEqual([['Dec 7', 2, true]]);
    const html = render(VisualizeBooking, P05, true);
    expect(count(html, /class="scn-bk-day"/g)).toBe(1);
    expect(count(html, /class="scn-bk-pip"/g)).toBe(2);
    expect(count(render(VisualizeBooking, P03, true), /class="scn-bk-day"/g)).toBe(3);
  });

  it('keeps the repeated calendar strip out of the accessibility tree', () => {
    expect(render(VisualizeBooking, P03, false)).toMatch(/<div class="scn-bk-days" aria-hidden="true"/);
  });
});

describe('Growth Story — the rail draws through each milestone in order', () => {
  it('is one continuous draw: each row starts where the previous ended', () => {
    for (const n of [2, 3, 5]) {
      let end = 0;
      for (let i = 0; i < n; i += 1) {
        const s = railSegment(i, n);
        expect(s.delay).toBeCloseTo(end, 6);
        end = s.delay + s.duration;
      }
      expect(end).toBeCloseTo((n - 1) * 0.3, 6);
    }
  });
});
