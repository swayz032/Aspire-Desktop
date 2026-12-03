/**
 * Stage kit — the job's progress ring for every guided scene (founder 2026-12-02: "make the ring work in all places").
 * Radial Progress (21st.dev #47563) with the timed fill: it waits until the scene is on screen, then fills from 0 with
 * the number counting up and the ticks lighting as the arc passes. Sized from the stage height; reported progress only.
 */
import React from 'react';
import { RadialProgress } from '@/components/ui/RadialProgress.web';

export const RING_CAPTION = "From the crew's last update";

export function StageRing({ value, name, stageHeight, reduce, place, delay = 1.2, className }: {
  value: number | null; name: string; stageHeight: number; reduce: boolean; place: React.CSSProperties; delay?: number; className?: string;
}) {
  const size = Math.round(Math.min(170, Math.max(96, stageHeight * 0.22)));
  return (
    <div className={['stg-ring', className].filter(Boolean).join(' ')} style={place}>
      <RadialProgress value={value} name={name} caption={RING_CAPTION} size={size} fillAfter={reduce ? undefined : delay} />
    </div>
  );
}

export const stageRingStyles = `
.scn .stg-ring { position: absolute; z-index: 3; pointer-events: none; }
`;
