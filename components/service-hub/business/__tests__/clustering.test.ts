import { SEVERITY, clusterRects } from '../clustering';

const r = (left: number, top: number, w = 250, h = 70) => ({ left, top, right: left + w, bottom: top + h });

describe('clusterRects', () => {
  it('keeps separated bubbles on their own', () => {
    const out = clusterRects([
      { id: 'P-01', rect: r(0, 0), severity: SEVERITY.good },
      { id: 'P-02', rect: r(400, 300), severity: SEVERITY.good },
    ]);
    expect(out).toHaveLength(2);
    expect(out.every((c) => c.ids.length === 1)).toBe(true);
  });

  it('groups overlapping bubbles transitively and keeps the most severe status', () => {
    const out = clusterRects([
      { id: 'P-01', rect: r(0, 0), severity: SEVERITY.good },
      { id: 'P-03', rect: r(200, 40), severity: SEVERITY.risk },
      { id: 'P-04', rect: r(420, 80), severity: SEVERITY.watch }, // overlaps P-03 only
      { id: 'P-05', rect: r(1200, 600), severity: SEVERITY.upcoming },
    ]);
    const big = out.find((c) => c.ids.length > 1)!;
    expect(big.ids.sort()).toEqual(['P-01', 'P-03', 'P-04']);
    expect(big.severity).toBe(SEVERITY.risk);
    expect(big.rect).toEqual({ left: 0, top: 0, right: 670, bottom: 150 });
    expect(out.find((c) => c.ids.includes('P-05'))!.ids).toEqual(['P-05']);
  });

  it('treats near-touching bubbles (within the gap) as overlapping', () => {
    expect(clusterRects([{ id: 'a', rect: r(0, 0), severity: 1 }, { id: 'b', rect: r(254, 0), severity: 1 }], 6)).toHaveLength(1);
    expect(clusterRects([{ id: 'a', rect: r(0, 0), severity: 1 }, { id: 'b', rect: r(260, 0), severity: 1 }], 6)).toHaveLength(2);
  });
});
