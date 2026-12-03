/**
 * @jest-environment jsdom
 */
// Unified money canvas (2026-12-02 refinement): Visual Asset Intelligence, the money lab samples, the three experiences
// (healthy · at risk with solutions · losing), the Creative Director's compositions, and every rendered amount traced.
import React from 'react';
import { demoWorld } from './_fixtures/screenCopy';
import { buildMoneyStory, type MoneyStory } from '../money/story';
import { checkMoneyStory, untracedAmounts } from '../money/director';
import { projectPhotoAssets, withMoneyLabSamples } from '../money/labSamples';
import { composeShot } from '../money/canvas/compose';
import { MoneyCanvas } from '../money/canvas/MoneyCanvas.web';
import { advanceWork, applyCanvasCommand, applyDecision, followUp, startSession, statusLine, timPhase, waitingLine } from '../money/timSync';
import type { CanvasCommand } from '@/lib/magicCanvas/canvasBridge';
import { chooseImagery, genericQuery, libraryProvider, projectPhotoProvider, stockProviderPlaceholder, type VisualAsset } from '@/lib/magicCanvas/assets';

jest.mock('@number-flow/react', () => ({
  __esModule: true,
  default: ({ value }: { value: number }) => require('react').createElement('span', null, value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server.node') as { renderToStaticMarkup: (el: React.ReactElement) => string };
const text = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

const lab = withMoneyLabSamples(demoWorld);
const photos = { 'IMG-P-01-hero': 'p1.webp', 'IMG-P-03-hero': 'p3.webp' };
const assets = projectPhotoAssets(lab, photos);
const story = (id: string) => { const s = buildMoneyStory(lab, id); if (!s) throw new Error(id); return s; };

describe('Visual Asset Intelligence', () => {
  const library: VisualAsset = { id: 'L1', src: 'l.webp', subjects: ['materials'], provenance: { origin: 'library', license: 'Aspire library', isCustomerProject: false } };
  const providers = [projectPhotoProvider(assets), libraryProvider([library]), stockProviderPlaceholder()];
  it('the customer\'s own photo wins, and a region makes a close-up of the subject', () => {
    const c = chooseImagery({ subject: 'crew', projectId: 'P-03' }, providers);
    expect(c).toMatchObject({ kind: 'photo', tier: 'customer-project', label: null, caption: 'Your crew on the roof' });
    expect(c.kind === 'photo' && c.region).toBeTruthy();
  });
  it('anything that is not the customer\'s own project is labelled', () => {
    const c = chooseImagery({ subject: 'materials', projectId: 'P-07' }, providers);
    expect(c).toMatchObject({ kind: 'photo', tier: 'library', label: 'Example photo' });
  });
  it('no honest image → a non-photographic composition, never a random picture', () => {
    expect(chooseImagery({ subject: 'equipment', projectId: 'P-07' }, providers)).toEqual({ kind: 'none', tier: 'none' });
  });
  it('external searches are generic (subject + industry only)', () => {
    expect(genericQuery({ subject: 'materials', industry: 'roofing' })).toBe('roofing building materials');
    expect(genericQuery({ subject: 'crew' })).toBe('construction crew at work');
  });
});

describe('money lab samples', () => {
  it('every job\'s cost categories add up to its budget (else they would not be shown)', () => {
    for (const id of ['P-01', 'P-02', 'P-03', 'P-04', 'P-05', 'P-06', 'P-07']) expect(story(id).categories.length).toBeGreaterThan(0);
  });
  it('the lab-only losing job never reaches the plain demo world', () => {
    expect(demoWorld.projects.some((p) => p.id === 'P-07')).toBe(false);
    expect(buildMoneyStory(demoWorld, 'P-07')).toBeNull();
  });
  it('without samples the stories are exactly as before (production data path)', () => {
    expect(buildMoneyStory(demoWorld, 'P-01')!.beats.map((b) => b.id)).toEqual(['job', 'split', 'profit']);
    expect(buildMoneyStory(demoWorld, 'P-03')!.categories).toEqual([]);
  });
});

describe('three experiences, three stories', () => {
  it('healthy (Westbrook): ends on what is still in your hands, and how it compares with signing', () => {
    const s = story('P-01');
    expect(checkMoneyStory(s).ok).toBe(true);
    expect(s.beats.map((b) => b.id)).toEqual(['job', 'split', 'profit', 'watch']);
    expect(s.beats[3].line).toBe('You still expect to spend $9,000 on this job, and $6,000 of it is labor.');
    expect(s.beats[3].caveat).toBe("That's $1,500 more than you expected when you signed.");
  });
  it('at risk with solutions (Premier): the profit moment names the threat', () => {
    const s = story('P-03');
    expect(checkMoneyStory(s).ok).toBe(true);
    expect(s.beats.find((b) => b.id === 'profit')!.support).toBe("The least you wanted to make was $28,000, so you're $2,000 ahead. Your late roofing membrane could take $1,800 of that.");
    expect(s.decision).toMatchObject({ kind: 'switch', gainCents: 157_000, primary: 'Ask Tim to check with Gulf Materials' });
  });
  it('losing (Maple Court): how it got here, what is locked, the ways back — all computed', () => {
    const s = story('P-07');
    expect(checkMoneyStory(s).ok).toBe(true);
    expect(s.situation).toBe('losing');
    expect(s.beats.map((b) => b.id)).toEqual(['job', 'drift', 'control', 'recover', 'decide']);
    expect(s.drift).toMatchObject({ signedProfitCents: 1_200_000, currentProfitCents: -650_000 });
    expect(s.drift!.drivers.reduce((n, d) => n + d.deltaCents, 0)).toBe(1_850_000);
    expect(s.recovery).toMatchObject({ profitIfAllCents: 410_000, profitWithoutCustomerCents: -470_000 });
    expect(s.decision).toMatchObject({ kind: 'recover', gainCents: 880_000, unconfirmed: "Your customer hasn't agreed to it yet." });
    expect(s.beats[4].line).toBe("If your customer agrees to the change order, you'd make $2,300 on this job.");
  });
  it('a question has an answer beat: "why so much on materials?"', () => {
    expect(story('P-03').answers.materials).toMatchObject({ line: "You've spent $21,000 on materials so far, and agreed to $29,000 more.", support: 'The biggest part is metal roof panels, at $34,000.' });
  });
});

describe('Creative Director compositions', () => {
  const providers = [projectPhotoProvider(assets)];
  const img = (s: MoneyStory) => (subject: Parameters<typeof chooseImagery>[0]['subject']) => chooseImagery({ subject, projectId: s.projectId }, providers);
  const shot = (s: MoneyStory, id: string) => composeShot(s, s.beats.find((b) => b.id === id) ?? Object.values(s.answers).find((b) => b!.id === id)!, img(s));
  it('one photo carries the story: hero → close-ups on the subject Tim is talking about', () => {
    const s = story('P-03');
    expect(shot(s, 'job').photo).toEqual({ mode: 'hero' });
    expect(shot(s, 'problem').photo).toEqual({ mode: 'closeup', subject: 'crew', side: 'left' });
    expect(shot(s, 'decide').photo).toEqual({ mode: 'closeup', subject: 'materials', side: 'right' });
    expect(shot(s, 'answer:materials').photo).toEqual({ mode: 'closeup', subject: 'materials', side: 'left' });
    expect(shot(story('P-01'), 'watch').photo).toEqual({ mode: 'closeup', subject: 'crew', side: 'left' });
  });
  it('capabilities, not templates: the profit moment combines the flow and the cushion', () => {
    const p = shot(story('P-03'), 'profit');
    expect([p.streams, p.streamsFocus, p.cushion, p.cushionRisk]).toEqual(['status', 'profit', 'hero', 180_000]);
    // One subject on the problem beat: the crew it strands + the three days (the profit hit cracked off on the way in).
    expect(shot(story('P-03'), 'problem')).toMatchObject({ moment: 'dates', cushion: 'off' });
  });
  it('knows when to use an image: pictures carry context, never numbers; text never sits on a close-up', () => {
    const NUMBER_BEATS = new Set(['profit', 'drift', 'control', 'recover', 'option']);
    for (const id of ['P-01', 'P-02', 'P-03', 'P-04', 'P-05', 'P-06', 'P-07']) {
      const s = story(id);
      for (const b of [...s.beats, ...Object.values(s.answers).filter((a): a is NonNullable<typeof a> => !!a)]) {
        const sh = composeShot(s, b, img(s));
        const where = `${id} ${b.id}`;
        // A relationship between numbers gets no picture (a picture there is noise).
        if (NUMBER_BEATS.has(b.chapter)) expect([where, sh.photo.mode]).toEqual([where, 'off']);
        // The split may keep the job softly behind the money (the bridge) — never sharp.
        if (b.chapter === 'split') expect(['recede', 'off']).toContain(sh.photo.mode);
        if (sh.photo.mode === 'closeup') {
          // Only this job's own photo — no stand-ins.
          expect(sh.imagery.kind === 'photo' && sh.imagery.asset.projectId).toBe(s.projectId);
          // A close-up owns one half; Tim's words live in the other half.
          const left = parseFloat(sh.say.left); const right = left + parseFloat(sh.say.width);
          if (sh.photo.side === 'left') expect([where, left >= 52]).toEqual([where, true]);
          else expect([where, right <= 48]).toEqual([where, true]);
        }
      }
    }
  });
  it('a job with no photo gets a non-photographic composition and a serious tone when losing', () => {
    const j = shot(story('P-07'), 'job');
    expect([j.photo.mode, j.tone]).toEqual(['off', 'serious']);
  });
});

describe('the canvas renders every beat and answer with traced amounts only', () => {
  for (const id of ['P-01', 'P-03', 'P-07']) {
    it(id, () => {
      const s = story(id);
      const frames = [...s.beats.map((_, i) => ({ i, answer: null })), ...Object.keys(s.answers).map((a) => ({ i: 0, answer: a }))];
      for (const f of frames) {
        const html = renderToStaticMarkup(<MoneyCanvas story={s} session={{ ...startSession(f.i), answer: f.answer as never }} assets={assets} mode="guided" onOwnerJump={() => undefined} reducedMotion />);
        const t = text(html);
        expect(t).not.toMatch(/NaN|undefined|\$-/);
        expect(untracedAmounts(t, s)).toEqual([]);
      }
    });
  }
  it('Guided and Manual draw the same story', () => {
    const s = story('P-07');
    const g = text(renderToStaticMarkup(<MoneyCanvas story={s} session={startSession(2)} assets={assets} mode="guided" onOwnerJump={() => undefined} reducedMotion />));
    const m = text(renderToStaticMarkup(<MoneyCanvas story={s} session={startSession(2)} assets={assets} mode="manual" onOwnerJump={() => undefined} reducedMotion />));
    expect(m).toBe(g);
  });
});

describe('Tim sync (Portal One Tim spec)', () => {
  const s3 = () => story('P-03');
  const decideAt = (s: MoneyStory) => s.beats.findIndex((b) => b.chapter === 'decide');
  it('the conversation phase follows the beat: present → recommend → decision', () => {
    const s = s3();
    expect(timPhase(s, startSession(0))).toBe('present');
    expect(timPhase(s, startSession(5))).toBe('recommend');
    expect(timPhase(s, startSession(decideAt(s)))).toBe('decision');
  });
  it('silence approves nothing: without an explicit owner answer the decision stays pending', () => {
    const s = s3();
    let session = startSession(decideAt(s));
    const cmds: CanvasCommand[] = [{ action: 'next_beat' }, { action: 'restore_view' }, { action: 'compare', targetIds: [] }];
    for (const cmd of cmds) session = applyCanvasCommand(s, session, cmd).session;
    expect(session.decision).toBe('pending');
    expect(statusLine(s, startSession(decideAt(s)), true)).toBe('Tim is waiting for your decision.');
  });
  it('an explicit approval records it, starts the real checks, and approving twice changes nothing', () => {
    const s = s3();
    const a = applyDecision(s, startSession(decideAt(s)), 'approve', 'owner-click');
    expect(a.ack.status).toBe('applied');
    expect(a.session.decision).toBe('approved');
    expect(applyDecision(s, a.session, 'approve', 'owner-voice').ack.status).toBe('stale');
    expect(followUp(s).map((x) => x.label)).toEqual(['Ask Gulf Materials for a firm price', 'Check they have the right material in stock', 'Confirm the delivery date', 'Check your first order can be cancelled for free']);
    expect(statusLine(s, a.session, true)).toBe("You've approved the check in the demo. Gulf Materials hasn't been contacted.");
  });
  it('the follow-up never claims to be done: it stops at waiting for confirmation', () => {
    const s = s3();
    let session = applyDecision(s, startSession(decideAt(s)), 'approve', 'owner-click').session;
    for (let k = 0; k < 10; k++) session = advanceWork(s, session);
    expect(session.workStep).toBe(followUp(s).length - 1);
    expect(waitingLine(s, session)).toBe('Waiting for Gulf Materials to confirm. Nothing changes until they do and you say so.');
  });
  it('no, later and changing your mind are recorded honestly', () => {
    const s = s3(); const d = startSession(decideAt(s));
    expect(statusLine(s, applyDecision(s, d, 'reject', 'owner-voice').session, true)).toBe('You kept your order. Tim will keep an eye on the delivery.');
    expect(statusLine(s, applyDecision(s, d, 'defer', 'owner-voice').session, true)).toBe("You've put this off for now. Tim will bring it back before Thursday.");
    const back = applyDecision(s, applyDecision(s, d, 'approve', 'owner-click').session, 'reconsider', 'owner-click').session;
    expect(back.decision).toBe('pending');
  });
  it('Tim\'s allowlisted commands drive the story; unknown records are refused; the end hands back to the agenda', () => {
    const s = s3();
    expect(applyCanvasCommand(s, startSession(0), { action: 'compare', targetIds: [] }).session.beatIndex).toBe(s.beats.findIndex((b) => b.chapter === 'option'));
    expect(applyCanvasCommand(s, startSession(0), { action: 'present_evidence', evidenceIds: ['E-made-up'] }).ack.status).toBe('rejected');
    expect(applyCanvasCommand(s, startSession(0), { action: 'present_evidence', evidenceIds: ['E-08'] }).session.evidenceId).toBe('E-08');
    expect(applyCanvasCommand(s, startSession(s.beats.length - 1), { action: 'next_beat' }).ack.advance).toBe(true);
    expect(applyCanvasCommand(s, startSession(0), { action: 'cancel' }).session.guidance).toBe('owner');
  });
  it('the losing job: approving drafts the change order in the demo and says nothing was sent', () => {
    const s = story('P-07');
    const a = applyDecision(s, startSession(decideAt(s)), 'approve', 'owner-click').session;
    expect(statusLine(s, a, true)).toBe("You've approved drafting the change order in the demo. Nothing has been sent to your customer.");
  });
  it('the canvas shows the status, the follow-up and never an executed claim', () => {
    const s = s3();
    let session = applyDecision(s, startSession(decideAt(s)), 'approve', 'owner-click').session;
    session = advanceWork(s, session);
    const t = text(renderToStaticMarkup(<MoneyCanvas story={s} session={session} assets={assets} mode="guided" onOwnerJump={() => undefined} reducedMotion />));
    expect(t).toContain("You've approved the check in the demo. Gulf Materials hasn't been contacted.");
    expect(t).toContain('Check they have the right material in stock');
    expect(t).not.toMatch(/switched|has been cancelled|order placed|confirmed by Gulf/i);
    expect(untracedAmounts(t, s)).toEqual([]);
  });
});

describe('dynamic facts (spec P1-04): change the numbers, every line follows — no hard-coded figure', () => {
  it('Premier with a bigger contract and a later delivery tells the new story', () => {
    const w = JSON.parse(JSON.stringify(lab)) as typeof lab;
    const b = w.budgets.find((x) => x.projectId === 'P-03')!;
    Object.assign(b, { contractCents: b.contractCents + 1_000_000, projectedProfitCents: b.projectedProfitCents + 1_000_000 });
    const s = buildMoneyStory(w, 'P-03')!;
    expect(s.beats[0].line).toBe('This job pays you $190,000, and you should make $40,000 of it.');
    expect(JSON.stringify(s.beats)).not.toMatch(/\$180,000|\$30,000\b/);
    expect(checkMoneyStory(s).ok).toBe(true);
  });
});
