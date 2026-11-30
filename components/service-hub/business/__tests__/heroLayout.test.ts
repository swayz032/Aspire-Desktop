import { HERO_BOTTOM, HERO_PAD, HERO_TOP, heroRect, textColumnWidth } from '../heroLayout';

const STAGES = [
  { name: '1920×1080 window', w: 1152, h: 811 },
  { name: '1440×900 window', w: 905, h: 776 },
  { name: '1366×768 laptop', w: 845, h: 644 },
  { name: '2560×1440 screen', w: 1716, h: 1316 },
  { name: 'narrow (stacked)', w: 760, h: 620 },
];
const PHOTOS = [
  { name: '16:9 hero (1536×864)', aspect: 1536 / 864, natural: 1536 },
  { name: '2:1 hero P-04 (1536×768)', aspect: 2, natural: 1536 },
];

describe('heroRect', () => {
  for (const stage of STAGES) {
    for (const photo of PHOTOS) {
      it(`${stage.name} · ${photo.name}: true proportions, no upscaling, inside the stage`, () => {
        const r = heroRect(stage, photo.aspect, photo.natural);
        expect(r.width / r.height).toBeCloseTo(photo.aspect, 6); // never stretched
        expect(r.width).toBeLessThanOrEqual(photo.natural); // never upscaled past its pixels
        expect(r.width).toBeGreaterThan(stage.w * 0.3); // still the dominant subject
        expect(r.left).toBeGreaterThanOrEqual(HERO_PAD - 0.5);
        expect(r.left + r.width).toBeLessThanOrEqual(stage.w - HERO_PAD + 0.5);
        expect(r.top).toBeGreaterThanOrEqual(HERO_TOP - 0.5);
        expect(r.top + r.height).toBeLessThanOrEqual(stage.h - (stage.w < 820 ? 0 : HERO_BOTTOM) + 0.5);
      });
    }
  }

  it('keeps clear of the text column on wide stages', () => {
    const stage = { w: 1152, h: 811 };
    const r = heroRect(stage, 16 / 9, 1536);
    expect(r.left).toBeGreaterThanOrEqual(HERO_PAD + textColumnWidth(stage.w) + 32 - 0.5);
  });

  it('never draws a small photo larger than its own pixels', () => {
    const r = heroRect({ w: 2400, h: 1600 }, 16 / 9, 640);
    expect(r.width).toBe(640);
    expect(r.height).toBeCloseTo(360, 6);
  });
});
