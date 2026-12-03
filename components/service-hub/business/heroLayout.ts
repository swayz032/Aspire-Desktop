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
/** Wide stages sit the photo above centre (optical centre), so the job's title reads near the top (founder, 2026-12-01). */
export const HERO_OPTICAL = 0.3;

export function textColumnWidth(stageWidth: number): number {
  // The photo leads (founder, 2026-12-01: "image should be longer" — not an even split); the brief reads in full at 17px.
  return Math.min(390, Math.max(300, stageWidth * 0.3));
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
  return { left: areaL + (areaW - w) / 2, top: HERO_TOP + (areaH - h) * HERO_OPTICAL, width: w, height: h };
}
