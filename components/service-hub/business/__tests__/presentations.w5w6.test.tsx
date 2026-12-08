/**
 * @jest-environment jsdom
 *
 * W5/W6 presentations — Radial Orbital + How It Works (cause-chain), Glass Crews (crew move, compare-pair in days).
 * Content rules from presentations/contract.ts: only the plan's strings, exactly one accent, causal order kept, the
 * reduced-motion render carries the same content, interactive nodes have accessible names.
 */
import React, { act } from 'react';
import { RadialOrbital, radialOrbitalStyles, orbitAngles } from '../presentations/RadialOrbital.web';
import { HowItWorks, howItWorksStyles } from '../presentations/HowItWorks.web';
import { GlassCrews, glassCrewsStyles } from '../presentations/GlassCrews.web';
import type { VisualOf } from '../presentations/contract';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// This React Native project ships no @types/react-dom; the two functions used are typed here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (el: React.ReactElement) => string };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createRoot } = require('react-dom/client') as { createRoot: (el: Element) => { render: (n: React.ReactNode) => void; unmount: () => void } };

const CHAIN: VisualOf<'cause-chain'> = {
  primitive: 'cause-chain',
  caption: 'How the late membrane reaches your profit',
  steps: [
    { key: 'O-03:late', title: 'Your roofing membrane now arrives Thursday, Dec 4.', detail: 'It was due Monday, Dec 1.', accent: false },
    { key: 'S-03', title: "Crew A's work on Wednesday, Dec 3 can't start without it.", detail: 'That day is already booked for this job.', accent: false },
    { key: 'cost', title: "Five people would be paid to wait for a day. That's $1,800.", detail: '5 people × 8 hours × $45 an hour.', accent: true },
    { key: 'profit', title: 'Your profit on this job would drop to $28,200.', detail: "It's $30,000 if the work goes ahead as planned.", accent: false },
  ],
};

/** The real gated plan `workforce_move:P-03:from-P-02` (visual block). */
const CREW_MOVE: VisualOf<'compare-pair'> = {
  primitive: 'compare-pair',
  unit: 'working_days',
  scaleMax: 22,
  options: [
    { key: 'P-03', title: 'Premier Warehouse', tag: 'Gets two workers', value: 5.2, detail: "That's down from 7 days of work.", selected: true },
    { key: 'P-02', title: 'Oakwood Commercial Roof', tag: 'Gives two workers', value: 22, detail: "That's up from 11 days of work.", selected: false },
  ],
};

const norm = (s: string) => s.replace(/[ ⁠]/g, ' ').replace(/\s+/g, ' ').trim();
const mount = (el: React.ReactElement): HTMLElement => {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(el);
  return host;
};
const text = (el: Element) => norm(el.textContent ?? '');
/** Accessible name from content: the text with aria-hidden parts removed (or aria-label). */
const accName = (el: Element) => {
  const label = el.getAttribute('aria-label');
  if (label) return norm(label);
  const clone = el.cloneNode(true) as Element;
  clone.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
  return text(clone);
};
/** What is left once every plan string is removed: must be only numerals (step numbers, rolling digits). */
const leftover = (all: string, known: string[]) =>
  [...known].map(norm).sort((a, b) => b.length - a.length).reduce((acc, k) => acc.split(k).join(' '), all);

const chainStrings = (v: VisualOf<'cause-chain'>) => [v.caption, ...v.steps.flatMap((s) => [s.title, s.detail])];

describe.each([
  ['RadialOrbital', RadialOrbital],
  ['HowItWorks', HowItWorks],
] as const)('%s — cause-chain', (_name, Component) => {
  const root = mount(<Component v={CHAIN} reduce={false} photos={{}} />);
  const all = text(root);

  it('shows the caption and every step title and detail', () => {
    for (const s of chainStrings(CHAIN)) expect(all).toContain(norm(s));
  });

  it('keeps the causal order (DOM order = plan order)', () => {
    const positions = CHAIN.steps.map((s) => all.indexOf(norm(s.title)));
    expect(positions.every((p, i) => p >= 0 && (i === 0 || p > positions[i - 1]))).toBe(true);
    const listed = [...root.querySelectorAll('ol > li')].map((li) => li.getAttribute('data-key'));
    expect(listed).toEqual(CHAIN.steps.map((s) => s.key));
  });

  it('marks exactly one accent step — the one the plan marks', () => {
    const accents = root.querySelectorAll('ol > li[data-accent="true"]');
    expect(accents).toHaveLength(1);
    expect(accents[0].getAttribute('data-key')).toBe('cost');
  });

  it('draws only step i → step i+1 links (no invented edges)', () => {
    const links = [...root.querySelectorAll('[data-from]')].map((l) => `${l.getAttribute('data-from')}>${l.getAttribute('data-to')}`);
    expect(links).toEqual(CHAIN.steps.slice(1).map((s, i) => `${CHAIN.steps[i].key}>${s.key}`));
  });

  it('invents no visible words (only step numbers beside the plan strings)', () => {
    expect(leftover(all, chainStrings(CHAIN))).toMatch(/^[\s\d]*$/);
    expect(root.querySelector('img')).toBeNull();
  });

  it('renders the same content with reduced motion', () => {
    expect(text(mount(<Component v={CHAIN} reduce photos={{}} />))).toBe(all);
  });
});

describe('RadialOrbital — hands-free (Tim controls every beat)', () => {
  it('settled (no beat): every step readable, the accent node only, no owner controls', () => {
    const root = mount(<RadialOrbital v={CHAIN} reduce={false} photos={{}} />);
    const all = text(root);
    for (const s of CHAIN.steps) { expect(all).toContain(norm(s.title)); expect(all).toContain(norm(s.detail)); }
    expect(root.querySelectorAll('.scn-orb-node[data-accent="true"]')).toHaveLength(1);
    expect(orbitAngles(4)).toEqual([-90, 0, 90, 180]);
  });
});

describe('GlassCrews — crew move (real plan workforce_move:P-03:from-P-02)', () => {
  const root = mount(<GlassCrews v={CREW_MOVE} reduce={false} photos={{}} />);
  const all = text(root);
  const known = [...CREW_MOVE.options.flatMap((o) => [o.title, o.detail, o.tag ?? '', o.footnote ?? '']), 'days of work left'];

  it('shows every option string and its days in the built-in wording', () => {
    for (const s of known) expect(all).toContain(norm(s));
    expect(all.split('days of work left')).toHaveLength(3);
    const values = [...root.querySelectorAll('.scn-gc-v [aria-label], .scn-gc-v > span')].map((n) => n.getAttribute('aria-label') ?? text(n));
    expect(values).toEqual(expect.arrayContaining(['5.2', '22']));
  });

  it('keeps plan order, one card per job, and only the receiving job carries the accent', () => {
    const cards = [...root.querySelectorAll('.scn-gc-card')];
    expect(cards.map((c) => c.getAttribute('data-key'))).toEqual(['P-03', 'P-02']);
    expect(root.querySelectorAll('.scn-gc-card[data-selected="true"]')).toHaveLength(1);
    expect(root.querySelector('.scn-gc-card[data-selected="true"]')?.getAttribute('data-key')).toBe('P-03');
    expect(root.querySelectorAll('.scn-gc-lip')).toHaveLength(1);
    expect(cards.map((c) => accName(root.querySelector(`#${c.getAttribute('aria-labelledby')}`) as Element)))
      .toEqual(['Premier Warehouse', 'Oakwood Commercial Roof']);
  });

  it('moves from the giving job to the receiving job (here: right to left) with no people, counts or bars', () => {
    expect(root.querySelector('.scn-gc')?.getAttribute('data-dir')).toBe('to-start');
    expect(root.querySelectorAll('.scn-gc-mark')).toHaveLength(1);
    expect(root.querySelector('img, .scn-bar, [role="img"]')).toBeNull();
    expect(leftover(all, known)).toMatch(/^[\s\d.]*$/);
  });

  it('renders the same content with reduced motion (no travelling marker)', () => {
    const still = mount(<GlassCrews v={CREW_MOVE} reduce photos={{}} />);
    expect(text(still)).toBe(all);
    expect(still.querySelector('.scn-gc-mark')).toBeNull();
  });
});

describe('presentation styles follow the contract', () => {
  it.each([
    ['scn-orb-', radialOrbitalStyles],
    ['scn-hiw-', howItWorksStyles],
    ['scn-gc-', glassCrewsStyles],
  ])('%s: scoped under .scn, own prefix, type roles only, no loops', (prefix, css) => {
    const classes = css.match(/\.scn-[a-z-]+/g) ?? [];
    expect(classes.length).toBeGreaterThan(5);
    expect(classes.filter((c) => c !== `.${prefix.slice(0, -1)}` && !c.startsWith(`.${prefix}`))).toEqual([]);
    expect(css).not.toMatch(/(^|[{},]\s*)\.scn-[a-z]/m);
    for (const decl of css.match(/font-size:[^;]+/g) ?? []) expect(decl).toMatch(/var\(--type-/);
    expect(css).not.toMatch(/infinite|@keyframes/);
  });
});
