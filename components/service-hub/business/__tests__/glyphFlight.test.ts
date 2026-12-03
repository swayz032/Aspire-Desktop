/**
 * @jest-environment jsdom
 */
// Glyph Portal flight (2026-12-03): the camera pushes the REAL shot into the on-screen title's letter; nothing is drawn
// on top, nothing dims; the stop puts the scene back exactly as it was before the next scene paints.
import { flyThroughTitle, type TitleFlight } from '@/components/ui/GlyphPortal.web';

jest.mock('motion/react', () => ({ animate: (_f: number, _t: number, o: { onUpdate: (v: number) => void }) => { o.onUpdate(0.5); o.onUpdate(1); return { stop: jest.fn() }; } }));

function flight(): TitleFlight {
  const scene = document.createElement('div');
  Object.defineProperty(scene, 'clientWidth', { value: 1600 });
  Object.defineProperty(scene, 'clientHeight', { value: 700 });
  const text = document.createElement('span');
  scene.appendChild(text);
  return { scene, text, point: { x: 300, y: 180 }, radius: 7, from: [245, 245, 247] };
}

describe('Glyph Portal flight', () => {
  it('ends deep inside the letter, centred, in the stage ground colour', () => {
    const f = flight();
    flyThroughTitle(f, 1400, '#131315');
    expect(f.scene.style.transformOrigin).toBe('300px 180px');
    const m = f.scene.style.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([\d.]+)\)/);
    expect(m).not.toBeNull();
    const [, tx, ty, s] = m!.map(Number);
    expect([tx, ty]).toEqual([500, 170]); // the letter's solid spot lands mid-screen
    expect(7 * s).toBeGreaterThan(Math.hypot(1600, 700) / 2); // its solid body covers the whole screen
    expect(f.text.style.color).toBe('rgb(19, 19, 21)');
  });
  it('the chapter rail and chips step aside for the flight and come back on landing', () => {
    const f = flight();
    const rail = document.createElement('nav');
    const stop = flyThroughTitle(f, 1400, '#131315', [rail]);
    expect(rail.style.opacity).toBe('0');
    stop();
    expect(rail.style.opacity).toBe('');
  });
  it('stop puts the shot back exactly as it was', () => {
    const f = flight();
    flyThroughTitle(f, 1400, '#131315')();
    expect([f.scene.style.transform, f.scene.style.transformOrigin, f.text.style.color]).toEqual(['', '', '']);
  });
});
