/**
 * @jest-environment jsdom
 */
// Guided Job profile canvas (2026-12-02): every line from a record, the schedule or the Money story; plain English;
// the journal is the job's real records in order; glitch only on the bad-news page; one decision (Money's).
import React from 'react';
import { demoWorld } from './_fixtures/screenCopy';
import { buildJobProfileStory } from '../job/story';
import { JobProfileCanvas, jobCutFor, portalWord } from '../job/JobProfileCanvas.web';
import { copyProblems } from '../copy';
import { projectPhotoAssets, withMoneyLabSamples } from '../money/labSamples';
import { startSession } from '../money/timSync';

jest.mock('@number-flow/react', () => ({
  __esModule: true,
  default: ({ value }: { value: number }) => require('react').createElement('span', null, value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (el: React.ReactElement) => string };
const text = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

const story = (id: string) => { const s = buildJobProfileStory(demoWorld, id); if (!s) throw new Error(id); return s; };
const assets = projectPhotoAssets(withMoneyLabSamples(demoWorld), { 'IMG-P-03-hero': 'p3.webp' });

describe('Job profile story', () => {
  it('Premier: the job → who and what → where it stands → three pages → the record → what needs you → decide', () => {
    expect(story('P-03').beats.map((b) => b.id)).toEqual(['open', 'profile', 'progress', 'journal:0', 'journal:1', 'journal:2', 'record', 'needs', 'decide']);
  });
  it("the card is the job's own facts", () => {
    expect(story('P-03').card).toEqual({ crew: 'Crew C, five people', worth: '$180,000', next: 'Roof membrane installation by Thursday, Dec 10', latest: 'Waiting for roofing materials.' });
  });
  it('milestones: started → today → the at-risk day → the deadline (only the at-risk day carries the accent)', () => {
    const pts = story('P-03').milestones.points;
    expect(pts.map((p) => p.key)).toEqual(['started', 'today', 'key', 'deadline']);
    expect(pts.filter((p) => p.accent).map((p) => p.key)).toEqual(['key']);
    expect(pts.find((p) => p.key === 'started')?.sub).toBe('In progress');
  });
  it("the journal is the job's real records in order, ending on the supplier's update", () => {
    const items = story('P-03').journal.items;
    expect(items.map((i) => i.tag)).toEqual(['Schedule', 'Field report', 'Supplier update']);
    expect(items.at(-1)).toMatchObject({ title: 'Your supplier moved the membrane delivery from Dec 2 to Dec 4.', highlighted: true });
  });
  it('the folder lifts the supplier update, with the quotes as written (unconfirmed)', () => {
    const f = story('P-03').folder!;
    expect(f.items[0]).toMatchObject({ key: 'E-07', highlighted: true });
    expect(f.items.slice(1).every((i) => /not confirmed yet/.test(i.title))).toBe(true);
  });
  it("the decision is the Money story's own", () => {
    const s = story('P-03');
    expect(s.beats.find((b) => b.chapter === 'decide')?.line).toBe(s.money?.beats.find((b) => b.chapter === 'decide')?.line);
  });
  it('a job with nothing that needs you says so, and invents no record', () => {
    const s = story('P-01');
    expect(s.beats.at(-1)?.chapter).toBe('calm');
    expect(s.folder).toBeNull();
  });
  it('every line is plain English', () => {
    for (const id of ['P-01', 'P-02', 'P-03', 'P-04', 'P-05', 'P-06']) {
      const s = buildJobProfileStory(demoWorld, id);
      for (const b of s?.beats ?? []) for (const t of [b.line, b.support].filter((x): x is string => !!x)) expect([id, b.id, t, copyProblems(t, 'sentence')]).toEqual([id, b.id, t, []]);
    }
  });
});

describe('Job profile cuts and render', () => {
  const s = story('P-03');
  const at = (id: string) => s.beats.find((b) => b.id === id)!;
  it('pages turn on their own; only the bad-news page glitches in', () => {
    expect(jobCutFor(s, at('journal:0'), at('journal:1'))).toBeNull();
    expect(jobCutFor(s, at('journal:1'), at('journal:2'))).toBe('glitch');
    expect(jobCutFor(s, at('journal:2'), at('record'))).toBe('circle');
    const kinds = s.beats.slice(1).map((b, i) => jobCutFor(s, s.beats[i], b));
    expect(kinds.filter((k) => k === 'glitch')).toHaveLength(1);
  });
  it("the job's name opens the profile through the Glyph Portal (once), and only a readable word qualifies", () => {
    expect([s.name, portalWord(s.name), jobCutFor(s, at('open'), at('profile'))]).toEqual([s.name, expect.any(String), 'glyph']);
    const kinds = s.beats.slice(1).map((b, i) => jobCutFor(s, s.beats[i], b));
    expect(kinds.filter((k) => k === 'glyph')).toHaveLength(1);
    expect(portalWord('Maple Court kitchen')).toBe('MAPLE');
    expect(portalWord('  O\'Neil Bath ')).toBe('ONEIL');
    expect(portalWord('X')).toBeNull();
    expect(portalWord('Supercalifragilistic Hall')).toBeNull();
    expect(jobCutFor({ ...s, name: 'X' }, at('open'), at('profile'))).toBe('ink');
  });
  it('the closing line is the Parallax Reveal, with its support line once', () => {
    const i = s.beats.findIndex((b) => b.chapter === 'needs' || b.chapter === 'calm');
    const html = renderToStaticMarkup(<JobProfileCanvas story={s} session={startSession(i)} assets={assets} mode="guided" onOwnerJump={() => undefined} reducedMotion />);
    expect(html).toContain('plx-title');
    const support = s.beats[i].support;
    if (support) expect(html.split(support.replace(/'/g, '&#x27;')).length - 1).toBe(1);
  });
  it('every beat renders with real values', () => {
    s.beats.forEach((b, i) => {
      const t = text(renderToStaticMarkup(<JobProfileCanvas story={s} session={startSession(i)} assets={assets} mode="guided" onOwnerJump={() => undefined} reducedMotion />));
      expect([b.id, /NaN|undefined|\$-/.test(t)]).toEqual([b.id, false]);
    });
  });
});
