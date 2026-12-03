import React from 'react';
import type { EntranceProps } from '../entrances/entranceRegistry';
import { ZoomEntrance, zoomStripLayout, zoomCurve, curveRect, coverClip, ZOOM_MAX_STRIP } from '../entrances/ZoomEntrance.web';
import { CircularRevealEntrance, circularRevealGeometry } from '../entrances/CircularRevealEntrance.web';
import { ImageRevealEntrance, imageRevealGeometry, revealMask } from '../entrances/ImageRevealEntrance.web';
import { InkBlotEntrance, inkGeometry } from '../entrances/InkBlotEntrance.web';
import { ease } from '../entrances/entranceRuntime';
import { entranceStyles } from '../entrances/entranceStyles';
import { heroRect } from '../heroLayout';

// This React Native project ships no @types/react-dom; the server renderer's one function is typed here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server') as { renderToStaticMarkup: (el: React.ReactElement) => string };

// The react-native jest setup defines a bare `window` with no event target methods; motion's DOM components
// subscribe to it while rendering. Test-environment shim only.
type Listenable = { addEventListener?: () => void; removeEventListener?: () => void };
const win = (globalThis as unknown as { window?: Listenable }).window;
if (win && typeof win.addEventListener !== 'function') {
  win.addEventListener = () => {};
  win.removeEventListener = () => {};
}
// motion's frame loop schedules through the setup's setTimeout-based rAF; keep it from firing after teardown.
beforeAll(() => { jest.useFakeTimers(); });
afterAll(() => { jest.clearAllTimers(); jest.useRealTimers(); });

const stage = { w: 1440, h: 900 };
const target = heroRect(stage, 16 / 9, 1536);
const narrowTarget = heroRect({ w: 780, h: 1000 }, 16 / 9, 1536);
const origin = { left: 300, top: 420, width: 64, height: 48 };
const base: EntranceProps = {
  photo: 'blob:job-photo', origin, target, stage, strip: ['blob:a', 'blob:b', 'blob:c'], reduce: false, onDone: () => {},
};
const ENTRANCES = [
  ['zoom', ZoomEntrance],
  ['circular-reveal', CircularRevealEntrance],
  ['image-reveal', ImageRevealEntrance],
  ['ink-blot', InkBlotEntrance],
] as const;
const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe('entrances — render contract', () => {
  it.each(ENTRANCES)('%s renders the opening photo in a decorative, inert overlay', (id, Entrance) => {
    const html = renderToStaticMarkup(<Entrance {...base} />);
    expect(html).toContain(`data-entrance="${id}"`);
    expect(html).toContain('blob:job-photo');
    expect(html).toContain('mpf-ent-root');
    expect(html).toContain('aria-hidden="true"');
  });

  it.each(ENTRANCES)('%s renders nothing for reduced motion or a missing photo', (_id, Entrance) => {
    expect(renderToStaticMarkup(<Entrance {...base} reduce />)).toBe('');
    expect(renderToStaticMarkup(<Entrance {...base} photo={undefined} />)).toBe('');
  });

  it('marks every image decorative, undraggable and async-decoded', () => {
    for (const [, Entrance] of ENTRANCES) {
      const html = renderToStaticMarkup(<Entrance {...base} />);
      for (const img of html.match(/<img[^>]*>/g) ?? []) {
        expect(img).toContain('alt=""');
        expect(img).toContain('draggable="false"');
        expect(img).toContain('decoding="async"');
      }
    }
  });

  it('zoom draws the strip photos (capped, without repeating the opening photo) and the opening card last', () => {
    const many = Array.from({ length: 12 }, (_, i) => `blob:s${i}`);
    const html = renderToStaticMarkup(<ZoomEntrance {...base} strip={['blob:job-photo', ...many]} />);
    expect(html.match(/mpf-ent-zoom-card/g)).toHaveLength(ZOOM_MAX_STRIP);
    expect(html.match(/src="blob:job-photo"/g)).toHaveLength(1); // React 19 also emits a preload <link> per image
    expect(html.lastIndexOf('mpf-ent-zoom-hero')).toBeGreaterThan(html.lastIndexOf('mpf-ent-zoom-card'));
    expect(renderToStaticMarkup(<ZoomEntrance {...base} strip={[]} />)).toContain('mpf-ent-zoom-hero');
  });

  it('scopes every style rule under .mpf .mpf-ent-', () => {
    const selectors = entranceStyles.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@container[^{]*\{/g, '').match(/[^{}]+(?=\{)/g) ?? [];
    expect(selectors.length).toBeGreaterThan(5);
    for (const sel of selectors) for (const part of sel.split(',')) expect(part.trim()).toMatch(/^\.mpf \.mpf-ent-/);
  });
});

describe('Zoom Slider geometry', () => {
  it('lands the opening card exactly on the hero card, radius 22', () => {
    for (const o of [origin, null]) {
      for (const count of [0, 3]) {
        const { hero } = zoomStripLayout({ target, origin: o, count }, 1);
        close(hero.rect.left, target.left);
        close(hero.rect.top, target.top);
        close(hero.rect.width, target.width);
        close(hero.rect.height, target.height);
        expect(hero.radius).toBe(22);
        expect(hero.opacity).toBe(1);
      }
    }
  });

  it('starts on the bubble when there is an origin, and on the curve when there is none', () => {
    const fromBubble = zoomStripLayout({ target, origin, count: 2 }, 0).hero;
    expect(fromBubble.rect).toEqual(origin);
    expect(fromBubble.radius).toBe(13);
    const fromCurve = zoomStripLayout({ target, origin: null, count: 0 }, 0).hero;
    const c = zoomCurve(target);
    close(fromCurve.rect.top + fromCurve.rect.height, c.baseline);
    expect(fromCurve.rect.width).toBeLessThan(c.frontW);
    expect(fromCurve.opacity).toBe(0);
  });

  it('puts the curve front slot on the hero card’s bottom-left corner', () => {
    for (const t of [target, narrowTarget]) {
      const front = curveRect(zoomCurve(t), 0);
      close(front.left, t.left);
      close(front.top + front.height, t.top + t.height);
      close(front.width / front.height, t.width / t.height);
    }
  });

  it('keeps every strip card bottom-anchored on the baseline throughout', () => {
    for (const t of [0, 0.1, 0.25, 0.5, 0.75, 1]) {
      const f = zoomStripLayout({ target, origin, count: 4 }, t);
      for (const card of f.strip) close(card.rect.top + card.rect.height, f.curve.baseline);
    }
  });

  it('grows cards monotonically toward the front', () => {
    for (const t of [0, 0.3, 0.6]) {
      const f = zoomStripLayout({ target, origin: null, count: 4 }, t);
      const ordered = [...f.strip].reverse(); // deepest first
      for (let i = 1; i < ordered.length; i += 1) {
        expect(ordered[i].rect.left).toBeGreaterThanOrEqual(ordered[i - 1].rect.left);
        expect(ordered[i].rect.width).toBeGreaterThanOrEqual(ordered[i - 1].rect.width);
        expect(ordered[i].rect.height).toBeGreaterThanOrEqual(ordered[i - 1].rect.height);
      }
    }
    const c = zoomCurve(target);
    for (let d = 0; d < 4; d += 0.25) {
      expect(curveRect(c, d).width).toBeGreaterThanOrEqual(curveRect(c, d + 0.25).width);
      expect(curveRect(c, d).height).toBeGreaterThanOrEqual(curveRect(c, d + 0.25).height);
    }
  });

  it('moves the opening card one way on every edge when it rides the curve alone (no bounce, no back-track)', () => {
    let prev = zoomStripLayout({ target, origin: null, count: 0 }, 0).hero.rect;
    for (let i = 1; i <= 100; i += 1) {
      const r = zoomStripLayout({ target, origin: null, count: 0 }, i / 100).hero.rect;
      expect(r.left).toBeGreaterThanOrEqual(prev.left - 1e-9);
      expect(r.left + r.width).toBeGreaterThanOrEqual(prev.left + prev.width - 1e-9);
      expect(r.top).toBeLessThanOrEqual(prev.top + 1e-9);
      prev = r;
    }
  });

  it('fades the strip away as the card lands', () => {
    const end = zoomStripLayout({ target, origin, count: 3 }, 1);
    for (const card of end.strip) expect(card.opacity).toBe(0);
  });

  it('crops strip cards like object-fit: cover with a uniform scale (never stretched)', () => {
    const rect = { left: 120, top: 400, width: 90, height: 160 };
    const c = coverClip(rect, 500, 280, 8);
    close(c.x + c.scale * c.insetX, rect.left);
    close(c.y + c.scale * c.insetY, rect.top);
    close(c.scale * (500 - 2 * c.insetX), rect.width);
    close(c.scale * (280 - 2 * c.insetY), rect.height);
    expect(c.insetX).toBeGreaterThanOrEqual(0);
    expect(c.insetY).toBeGreaterThanOrEqual(0);
    close(c.radius * c.scale, 8);
  });
});

describe('reveal geometry', () => {
  it('circular reveal grows from the bubble (or the card centre) and ends past every stage corner', () => {
    const g = circularRevealGeometry(origin, target, stage);
    expect(g).toMatchObject({ x: 332, y: 444, startRadius: 24 });
    for (const [cx, cy] of [[0, 0], [stage.w, 0], [0, stage.h], [stage.w, stage.h]]) {
      expect(Math.hypot(cx - g.x, cy - g.y)).toBeLessThan(g.endRadius);
    }
    const c = circularRevealGeometry(null, target, stage);
    expect(c.startRadius).toBe(0);
    close(c.x, target.left + target.width / 2);
  });

  it('image reveal ends with the veil fully clear over the whole card', () => {
    const g = imageRevealGeometry(target.width, target.height);
    const corner = Math.hypot(target.width / 2, target.height / 2);
    expect(g.endRadius - g.soft).toBeGreaterThan(corner);
    const firstOpaque = revealMask(g.endRadius, g.cx, g.cy, g.soft).match(/transparent ([\d.]+)px, rgba/);
    expect(Number(firstOpaque?.[1])).toBeGreaterThan(corner);
  });

  it('ink blot starts nearest the bubble and inks past every corner', () => {
    const g = inkGeometry({ left: 2000, top: -50, width: 20, height: 20 }, target);
    expect(g).toMatchObject({ x: target.width, y: 0 });
    expect(g.endRadius).toBeGreaterThan(Math.hypot(target.width, target.height));
    expect(inkGeometry(null, target)).toMatchObject({ x: target.width / 2, y: target.height / 2 });
  });

  it('uses the Design Constitution easing exactly at the ends', () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.331)).toBeCloseTo(0.875, 2);
  });
});
