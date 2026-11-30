import { MAX_RANGE_M, MIN_RANGE_M, overviewCamera, tiltForRange, widen } from '../mapCamera';

// Real public anchors: the demo's Tallahassee sites, and nearby county seats for a multi-county spread.
const TALLAHASSEE = [
  { lat: 30.4413, lng: -84.2839 }, { lat: 30.5333, lng: -84.2241 }, { lat: 30.4766, lng: -84.1677 },
  { lat: 30.5296, lng: -84.2936 }, { lat: 30.3974, lng: -84.2711 },
];
const MULTI_COUNTY = [
  { lat: 30.4383, lng: -84.2807 }, // Tallahassee (Leon)
  { lat: 30.5871, lng: -84.5833 }, // Quincy (Gadsden)
  { lat: 30.8366, lng: -83.9788 }, // Thomasville, GA (Thomas)
  { lat: 30.5452, lng: -83.8702 }, // Monticello (Jefferson)
  { lat: 30.1763, lng: -84.3752 }, // Crawfordville (Wakulla)
];

const inBounds = (c: { lat: number; lng: number }, pts: { lat: number; lng: number }[]) =>
  c.lat >= Math.min(...pts.map((p) => p.lat)) && c.lat <= Math.max(...pts.map((p) => p.lat))
  && c.lng >= Math.min(...pts.map((p) => p.lng)) && c.lng <= Math.max(...pts.map((p) => p.lng));

describe('overviewCamera', () => {
  it('frames jobs inside one city as an oblique, close aerial view', () => {
    const cam = overviewCamera(TALLAHASSEE);
    expect(cam.range).toBeGreaterThanOrEqual(MIN_RANGE_M);
    expect(cam.range).toBeLessThanOrEqual(30_000);
    expect(cam.tilt).toBe(66);
    expect(inBounds(cam.center, TALLAHASSEE)).toBe(true);
  });

  it('pulls back and flattens for jobs across nearby cities and counties', () => {
    const city = overviewCamera(TALLAHASSEE);
    const region = overviewCamera(MULTI_COUNTY);
    expect(region.range).toBeGreaterThan(city.range * 2);
    expect(region.range).toBeLessThanOrEqual(MAX_RANGE_M);
    expect(region.tilt).toBeLessThan(66);
    expect(region.tilt).toBeGreaterThanOrEqual(45);
    expect(inBounds(region.center, MULTI_COUNTY)).toBe(true);
  });

  it('keeps headings normalised and north-up-ish', () => {
    for (const pts of [TALLAHASSEE, MULTI_COUNTY]) {
      const { heading } = overviewCamera(pts);
      expect(heading).toBeGreaterThanOrEqual(0);
      expect(heading).toBeLessThan(360);
      expect(heading <= 90 || heading >= 270).toBe(true);
    }
  });

  it('frames a single job at the minimum range', () => {
    const cam = overviewCamera([{ lat: 30.44, lng: -84.28 }]);
    expect(cam.range).toBe(MIN_RANGE_M);
    expect(cam.center.lat).toBeCloseTo(30.44, 6);
  });

  it('rejects an empty job list instead of inventing a view', () => {
    expect(() => overviewCamera([])).toThrow();
  });
});

describe('tiltForRange / widen', () => {
  it('eases from 66° (city) to 45° (region)', () => {
    expect(tiltForRange(10_000)).toBe(66);
    expect(tiltForRange(300_000)).toBe(45);
    const mid = tiltForRange(80_000);
    expect(mid).toBeLessThan(66);
    expect(mid).toBeGreaterThan(45);
  });

  it('widens, re-eases tilt, and never exceeds the regional cap', () => {
    const cam = overviewCamera(TALLAHASSEE);
    const wider = widen(cam, 1.2);
    expect(wider.range).toBeCloseTo(cam.range * 1.2, 3);
    let far = cam;
    for (let i = 0; i < 40; i += 1) far = widen(far, 1.2);
    expect(far.range).toBe(MAX_RANGE_M);
    expect(far.tilt).toBe(45);
  });
});
