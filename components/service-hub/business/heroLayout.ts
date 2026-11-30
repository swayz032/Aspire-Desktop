/**
 * Hero-card geometry for the focused project view (pure, unit tested).
 * The photo keeps its TRUE aspect ratio and is never drawn wider than its own pixels (no upscaling,
 * no stretching). Wide stages: card to the right of the text column. Narrow stages: card on top.
 */
export type Rect = { left: number; top: number; width: number; height: number };

export const HERO_PAD = 40;
export const HERO_TOP = 76; // clears the "All jobs" control
export const HERO_BOTTOM = 96; // keeps the bottom-centre band free for the floating remote
export const NARROW_STAGE = 820;

export function textColumnWidth(stageWidth: number): number {
  return Math.min(380, Math.max(280, stageWidth * 0.3)); // narrower column → the photo leads
}

export function heroRect(stage: { w: number; h: number }, aspect: number, natural: number): Rect {
  if (stage.w < NARROW_STAGE) {
    const w = Math.max(0, Math.min(stage.w - HERO_PAD * 2, natural, stage.h * 0.42 * aspect));
    return { left: (stage.w - w) / 2, top: HERO_TOP, width: w, height: w / aspect };
  }
  const areaL = HERO_PAD + textColumnWidth(stage.w) + 32;
  const areaW = Math.max(0, stage.w - HERO_PAD - areaL);
  const areaH = Math.max(0, stage.h - HERO_TOP - HERO_BOTTOM);
  const w = Math.min(areaW, areaH * aspect, natural);
  const h = w / aspect;
  return { left: areaL + (areaW - w) / 2, top: HERO_TOP + (areaH - h) / 2, width: w, height: h };
}
