import { ANCHOR_RETRY_DELAYS_MS, needsAnchorRetry } from '../anchorRetry';
import type { BusinessWorld } from '../businessWorld';

const project = (id: string, lifecycle: string, resolved: boolean) => ({
  id, lifecycle,
  anchor: resolved ? { geocodeState: 'resolved', lat: 30.4, lng: -84.2 } : { geocodeState: 'unresolved', reason: 'lookup_failed' },
});
const world = (projects: ReturnType<typeof project>[]) => ({ projects } as unknown as BusinessWorld);

describe('needsAnchorRetry (map falls back to the dotted offline view only when nothing could be located)', () => {
  it('retries when every map job is unlocated (cold/failed address lookup)', () => {
    expect(needsAnchorRetry(world([project('P-01', 'active', false), project('P-05', 'upcoming', false)]))).toBe(true);
  });
  it('does not retry once any map job is located (no remount under the owner)', () => {
    expect(needsAnchorRetry(world([project('P-01', 'active', true), project('P-02', 'active', false)]))).toBe(false);
  });
  it('ignores completed jobs and empty worlds', () => {
    expect(needsAnchorRetry(world([project('P-06', 'completed', false)]))).toBe(false);
    expect(needsAnchorRetry(world([]))).toBe(false);
  });
  it('is bounded: three retries over ~43 s', () => {
    expect(ANCHOR_RETRY_DELAYS_MS).toEqual([3000, 10000, 30000]);
  });
});
