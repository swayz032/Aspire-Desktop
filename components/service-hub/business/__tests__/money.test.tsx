/**
 * @jest-environment jsdom
 */
// Money directions (Magic Canvas money overhaul): the story engine on every demo job and the labelled test cases,
// the Creative Director's picks, the story gate, and every direction rendering every beat with traced amounts only.
import React from 'react';
import { EDGE_WORLDS, demoWorld } from './_fixtures/screenCopy';
import { buildMoneyStory, classify, type MoneyStory } from '../money/story';
import { MONEY_DIRECTIONS, checkMoneyStory, directMoney, untracedAmounts, type DirectionId } from '../money/director';
import { storyVisuals } from '../money/visuals';
import { MoneyStage } from '../money/MoneyStage.web';
import type { BusinessWorld } from '../businessWorld';

jest.mock('@number-flow/react', () => ({
  __esModule: true,
  default: ({ value }: { value: number }) => require('react').createElement('span', null, value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (el: React.ReactElement) => string };
const decode = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const text = (html: string) => decode(html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' '));

const story = (id: string, world: BusinessWorld = demoWorld) => {
  const s = buildMoneyStory(world, id);
  if (!s) throw new Error(`no story for ${id}`);
  return s;
};
const losing = EDGE_WORLDS.find((e) => e.name === 'job losing money')!.world;
const finishedLoss = EDGE_WORLDS.find((e) => e.name === 'finished at a loss')!.world;

describe('money story — every demo job tells only what its data supports', () => {
  it.each([
    ['P-01', 'ahead'], ['P-02', 'ahead'], ['P-03', 'cost-pressure'], ['P-04', 'healthy'], ['P-05', 'healthy'], ['P-06', 'finished'],
  ])('%s is %s and passes the story gate', (id, situation) => {
    const s = story(id);
    expect(s.situation).toBe(situation);
    expect(checkMoneyStory(s)).toEqual({ ok: true, violations: [] });
  });

  it('a job with no problem stops at its profit (nothing invented)', () => {
    for (const id of ['P-01', 'P-02', 'P-04', 'P-05', 'P-06']) expect(story(id).beats.map((b) => b.chapter)).toEqual(['job', 'split', 'profit']);
  });

  it('Premier: the late delivery, three priced options, and a recommendation that really beats waiting', () => {
    const s = story('P-03');
    expect(s.beats.map((b) => b.id)).toEqual(['job', 'split', 'profit', 'problem', 'option:O-03', 'option:Q-01', 'option:Q-02', 'decide']);
    expect(s.problem).toMatchObject({ workers: 5, hours: 8, costCents: 180_000, profitAfterCents: 2_820_000 });
    expect(s.options.map((o) => [o.kind, o.profitCents, o.belowFloor])).toEqual([['wait', 2_820_000, false], ['switch', 2_977_000, false], ['switch', 2_676_000, true]]);
    for (const o of s.options) expect(o.split.spent + o.split.committed + o.split.remaining + o.split.idle + o.split.profit).toBe(s.contractCents);
    expect(s.recommendation).toMatchObject({ optionId: 'Q-01', gainCents: 157_000, action: 'Ask Tim to check with Gulf Materials' });
  });

  it('every number is tagged with how sure it is', () => {
    expect(story('P-03').pieces.map((p) => [p.kind, p.basis])).toEqual([['spent', 'actual'], ['committed', 'committed'], ['remaining', 'estimate'], ['profit', 'projection']]);
  });

  it('a losing job says so, with no profit piece and no invented recovery', () => {
    const s = story('P-01', losing);
    expect(s.situation).toBe('losing');
    expect(s.pieces.some((p) => p.kind === 'profit')).toBe(false);
    expect(s.beats[0].line).toMatch(/but it's set to lose \$/);
    expect(story('P-06', finishedLoss).situation).toBe('finished-loss');
  });

  it('classify: the minimum decides tight / below / ahead', () => {
    expect(classify({ profitCents: 100, floorCents: 90, completed: false, problemProfitCents: null })).toBe('tight');
    expect(classify({ profitCents: 80, floorCents: 90, completed: false, problemProfitCents: null })).toBe('below-target');
    expect(classify({ profitCents: 200, floorCents: 100, completed: false, problemProfitCents: null })).toBe('ahead');
    expect(classify({ profitCents: 200, floorCents: 100, completed: false, problemProfitCents: 90 })).toBe('at-risk');
  });
});

describe('Creative Director — deterministic, explainable picks', () => {
  const pick = (s: MoneyStory, extra: Partial<Parameters<typeof directMoney>[1]> = {}) => directMoney(s, { viewportWidth: 1600, hasPhoto: true, ...extra });
  it('different situations get different directions', () => {
    expect(pick(story('P-03')).direction).toBe('scenario'); // what should I do: real options to compare
    expect(pick(story('P-01')).direction).toBe('keynote'); // how is this job doing
    expect(pick(story('P-01', losing)).direction).toBe('flow'); // where does my money go
  });
  it('the owner question changes the direction; the same question always gets the same one', () => {
    expect(pick(story('P-03'), { question: 'where' }).direction).toBe('flow');
    expect(pick(story('P-03'), { question: 'overview' }).direction).toBe(pick(story('P-03'), { question: 'overview' }).direction);
  });
  it('never picks a direction the stage cannot hold or that needs a missing photo', () => {
    expect(pick(story('P-03'), { viewportWidth: 760 }).direction).toBe('keynote');
    expect(pick(story('P-02'), { question: 'why', hasPhoto: false }).direction).not.toBe('site');
  });
  it('says why', () => {
    expect(pick(story('P-03')).reasons.join(' ')).toMatch(/what should I do/);
  });
});

describe('story gate — fails closed', () => {
  it('refuses a problem beat with no real problem, a lone option, and a cut-off line', () => {
    const s = story('P-03');
    expect(checkMoneyStory({ ...s, problem: null }).violations.map((v) => v.code)).toContain('STORY_PROBLEM');
    expect(checkMoneyStory({ ...s, options: s.options.slice(0, 1) }).violations.map((v) => v.code)).toContain('STORY_OPTIONS');
    const cut = { ...s, beats: s.beats.map((b, i) => (i === 0 ? { ...b, line: 'Five people' } : b)) };
    expect(checkMoneyStory(cut).violations.map((v) => v.code)).toContain('STORY_LINE');
  });
  it('catches an amount that is not in the story', () => {
    expect(untracedAmounts('You should make $30,000, or $31,337.', story('P-03'))).toEqual(['31,337']);
  });
});

describe('every direction renders every beat — only traced amounts, no photos used as decoration', () => {
  const photos = { 'IMG-P-03-hero': 'p3.webp', 'IMG-P-01-hero': 'p1.webp' };
  const cases: [string, BusinessWorld][] = [['P-03', demoWorld], ['P-01', demoWorld], ['P-06', demoWorld], ['P-01', losing]];
  for (const [id, world] of cases) {
    const s = story(id, world);
    const visuals = storyVisuals(world, s);
    // Amounts the library components may show come from their own gated blocks (quote prices, order prices…).
    const visualAmounts = [...JSON.stringify(visuals).matchAll(/\$([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, '')) * 100);
    const traced: MoneyStory = { ...s, amounts: [...s.amounts, ...visualAmounts] };
    for (const dir of MONEY_DIRECTIONS.map((d) => d.id as DirectionId)) {
      it(`${dir} · ${id}${world === losing ? ' (losing)' : ''}`, () => {
        s.beats.forEach((b, i) => {
          const html = renderToStaticMarkup(<MoneyStage story={s} visuals={visuals} direction={dir} mode="guided" beatIndex={i} photos={photos} onOwnerJump={() => undefined} reducedMotion />);
          const t = text(html);
          expect(html).toContain(`data-beat="${b.id}"`);
          expect(t).toContain(b.line);
          expect(t).not.toMatch(/NaN|undefined|\$-/);
          expect(untracedAmounts(t, traced)).toEqual([]);
        });
      });
    }
  }
  it('Guided and Manual draw the same story (one engine)', () => {
    const s = story('P-03'); const v = storyVisuals(demoWorld, s);
    const g = text(renderToStaticMarkup(<MoneyStage story={s} visuals={v} direction="keynote" mode="guided" beatIndex={2} photos={{}} onOwnerJump={() => undefined} reducedMotion />));
    const m = text(renderToStaticMarkup(<MoneyStage story={s} visuals={v} direction="keynote" mode="manual" beatIndex={2} photos={{}} onOwnerJump={() => undefined} reducedMotion />));
    expect(m).toBe(g);
  });
  it('the decision never executes: it offers to check with the supplier and says nothing is confirmed', () => {
    const s = story('P-03'); const v = storyVisuals(demoWorld, s);
    const t = text(renderToStaticMarkup(<MoneyStage story={s} visuals={v} direction="scenario" mode="guided" beatIndex={s.beats.length - 1} photos={{}} onOwnerJump={() => undefined} reducedMotion />));
    expect(t).toContain('Ask Tim to check with Gulf Materials');
    expect(t).toContain("Gulf Materials hasn't confirmed the price, the stock or the right material yet.");
    expect(t).not.toMatch(/approve|switched|cancelled your/i);
  });
});
