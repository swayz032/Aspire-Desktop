import { ATMOSPHERES, atmosphereFor, atmospheresFor, guidedAtmosphere, manualAtmosphere } from '../atmosphere';

describe('atmosphere — founder rules (2026-11-30)', () => {
  it('manual job profile is always the blurred job photo (manual mode stays the same)', () => {
    expect(manualAtmosphere('living-project')).toBe('photo');
    for (let i = 0; i < 20; i += 1) {
      expect(atmosphereFor('living-project', 'manual', { seed: `s${i}`, recent: ['photo'] })).toBe('photo');
    }
  });

  it('guided has no default: the Director varies the pick across seeds, deterministically per seed', () => {
    const picks = new Set(Array.from({ length: 30 }, (_, i) => guidedAtmosphere('living-project', { seed: `P-03:${i}` })));
    expect(picks.size).toBeGreaterThan(1);
    expect(guidedAtmosphere('living-project', { seed: 'P-03:7' })).toBe(guidedAtmosphere('living-project', { seed: 'P-03:7' }));
  });

  it('guided never repeats the previous pick when an alternative exists', () => {
    for (let i = 0; i < 30; i += 1) {
      const last = guidedAtmosphere('living-project', { seed: `a${i}` });
      expect(guidedAtmosphere('living-project', { seed: `b${i}`, recent: [last] })).not.toBe(last);
    }
  });

  it('product choices never include lab-only atmospheres; the lab can opt in', () => {
    expect(atmospheresFor('evidence').map((a) => a.id)).not.toEqual(expect.arrayContaining(['dots-a']));
    expect(atmospheresFor('evidence', { includeLab: true }).map((a) => a.id)).toEqual(expect.arrayContaining(['dots-a', 'dots-b']));
    for (let i = 0; i < 20; i += 1) expect(['dots-a', 'dots-b']).not.toContain(guidedAtmosphere('evidence', { seed: String(i) }));
  });

  it('no atmosphere is defined for the jobs map (the map is the subject — no clutter)', () => {
    const scenes = new Set(ATMOSPHERES.flatMap((a) => a.scenes as readonly string[]));
    expect(scenes.has('living-geography')).toBe(false);
    expect(scenes.has('map')).toBe(false);
  });
});
