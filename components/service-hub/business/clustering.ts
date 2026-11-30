/**
 * Screen-space clustering of map bubbles (MAP_AND_BUBBLES: "at high density cluster count with
 * highest-severity indicator; zoom reveals members"). Pure: callers pass each bubble's on-screen rect;
 * any bubbles whose rects overlap (with a small gap) are grouped transitively. Groups carry their
 * members and the most severe status so urgent work is never hidden inside a calm-looking cluster.
 */
export type ScreenRect = { left: number; top: number; right: number; bottom: number };
export type ClusterInput = { id: string; rect: ScreenRect; severity: number };
export type Cluster = { ids: string[]; severity: number; rect: ScreenRect };

/** Higher = more urgent. Mirrors projectStatus() tones. */
export const SEVERITY: Record<string, number> = { risk: 5, watch: 4, upcoming: 3, neutral: 2, good: 1, done: 0 };

const overlaps = (a: ScreenRect, b: ScreenRect, gap: number) =>
  a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap;

export function clusterRects(items: ClusterInput[], gap = 6): Cluster[] {
  const parent = items.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      if (overlaps(items[i].rect, items[j].rect, gap)) parent[find(i)] = find(j);
    }
  }
  const groups = new Map<number, ClusterInput[]>();
  items.forEach((item, i) => {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), item]);
  });
  return [...groups.values()].map((members) => ({
    ids: members.map((m) => m.id),
    severity: Math.max(...members.map((m) => m.severity)),
    rect: {
      left: Math.min(...members.map((m) => m.rect.left)),
      top: Math.min(...members.map((m) => m.rect.top)),
      right: Math.max(...members.map((m) => m.rect.right)),
      bottom: Math.max(...members.map((m) => m.rect.bottom)),
    },
  }));
}
