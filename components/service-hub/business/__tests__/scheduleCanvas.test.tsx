/**
 * @jest-environment jsdom
 */
// Guided Schedule canvas (2026-12-02): the story comes from the schedule engine (every date that moves) and the Money
// story (every amount); plain English on every line; glitch only on bad news; every beat renders with real values.
import React from 'react';
import { demoWorld } from './_fixtures/screenCopy';
import { buildScheduleStory, twoWeeks, withScheduleLabSamples } from '../schedule/story';
import { ScheduleCanvas, scheduleCutFor } from '../schedule/ScheduleCanvas.web';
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

const story = (id: string) => { const s = buildScheduleStory(demoWorld, id); if (!s) throw new Error(id); return s; };
const assets = projectPhotoAssets(withMoneyLabSamples(demoWorld), { 'IMG-P-03-hero': 'p3.webp' });

describe('Schedule story (engine-computed)', () => {
  it('shows two working weeks, Monday of this week to Friday of next', () => {
    expect(twoWeeks('2026-12-01T08:00:00-05:00', 'America/New_York', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']))
      .toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']);
  });
  it('lab samples are added once and never replace the real schedule', () => {
    const w = withScheduleLabSamples(withScheduleLabSamples(demoWorld));
    const ids = w.schedule.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of demoWorld.schedule) expect(ids).toContain(t.id);
  });
  it('Premier: week → what changed → if you wait → three options → decide', () => {
    expect(story('P-03').beats.map((b) => b.id)).toEqual(['week', 'risk', 'ripple', 'option:O-03', 'option:Q-01', 'option:Q-02', 'decide']);
  });
  it('waiting moves the membrane day to Monday and the follow-on work to Tuesday (the engine decides)', () => {
    const s = story('P-03');
    expect(s.ripple?.moves.map((m) => [m.taskId, m.start.slice(0, 10)])).toEqual([['S-03', '2026-12-07'], ['L-C2', '2026-12-08']]);
    expect([s.deadline?.ymd, s.deadline?.spareBefore, s.ripple?.spareAfter]).toEqual(['2026-12-10', 2, 1]);
  });
  it('switching to Gulf Materials keeps the week as planned; Pine Belt still moves it', () => {
    const s = story('P-03');
    expect(s.options.find((o) => o.id === 'Q-01')?.moves).toEqual([]);
    expect(s.options.find((o) => o.id === 'Q-02')?.moves.map((m) => m.taskId)).toEqual(['S-03', 'L-C2']);
  });
  it('amounts come from the Money story (one decision, one set of numbers)', () => {
    const s = story('P-03');
    for (const o of s.options) expect(s.beats.find((b) => b.optionId === o.id)?.support).toBe(o.money.line);
    expect(s.beats.find((b) => b.chapter === 'decide')?.line).toBe(s.money?.beats.find((b) => b.chapter === 'decide')?.line);
  });
  it('a job with nothing waiting gets the week and its next deadline', () => {
    expect(story('P-01').beats.map((b) => b.chapter)).toEqual(['week', 'watch']);
  });
  it('every line is plain English (no jargon, whole sentences)', () => {
    for (const id of ['P-01', 'P-02', 'P-03', 'P-04', 'P-05']) {
      const s = buildScheduleStory(demoWorld, id);
      for (const b of s?.beats ?? []) for (const t of [b.line, b.support].filter((x): x is string => !!x)) expect([id, b.id, t, copyProblems(t, 'sentence')]).toEqual([id, b.id, t, []]);
    }
  });
});

describe('Schedule cuts', () => {
  const s = story('P-03');
  const at = (id: string) => s.beats.find((b) => b.id === id)!;
  it('the bad news glitches; the decision opens with a circle; options glide on the same board', () => {
    expect(scheduleCutFor(at('week'), at('risk'))).toBe('glitch');
    expect(scheduleCutFor(at('option:Q-02'), at('decide'))).toBe('circle');
    expect(scheduleCutFor(at('ripple'), at('option:O-03'))).toBeNull();
    expect(scheduleCutFor(at('option:O-03'), at('option:Q-01'))).toBeNull();
    expect(scheduleCutFor(at('risk'), at('ripple'))).toBe('ink');
  });
  it('the glitch is used only for bad news', () => {
    const kinds = s.beats.slice(1).map((b, i) => [s.beats[i].chapter, b.chapter, scheduleCutFor(s.beats[i], b)]);
    expect(kinds.filter(([, , k]) => k === 'glitch')).toEqual([['week', 'risk', 'glitch']]);
  });
});

describe('the Schedule canvas renders every beat with real values', () => {
  for (const id of ['P-01', 'P-03']) {
    it(id, () => {
      const s = story(id);
      s.beats.forEach((b, i) => {
        const html = renderToStaticMarkup(<ScheduleCanvas story={s} session={startSession(i)} assets={assets} mode="guided" onOwnerJump={() => undefined} reducedMotion />);
        const t = text(html);
        expect([b.id, t]).not.toEqual([b.id, expect.stringMatching(/NaN|undefined|\$-/)]);
        expect(t).toContain(b.line.split(',')[0]);
      });
    });
  }
  it('no words on the crew photo: the picture carries no caption', () => {
    const s = story('P-03');
    const html = renderToStaticMarkup(<ScheduleCanvas story={s} session={startSession(1)} assets={assets} mode="guided" onOwnerJump={() => undefined} reducedMotion />);
    expect(html).not.toContain('mc-photo-cap');
  });
});
