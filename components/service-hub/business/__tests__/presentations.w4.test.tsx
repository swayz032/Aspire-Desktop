/**
 * @jest-environment jsdom
 */
// motion/react touches window.addEventListener at render; the default react-native env's window has none.
import React from 'react';
import fs from 'fs';
import path from 'path';
import { FrostedFolder, frostedFolderStyles } from '../presentations/FrostedFolder.web';
import { DragCards, dragCardsStyles } from '../presentations/DragCards.web';
import { JournalCarousel, journalCarouselStyles } from '../presentations/JournalCarousel.web';
import type { PresentationProps, VisualOf } from '../presentations/contract';
import { PRESENTATIONS } from '../presentations/presentationRegistry';

// This React Native project ships no @types/react-dom; the server renderer's one function is typed here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (el: React.ReactElement) => string };

type Evidence = VisualOf<'evidence-list'>;

const E07 = { key: 'E-07', tag: 'Update on your order', title: 'Your order from Capital Roofing Supply', detail: 'It was meant to arrive Wednesday, Dec 2, and now comes Friday, Dec 4. It costs $4,250.' };
const E08 = { key: 'E-08', tag: 'Quote', title: 'Gulf Materials quoted $4,480', detail: "They could deliver Wednesday, Dec 2, but haven't confirmed they have the right roofing membrane in stock." };
const E09 = { key: 'E-09', tag: 'Quote', title: 'Pine Belt Building Supply quoted $3,890', detail: "They could deliver Saturday, Dec 5. It's $360 cheaper, but it comes after your own order, so it won't fix the delay." };

/** Real gated visual blocks (plans.json keys evidence:P-03:E-09, evidence:P-03, evidence:P-01). */
const BLOCKS: Record<string, Evidence> = {
  'evidence:P-03:E-09': { primitive: 'evidence-list', items: [{ ...E07, highlighted: false }, { ...E08, highlighted: false }, { ...E09, highlighted: true }] },
  'evidence:P-03': { primitive: 'evidence-list', items: [{ ...E07, highlighted: false }, { ...E08, highlighted: true }, { ...E09, highlighted: false }] },
  'evidence:P-01': { primitive: 'evidence-list', items: [{ key: 'O-01', tag: 'Update on your order', title: 'Your order from Gulf Materials', detail: 'It cost $6,400.', highlighted: true }] },
};

type Comp = (p: PresentationProps<'evidence-list'>) => React.ReactElement;
const COMPONENTS: readonly [string, Comp, string, string][] = [
  ['FrostedFolder', FrostedFolder, frostedFolderStyles, 'ff'],
  ['DragCards', DragCards, dragCardsStyles, 'dc'],
  ['JournalCarousel', JournalCarousel, journalCarouselStyles, 'jr'],
];

const render = (C: Comp, v: Evidence, reduce: boolean) => renderToStaticMarkup(<C v={v} reduce={reduce} photos={{}} />);
const decode = (s: string) => s.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&nbsp;| /g, ' ').replace(/&amp;/g, '&');
/** Every text node in the markup (what a sighted owner can read), decoded. */
const textNodes = (html: string) => html.split(/<[^>]*>/).map((t) => decode(t).trim()).filter(Boolean);
const openingTag = (html: string, key: string) => (html.match(new RegExp(`<[^>]*data-key="${key}"[^>]*>`)) ?? [''])[0];

describe.each(COMPONENTS)('%s — Open evidence presentation', (_name, C, css, prefix) => {
  describe.each(Object.keys(BLOCKS))('%s', (blockKey) => {
    const v = BLOCKS[blockKey];
    const allowed = new Set(v.items.flatMap((i) => [i.tag, i.title, i.detail ?? '']).filter(Boolean));

    it('shows every record (tag, title, detail) and nothing that is not in the plan', () => {
      const nodes = textNodes(render(C, v, false));
      for (const s of allowed) expect(nodes).toContain(s);
      expect(nodes.filter((t) => !allowed.has(t))).toEqual([]);
    });

    it('marks only the record Tim opened', () => {
      const html = render(C, v, false);
      const opened = v.items.filter((i) => i.highlighted);
      expect((html.match(/data-highlighted="true"/g) ?? []).length - (prefix === 'jr' && v.items.length > 1 ? 1 : 0)).toBe(opened.length);
      expect((html.match(/aria-current="true"/g) ?? []).length).toBe(opened.length);
      for (const i of v.items) {
        const tag = openingTag(html, i.key);
        expect(tag).not.toBe('');
        expect(tag.includes('data-highlighted="true"')).toBe(i.highlighted);
        expect(tag.includes('aria-current="true"')).toBe(i.highlighted);
      }
    });

    it('reduced motion renders the same content', () => {
      expect([...textNodes(render(C, v, true))].sort()).toEqual([...textNodes(render(C, v, false))].sort());
    });

    it('every control has an accessible name', () => {
      const html = render(C, v, false);
      for (const b of html.match(/<button[^>]*>/g) ?? []) expect(b).toMatch(/aria-label="[^"]+"/);
      for (const f of html.match(/<[^>]*tabindex="0"[^>]*>/g) ?? []) expect(f).toMatch(/aria-label="[^"]+"/);
    });
  });

  it('scopes its styles under .scn with its own class prefix and sizes text only by type roles', () => {
    const classes = css.match(/\.scn-[a-z0-9-]+/g) ?? [];
    expect(classes.length).toBeGreaterThan(0);
    expect(classes.filter((c) => !c.startsWith(`.scn-${prefix}`))).toEqual([]);
    expect(css).not.toMatch(/(^|[{},]\s*)\.scn-/m);
    expect(css).not.toMatch(/font-size:(?!\s*var\(--type-)/);
  });
});

describe('W4 behaviour specifics', () => {
  it('Frosted Folder: reduced motion opens the folder with the opened record in front and no cover', () => {
    const html = render(FrostedFolder, BLOCKS['evidence:P-03:E-09'], true);
    expect(html).toContain('data-open="true"');
    // Settled (no beat): Tim has already lifted the cover — it is open, never in front of the records.
    expect(html).toMatch(/scn-ff-cover"[^>]*data-open="true"/);
    expect(html.indexOf('data-key="E-09"')).toBeLessThan(html.indexOf('data-key="E-07"'));
    expect(render(FrostedFolder, BLOCKS['evidence:P-03:E-09'], false)).toContain('scn-ff-cover');
  });

  it('Drag Cards: hands-free — every card reads the record, Tim’s pulled card (settled: the opened record) on top', () => {
    const v = BLOCKS['evidence:P-03'];
    const html = render(DragCards, v, false);
    expect(html).not.toMatch(/role="button"|tabindex="0"/);
    expect(decode(openingTag(html, 'E-08'))).toContain(`aria-label="${E08.tag}. ${E08.title}. ${E08.detail}"`);
    const z = (key: string) => Number((html.match(new RegExp(`z-index:(\\d+)[^>]*>(?:(?!<li).)*data-key="${key}"`)) ?? ['', '0'])[1]);
    expect(z('E-08')).toBeGreaterThan(z('E-07'));
    expect(z('E-08')).toBeGreaterThan(z('E-09'));
  });

  it('Journal: hands-free — opens on the opened record, other pages hidden from assistive tech, no page buttons', () => {
    const html = render(JournalCarousel, BLOCKS['evidence:P-03'], false);
    expect(openingTag(html, 'E-08')).not.toContain('aria-hidden');
    expect(openingTag(html, 'E-07')).toContain('aria-hidden="true"');
    expect(html).not.toContain('<button');
  });

  it('uses no timers, window/document listeners or wheel handling', () => {
    for (const f of ['FrostedFolder', 'DragCards', 'JournalCarousel']) {
      const src = fs.readFileSync(path.join(__dirname, '..', 'presentations', `${f}.web.tsx`), 'utf8');
      expect(src).not.toMatch(/setInterval|setTimeout|window\.addEventListener|document\.addEventListener|onWheel|'wheel'/);
    }
  });

  it('registers the three W4 Open evidence presentations', () => {
    const ids = PRESENTATIONS.filter((p) => p.family === 'open-evidence').map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['frosted-folder', 'drag-cards', 'journal']));
  });
});
