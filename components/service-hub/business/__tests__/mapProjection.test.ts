import { fitCamera, fitsArea, groundAt, planLifts, projectBoxes, projectToScreen } from '../mapProjection';
import { overviewCamera } from '../mapCamera';
import type { Camera } from '../mapCamera';

const vp = { width: 1231, height: 867 };
const cam: Camera = { center: { lat: 30.4757, lng: -84.3454, altitude: 0 }, range: 53_559, tilt: 59.58, heading: 356.19 };

describe('projectToScreen / groundAt', () => {
  it('puts the camera centre at the middle of the stage', () => {
    const s = projectToScreen(cam, cam.center, vp)!;
    expect(s.x).toBeCloseTo(vp.width / 2, 6);
    expect(s.y).toBeCloseTo(vp.height / 2, 6);
  });

  it('round-trips screen → ground → screen', () => {
    for (const [x, y] of [[100, 200], [900, 700], [615, 433], [1200, 120]]) {
      const g = groundAt(cam, x, y, vp)!;
      const s = projectToScreen(cam, g, vp)!;
      expect(s.x).toBeCloseTo(x, 4);
      expect(s.y).toBeCloseTo(y, 4);
    }
  });

  it('points east of centre land right of centre when facing north', () => {
    const s = projectToScreen({ ...cam, heading: 0 }, { lat: cam.center.lat, lng: cam.center.lng + 0.05 }, vp)!;
    expect(s.x).toBeGreaterThan(vp.width / 2);
    expect(Math.abs(s.y - vp.height / 2)).toBeLessThan(1);
  });

  it('nearer ground (south when facing north) sits lower on screen', () => {
    const s = projectToScreen({ ...cam, heading: 0 }, { lat: cam.center.lat - 0.05, lng: cam.center.lng }, vp)!;
    expect(s.y).toBeGreaterThan(vp.height / 2);
  });

  it('returns null for sky pixels when the camera is nearly level', () => {
    expect(groundAt({ ...cam, tilt: 88 }, vp.width / 2, 0, vp)).toBeNull();
  });
});

describe('fitCamera', () => {
  // Project + three suppliers spread across ~25 km, cards centred above their ground points.
  const points = [
    { lat: 30.44, lng: -84.28 }, { lat: 30.52, lng: -84.25 }, { lat: 30.50, lng: -84.27 }, { lat: 30.43, lng: -84.42 },
  ];
  const items = points.map((point, i) => ({ point, box: i === 0 ? { left: -152, top: -134, right: 152, bottom: -27 } : { left: -113, top: -104, right: 113, bottom: -22 } }));
  const area = { left: 448, top: 64, right: vp.width - 24, bottom: vp.height - 96 };

  it('frames every card inside the free area right of the panel', () => {
    const solved = fitCamera(overviewCamera(points), items, area, vp);
    expect(fitsArea(projectBoxes(solved, items, vp), area, 2)).toBe(true);
  });

  it('fills the area rather than leaving the cards tiny in the middle', () => {
    const solved = fitCamera(overviewCamera(points), items, area, vp);
    const boxes = projectBoxes(solved, items, vp) as Array<{ left: number; right: number; top: number; bottom: number }>;
    const w = Math.max(...boxes.map((b) => b.right)) - Math.min(...boxes.map((b) => b.left));
    const h = Math.max(...boxes.map((b) => b.bottom)) - Math.min(...boxes.map((b) => b.top));
    expect(Math.max(w / (area.right - area.left), h / (area.bottom - area.top))).toBeGreaterThan(0.8);
  });

  it('recovers from a start camera that has everything off screen', () => {
    const far = { ...overviewCamera(points), center: { lat: 31.4, lng: -83.2, altitude: 0 }, range: 3_000 };
    const solved = fitCamera(far, items, area, vp);
    expect(fitsArea(projectBoxes(solved, items, vp), area, 2)).toBe(true);
  });

  it('keeps the heading it was given', () => {
    const start = overviewCamera(points);
    expect(fitCamera(start, items, area, vp).heading).toBe(start.heading);
  });
});

describe('planLifts', () => {
  it('lifts the upper of two overlapping cards clear and leaves the lower one', () => {
    const lower = { left: 100, top: 300, right: 300, bottom: 380 };
    const upper = { left: 150, top: 280, right: 350, bottom: 360 };
    const [a, b] = planLifts([lower, upper]);
    expect(a).toBe(0);
    expect(b).toBeGreaterThan(0);
    expect(upper.bottom - b).toBeLessThanOrEqual(lower.top - 8);
  });

  it('never lifts cards that do not touch', () => {
    expect(planLifts([{ left: 0, top: 0, right: 100, bottom: 50 }, { left: 400, top: 0, right: 500, bottom: 50 }])).toEqual([0, 0]);
  });
});
