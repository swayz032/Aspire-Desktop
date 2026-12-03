import React from 'react';
import { pickTitleEffect, titleEffectAllowedFor, TITLE_EFFECTS, type TitlePickInput } from '../composition/titleEffects';
import { SceneTitle } from '../composition/SceneTitle.web';
import { createRng, hashSeed } from '@/components/ui/titles/headingRaster';

// This React Native project ships no @types/react-dom; the server renderer's one function is typed here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { renderToStaticMarkup } = require('react-dom/server') as { renderToStaticMarkup: (el: React.ReactElement) => string };

const HEADLINE = ['Five workers.', 'One work day at risk.'];
const base: TitlePickInput = {
  mode: 'guided', headline: HEADLINE, eligible: ['particle', 'vapour', 'liquid'], seed: 'cost_composition:P-03',
  reducedMotion: false, viewportWidth: 1440, webgl2: true,
};

describe('title effects — the Director’s pick (spec: content, not garnish)', () => {
  it('lists the three cinematic title sources with their dispositions', () => {
    expect(TITLE_EFFECTS.map((e) => `${e.id}:${e.disposition}`)).toEqual(['particle:variant', 'vapour:variant', 'liquid:lab']);
  });

  it('never gives manual exploration a title effect', () => {
    expect(pickTitleEffect({ ...base, mode: 'manual' })).toBe('none');
  });

  it('uses only approved effects — nothing approved means the plain heading', () => {
    expect(pickTitleEffect({ ...base, eligible: [] })).toBe('none');
    expect(pickTitleEffect({ ...base, eligible: ['vapour'] })).toBe('vapour');
  });

  it('keeps figures, money and percentages plain, and long headlines plain', () => {
    expect(titleEffectAllowedFor(HEADLINE)).toBe(true);
    expect(titleEffectAllowedFor(['Waiting costs $1,800.'])).toBe(false);
    expect(titleEffectAllowedFor(['16.7% of the job is profit.'])).toBe(false);
    expect(titleEffectAllowedFor(['2 workers move on Monday.'])).toBe(false);
    expect(titleEffectAllowedFor(['The roofing membrane for Premier Warehouse', 'is running late again this week.'])).toBe(false);
    expect(pickTitleEffect({ ...base, headline: ['Waiting costs $1,800.'] })).toBe('none');
  });

  it('respects reduced motion, narrow windows and missing WebGL2', () => {
    expect(pickTitleEffect({ ...base, reducedMotion: true })).toBe('none');
    expect(pickTitleEffect({ ...base, viewportWidth: 900 })).toBe('none');
    expect(pickTitleEffect({ ...base, eligible: ['liquid'], webgl2: false })).toBe('none');
  });

  it('is replay-stable and never repeats the last effect', () => {
    const first = pickTitleEffect(base);
    expect(pickTitleEffect(base)).toBe(first);
    for (const last of ['particle', 'vapour', 'liquid'] as const) {
      expect(pickTitleEffect({ ...base, recent: [last] })).not.toBe(last);
    }
    expect(pickTitleEffect({ ...base, eligible: ['vapour'], recent: ['vapour'] })).toBe('vapour');
  });
});

describe('SceneTitle — always the real heading', () => {
  it('renders exactly the regular headline when there is no effect', () => {
    expect(renderToStaticMarkup(<SceneTitle className="scn-headline" lines={HEADLINE} effect="none" playKey="k" />))
      .toBe('<h2 class="scn-headline"><span>Five workers.</span><span>One work day at risk.</span></h2>');
  });

  it('keeps the final words in the document while an effect is about to play', () => {
    const html = renderToStaticMarkup(<SceneTitle className="scn-headline" lines={HEADLINE} effect="vapour" playKey="ssr-1" />);
    expect(html).toContain('data-title-fx="vapour"');
    expect(html).toContain('Five workers.');
    expect(html).toContain('One work day at risk.');
  });
});

describe('title effect core', () => {
  it('seeds deterministically', () => {
    const a = createRng(hashSeed('scene')), b = createRng(hashSeed('scene'));
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(hashSeed('a')).not.toBe(hashSeed('b'));
  });
});
