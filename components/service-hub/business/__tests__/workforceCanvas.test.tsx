/**
 * @jest-environment jsdom
 */
// Guided Workforce canvas (2026-12-02): the loan comes from previewCrewLoan (one day, owner-reviewed productivity,
// fails closed); the wait comes from the Schedule/Money stories; plain English; glitch only on bad news; decisions
// only from an explicit answer; every beat renders with real values; no words on the crew photo.
import React from 'react';
import { demoWorld } from './_fixtures/screenCopy';
import { answerLoan, buildWorkforceStory, loanFollowUp } from '../workforce/story';
import { WorkforceCanvas, workforceCutFor } from '../workforce/WorkforceCanvas.web';
import { copyProblems } from '../copy';
import { projectPhotoAssets, withMoneyLabSamples } from '../money/labSamples';

jest.mock('@number-flow/react', () => ({
  __esModule: true,
  default: ({ value }: { value: number }) => require('react').createElement('span', null, value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (el: React.ReactElement) => string };
const text = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

const story = (id: string) => { const s = buildWorkforceStory(demoWorld, id); if (!s) throw new Error(id); return s; };
const assets = projectPhotoAssets(withMoneyLabSamples(demoWorld), { 'IMG-P-03-hero': 'p3.webp' });

describe('Workforce story', () => {
  it('Premier: people → Thursday → lend → three ways → week → decide', () => {
    expect(story('P-03').beats.map((b) => b.id)).toEqual(['people', 'free', 'lend', 'ways:0', 'ways:1', 'ways:2', 'board', 'decide']);
  });
  it('the loan is computed, not assumed: five people, 85% productive, 34 hours, 11 → 9.9 days left', () => {
    const l = story('P-03').loan!;
    expect([l.crew, l.to, l.people]).toEqual(['Crew C', 'Oakwood Commercial Roof', 5]);
    expect(l.preview).toMatchObject({ feasible: true, waitCostCents: 180_000, waitCostWithLoanCents: 0, progressHours: 34, daysLeftBefore: 11, daysLeftAfter: 9.9 });
  });
  it("the wait matches the Money story's figure (one set of numbers)", () => {
    const s = story('P-03');
    expect(s.loan!.preview.waitCostCents).toBe(s.schedule!.money!.problem!.costCents);
  });
  it('the loan goes on the week: Crew C helps on Oakwood on Thursday, then starts the membrane on Monday', () => {
    const lane = story('P-03').loan!.board.lanes.find((l) => l.crewId === 'C-03')!;
    expect(lane.blocks.map((b) => [b.id, b.start.slice(0, 10)])).toContainEqual(['LOAN', '2026-12-03']);
    expect(lane.blocks.map((b) => [b.id, b.start.slice(0, 10)])).toContainEqual(['S-03', '2026-12-07']);
  });
  it('a job with no stranded crew gets the people and nothing invented', () => {
    expect(story('P-01').beats.map((b) => b.chapter)).toEqual(['people', 'watch']);
    expect(story('P-01').loan).toBeNull();
  });
  it('the pile shows headings only (nothing hidden under the next card)', () => {
    expect(story('P-03').crews.items.every((i) => i.detail === undefined)).toBe(true);
    expect(story('P-03').crews.items.at(-1)?.key).toBe('C-03');
  });
  it('every line is plain English', () => {
    for (const id of ['P-01', 'P-03', 'P-04']) {
      for (const b of story(id).beats) for (const t of [b.line, b.support, b.caveat].filter((x): x is string => !!x)) expect([id, b.id, t, copyProblems(t, 'sentence')]).toEqual([id, b.id, t, []]);
    }
  });
});

describe('Workforce decision (explicit answers only)', () => {
  it('approve / no / later from pending; answering twice changes nothing; change my answer reopens', () => {
    expect(answerLoan('pending', 'approve')).toBe('approved');
    expect(answerLoan('pending', 'reject')).toBe('rejected');
    expect(answerLoan('pending', 'defer')).toBe('deferred');
    expect(answerLoan('approved', 'reject')).toBe('approved');
    expect(answerLoan('rejected', 'reconsider')).toBe('pending');
  });
  it("Tim's follow-up is the real steps, ending with someone else's confirmation", () => {
    expect(loanFollowUp(story('P-03')).map((s) => s.label)).toEqual([
      "Check Oakwood Commercial Roof's lead can take Crew C for the day", 'Tell Crew C where to go on Thursday', 'Confirm the start time with Oakwood Commercial Roof',
    ]);
  });
});

describe('Workforce cuts and render', () => {
  const s = story('P-03');
  const at = (id: string) => s.beats.find((b) => b.id === id)!;
  it('the bad news glitches; the wheel turns without a cut; the move and the decision open with a circle', () => {
    expect(workforceCutFor(at('people'), at('free'))).toBe('glitch');
    expect(workforceCutFor(at('ways:0'), at('ways:1'))).toBeNull();
    expect(workforceCutFor(at('free'), at('lend'))).toBe('circle');
    expect(workforceCutFor(at('board'), at('decide'))).toBe('circle');
    const kinds = s.beats.slice(1).map((b, i) => workforceCutFor(s.beats[i], b));
    expect(kinds.filter((k) => k === 'glitch')).toHaveLength(1);
  });
  it('every beat renders with real values; nothing executes on silence', () => {
    s.beats.forEach((b, i) => {
      const t = text(renderToStaticMarkup(<WorkforceCanvas story={s} session={{ beatIndex: i, decision: 'pending', workStep: 0 }} assets={assets} mode="guided" onOwnerJump={() => undefined} reducedMotion />));
      expect([b.id, /NaN|undefined|\$-/.test(t)]).toEqual([b.id, false]);
      expect(t).toContain(b.line.split(',')[0]);
    });
    const decide = text(renderToStaticMarkup(<WorkforceCanvas story={s} session={{ beatIndex: s.beats.length - 1, decision: 'pending', workStep: 0 }} assets={assets} mode="guided" onOwnerJump={() => undefined} reducedMotion />));
    expect(decide).not.toMatch(/approved/i);
  });
  it('no words on the crew photo', () => {
    const html = renderToStaticMarkup(<WorkforceCanvas story={s} session={{ beatIndex: 1, decision: 'pending', workStep: 0 }} assets={assets} mode="guided" onOwnerJump={() => undefined} reducedMotion />);
    expect(html).not.toContain('mc-photo-cap');
  });
});
