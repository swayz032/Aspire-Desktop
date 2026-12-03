/**
 * Enter-project entrances (Magic Canvas V1.2 wave 2) — GUIDED ONLY. Manual job opening keeps today's exact
 * shared-layout growth ('flip'); JobsMap only passes another entrance when Tim opens the job.
 */
import type React from 'react';
import type { EntranceId, EntranceProps } from './entranceRegistry';
import { ZoomEntrance } from './ZoomEntrance.web';
import { CircularRevealEntrance } from './CircularRevealEntrance.web';
import { ImageRevealEntrance } from './ImageRevealEntrance.web';
import { InkBlotEntrance } from './InkBlotEntrance.web';
import { entranceStyles } from './entranceStyles';

export const ENTRANCE_COMPONENTS: Record<Exclude<EntranceId, 'flip'>, React.ComponentType<EntranceProps>> = {
  zoom: ZoomEntrance,
  'circular-reveal': CircularRevealEntrance,
  'image-reveal': ImageRevealEntrance,
  'ink-blot': InkBlotEntrance,
};

/** The live canvas loads every non-lab entrance; the lab adds nothing extra (same styles). */
export const entranceCanvasStyles = entranceStyles;
export const entranceLabStyles = '';
