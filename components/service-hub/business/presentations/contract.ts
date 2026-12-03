/**
 * Presentation contract — Magic Canvas V1.2 waves 2–7 (21st.dev registry, CHOREOGRAPHY_AND_TYPOGRAPHY.md).
 *
 * A PRESENTATION is one adapted 21st.dev component that draws a gated visual block. The Director + quality gate decide
 * WHAT is shown (every word and amount comes from the plan); a presentation only decides HOW it moves and looks.
 * Several presentations are eligible for the same primitive; the Choreography Director picks ONE per scene
 * (`presentationRegistry.ts`, seeded, never the same one twice in a row). Manual job tabs never use them.
 *
 * Rules every presentation follows (spec + founder locks):
 *   - Content: render ONLY the strings/numbers in `v`. Never invent labels, amounts, dates, names or captions.
 *   - One subject, one primary motion, at most one supporting accent (the item the plan marks accent/selected/highlighted).
 *   - Colours: stage #1b1b1d, text #f5f5f7 / #d1d1d6 / #a1a1a6, hairlines rgba(255,255,255,.1–.28),
 *     accent FILLS #cc5500, accent TEXT #e87836 (#cc5500 fails AA for small text). Risk #ff453a.
 *   - Type: font sizes ONLY via `typeVar(role)` from '../composition/canvasType' (roles: headline, hero, heroUnit, lead,
 *     body, itemTitle, figure, figureUnit, figureDays, center, support, label). 14px floor (never smaller).
 *   - Styles: a CSS string exported as `<name>Styles`, every selector under `.scn ` (wrap with `scopeToStage` from
 *     '../composition/scopeToStage'), class prefix unique to the component. No Tailwind, no global selectors.
 *   - Motion: `motion/react` only (no gsap, no new dependency). No autoplay, no timers that advance content, no
 *     constant loops, no window-level wheel/scroll/drag listeners (scroll hijack banned). Internal scrollers only.
 *   - `reduce` true → the final state immediately, same layout (no transforms/opacity animation).
 *   - Accessibility: semantic lists/regions, keyboard reachable controls with visible focus (2px #e87836 outline),
 *     a keyboard alternative for every drag, aria labels that read the same facts as the visual.
 *   - Fit: the visual lives in the right half of a split scene (about 40–48% of a 1100–1700px wide stage, 380–640px
 *     tall) or full width in a stacked scene; it must never overflow, clip text or overlap the floating remote.
 *   - Attribution: a header comment naming the component, author and `21st.dev #<id>` plus what was adapted.
 */
import type { VisualBlock } from '@/lib/magicCanvas/composition';

export type VisualOf<P extends VisualBlock['primitive']> = Extract<VisualBlock, { primitive: P }>;

export type PresentationProps<P extends VisualBlock['primitive']> = {
  v: VisualOf<P>;
  /** Reduced motion, or a plan whose motion is 'none': show the final state at once, same layout. */
  reduce: boolean;
  /** Asset id → object URL for the job photos the plan may reference (missing → render without the image). */
  photos: Record<string, string>;
  /**
   * TIM CONTROLS ALL MOTION (founder, 2026-12-01: "all the animations and motions are controlled by Tim — it's part of
   * the experience"). `beat` is the beat Tim is on: 0 = the entrance pose Tim's "show" command plays; each higher beat is a
   * gesture Tim performs (swing the cord, drag the slider, reveal the next cause, turn the wheel, lift the record…).
   * The component animates to the pose for `beat` and holds there — it never advances by itself. Undefined → treat as
   * the LAST beat (settled, everything readable: manual/lab/static use). Beats past the last clamp to the last.
   */
  beat?: number;
};

/** Every presentation exports how many beats it has for a given visual, so the canvas/Tim can step through them. */
export type BeatCount<P extends VisualBlock['primitive']> = (v: VisualOf<P>) => number;

/** Shared palette (see rules above). */
export const STAGE = {
  bg: '#1b1b1d',
  text: '#f5f5f7',
  text2: '#d1d1d6',
  text3: '#a1a1a6',
  muted: '#8e8e93',
  hair: 'rgba(255,255,255,.12)',
  hairStrong: 'rgba(255,255,255,.28)',
  accent: '#cc5500',
  accentText: '#e87836',
  risk: '#ff453a',
  glass: 'rgba(255,255,255,.045)',
} as const;

/** Design Constitution easing (no bounce). */
export const EASE = [0.23, 1, 0.32, 1] as const;
