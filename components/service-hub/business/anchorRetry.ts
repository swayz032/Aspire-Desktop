/**
 * When the jobs view falls back to the offline (dotted) schematic because NO job could be located — a cold or
 * failed address lookup on the server, which retries on the next load — re-fetch the world a few times so the
 * real map appears on its own. Partly-located worlds are never re-fetched under the owner (no remount).
 */
import type { BusinessWorld } from './businessWorld';

export const ANCHOR_RETRY_DELAYS_MS = [3_000, 10_000, 30_000] as const;

/** True when the jobs that belong on the map exist but none of them could be located yet. */
export function needsAnchorRetry(world: BusinessWorld): boolean {
  const onMap = world.projects.filter((p) => p.lifecycle !== 'completed');
  return onMap.length > 0 && onMap.every((p) => p.anchor.geocodeState !== 'resolved');
}
