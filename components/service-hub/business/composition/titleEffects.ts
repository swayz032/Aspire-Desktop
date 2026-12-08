/**
 * Cinematic title effects — registry + the Choreography Director's pick (Magic Canvas V1.2 Wave 1b,
 * CHOREOGRAPHY_AND_TYPOGRAPHY "Cinematic typography is content, not garnish").
 *
 * Rules (all from the spec):
 *   - guided only: manual exploration never gets a title effect (founder: manual mode stays the same)
 *   - only effects the founder approved in the Creative Lab; nothing approved → plain heading
 *   - short, non-essential headlines only: a headline carrying a figure, money or a percentage stays plain text
 *   - one effect per scene, never the same one twice in a row, seeded tie-break (replays look the same)
 *   - reduced motion, narrow windows (the stage scrolls there) and no WebGL2 for Liquid → plain heading
 */
export type TitleEffectId = 'particle' | 'vapour' | 'liquid';
export type TitleEffectChoice = TitleEffectId | 'none';

export type TitleEffectSpec = { id: TitleEffectId; label: string; source: string; disposition: 'variant' | 'lab'; needsWebGL2?: boolean };

export const TITLE_EFFECTS: readonly TitleEffectSpec[] = [
  { id: 'particle', label: 'Particle', source: '21st.dev #38000 @yingwuyi6l6', disposition: 'variant' },
  { id: 'vapour', label: 'Vapour', source: '21st.dev #2189 @jatin-yadav05', disposition: 'variant' },
  { id: 'liquid', label: 'Liquid', source: '21st.dev #43190 @isaiahbjork', disposition: 'lab', needsWebGL2: true },
];

/** Where the Creative Director Lab stores the founder's title-effect approvals (browser-local, dev). */
export const TITLE_APPROVALS_KEY = 'aspire.creativeLab.titleApproved.v1';
/** "Short" headline: the whole headline, both lines together. */
export const SHORT_TITLE_CHARS = 48;
/** The composer's narrow-window breakpoint (its body scrolls below it). */
export const NARROW_MAX_WIDTH = 900;

/** True when the headline may carry a title effect: short, and no figure/money/percentage in it. */
export function titleEffectAllowedFor(headline: readonly string[]): boolean {
  const text = headline.join(' ');
  return text.length > 0 && text.length <= SHORT_TITLE_CHARS && !/[\d$%€£]/.test(text);
}

/** Founder approval (2026-12-01): "any title effects except sparkles" — Particle, Vapour and Liquid. */
export const FOUNDER_APPROVED_TITLES: readonly TitleEffectId[] = ['particle', 'vapour', 'liquid'];

/** The founder's approvals, unless this browser's Creative Lab has narrowed them for testing. */
export function loadApprovedTitleEffects(): TitleEffectId[] {
  try {
    const stored = window.localStorage.getItem(TITLE_APPROVALS_KEY);
    if (stored === null) return [...FOUNDER_APPROVED_TITLES];
    const raw: unknown = JSON.parse(stored);
    return Array.isArray(raw) ? TITLE_EFFECTS.map((e) => e.id).filter((id) => raw.includes(id)) : [];
  } catch { return [...FOUNDER_APPROVED_TITLES]; }
}

function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export type TitlePickInput = {
  mode: 'manual' | 'guided';
  headline: readonly string[];
  /** Effects allowed to be picked (product: the founder's approvals; lab: whatever is being compared). */
  eligible: readonly TitleEffectId[];
  seed: string;
  /** Effects used on recent scenes, oldest first. */
  recent?: readonly TitleEffectId[];
  reducedMotion: boolean;
  viewportWidth: number;
  webgl2: boolean;
};

export function pickTitleEffect(input: TitlePickInput): TitleEffectChoice {
  if (input.mode === 'manual' || input.reducedMotion || input.viewportWidth <= NARROW_MAX_WIDTH) return 'none';
  if (!titleEffectAllowedFor(input.headline)) return 'none';
  const pool = TITLE_EFFECTS.filter((e) => input.eligible.includes(e.id) && (!e.needsWebGL2 || input.webgl2)).map((e) => e.id);
  if (pool.length === 0) return 'none';
  const last = input.recent?.[input.recent.length - 1];
  const fresh = pool.filter((id) => id !== last);
  const options = fresh.length > 0 ? fresh : pool;
  return options[hash32(`title|${input.seed}`) % options.length];
}
