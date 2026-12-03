/**
 * Stage atmosphere — the Atmosphere family of the 21st.dev registry (Magic Canvas V1.2, W1), adapted to
 * Aspire's dark Service Hub palette and Tim's burnt orange (#CC5500). One atmosphere per scene, chosen by the
 * scene's meaning; it never sits over the jobs map (no-clutter rule: the map IS the subject there).
 *
 * Sources (adapted, not copied — grid overlays removed, colours re-tokened, static by default):
 *   ambient  ← "Background Gradient Snippet" by @larsen66 (21st.dev #6703)
 *   warm     ← "Background Components" by @meghtrix (21st.dev #7559)
 *   soft     ← "Gradient Background 4" by @ibelick (21st.dev #6554)
 *   radial   ← "Background snippets" by @ibelick (21st.dev #6672)
 *   dots-a   ← "Dot Pattern" by @dillionverma (21st.dev #1537)   — evidence/technical texture, lab choice
 *   dots-b   ← "Dot Pattern" by @designali-in (21st.dev #927)    — evidence/technical texture, lab choice
 *   photo    ← Aspire-native: the job's own photo, deeply blurred (founder-liked, 2026-11-30)
 */
import type { CSSProperties } from 'react';

export type AtmosphereId = 'photo' | 'ambient' | 'warm' | 'soft' | 'radial' | 'dots-a' | 'dots-b';
/** Scenes from VISUAL_PLAYBOOKS.md that can carry an atmosphere. The jobs map is deliberately absent. */
export type AtmosphereScene = 'living-project' | 'financial' | 'evidence' | 'schedule' | 'workforce' | 'decision';

export type AtmosphereSpec = {
  id: AtmosphereId;
  label: string;
  source: string;
  /** Scenes it may be chosen for; the first listed atmosphere for a scene is its default. */
  scenes: readonly AtmosphereScene[];
  /** Evaluate in the Creative Director Lab before product use. */
  labOnly?: boolean;
};

const ORANGE = '204,85,0';
const BASE = '#08080a';

/** How the scene was reached: the owner exploring by hand, or Tim guiding (Guided Intelligence). */
export type ExploreMode = 'manual' | 'guided';

/**
 * Founder decisions (2026-11-30): when the OWNER opens a job by hand, the job profile (every tab) uses the
 * blurred job photo. Guided Intelligence has NO default — the Choreography Director picks per meaning.
 */
export const MANUAL_DEFAULTS: Partial<Record<AtmosphereScene, AtmosphereId>> = { 'living-project': 'photo' };

export const ATMOSPHERES: readonly AtmosphereSpec[] = [
  { id: 'photo', label: 'Blurred job photo', source: 'Aspire-native (founder: manual job-profile default)', scenes: ['living-project', 'decision'] },
  { id: 'ambient', label: 'Ambient orange', source: '21st.dev #6703 @larsen66', scenes: ['living-project', 'schedule', 'workforce', 'financial', 'decision'] },
  { id: 'warm', label: 'Warm glow', source: '21st.dev #7559 @meghtrix', scenes: ['financial', 'decision'] },
  { id: 'soft', label: 'Soft gradient', source: '21st.dev #6554 @ibelick', scenes: ['living-project', 'financial', 'schedule', 'workforce'] },
  { id: 'radial', label: 'Corner radial', source: '21st.dev #6672 @ibelick', scenes: ['workforce', 'schedule', 'evidence'] },
  { id: 'dots-a', label: 'Fine dots', source: '21st.dev #1537 @dillionverma', scenes: ['evidence'], labOnly: true },
  { id: 'dots-b', label: 'Wide dots', source: '21st.dev #927 @designali-in', scenes: ['evidence'], labOnly: true },
];

const dots = (size: number, r: number, alpha: number) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><circle cx='${r}' cy='${r}' r='${r}' fill='rgba(255,255,255,${alpha})'/></svg>`)}")`;

/** CSS for an atmosphere layer. `photo` needs the job photo URL; without one it falls back to `ambient`. */
export function atmosphereStyle(id: AtmosphereId, photo?: string): CSSProperties {
  switch (id) {
    case 'photo':
      return photo
        ? { backgroundColor: BASE, backgroundImage: `url(${photo})`, backgroundSize: 'cover', backgroundPosition: 'center', filter: 'blur(64px) saturate(1.25) brightness(0.42)' }
        : atmosphereStyle('ambient');
    case 'ambient':
      return { backgroundColor: BASE, backgroundImage: `radial-gradient(circle 620px at 50% 0%, rgba(${ORANGE},0.20), transparent 72%)` };
    case 'warm':
      return { backgroundColor: BASE, backgroundImage: `radial-gradient(circle at 50% 55%, rgba(${ORANGE},0.14) 0%, transparent 68%)` };
    case 'soft':
      return { backgroundColor: BASE, backgroundImage: `radial-gradient(125% 125% at 50% -50%, rgba(${ORANGE},0.22) 40%, transparent 100%)` };
    case 'radial':
      return { backgroundColor: BASE, backgroundImage: `radial-gradient(circle 820px at 100% 180px, rgba(${ORANGE},0.16), transparent)` };
    case 'dots-a':
      return { backgroundColor: BASE, backgroundImage: `${dots(16, 1, 0.09)}, radial-gradient(circle 620px at 50% 0%, rgba(${ORANGE},0.10), transparent 72%)` };
    case 'dots-b':
      return { backgroundColor: BASE, backgroundImage: `${dots(24, 0.75, 0.12)}, radial-gradient(circle 620px at 50% 0%, rgba(${ORANGE},0.10), transparent 72%)` };
    default:
      return { backgroundColor: BASE };
  }
}

/** Atmospheres allowed for a scene (product use excludes lab-only ones unless asked). */
export function atmospheresFor(scene: AtmosphereScene, { includeLab = false } = {}): AtmosphereSpec[] {
  return ATMOSPHERES.filter((a) => a.scenes.includes(scene) && (includeLab || !a.labOnly));
}

/** Manual exploration: the founder's default for the scene, else its first eligible non-lab entry. */
export function manualAtmosphere(scene: AtmosphereScene): AtmosphereId {
  return MANUAL_DEFAULTS[scene] ?? atmospheresFor(scene)[0]?.id ?? 'ambient';
}

/** FNV-1a 32-bit — a stable, platform-independent tie-break (no Math.random: replays look the same). */
function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/**
 * Guided Intelligence: no default. The Director picks among the scene's eligible atmospheres by a seeded
 * tie-break (same seed → same choice on replay) and avoids repeating the one used last, so Tim's walk-throughs
 * vary without randomness. Choose ONCE when the scene opens and keep it while the owner is reading.
 */
export function guidedAtmosphere(scene: AtmosphereScene, { seed, recent = [] }: { seed: string; recent?: readonly AtmosphereId[] }): AtmosphereId {
  const eligible = atmospheresFor(scene).map((a) => a.id);
  if (eligible.length === 0) return 'ambient';
  const fresh = eligible.filter((id) => id !== recent[recent.length - 1]);
  const pool = fresh.length > 0 ? fresh : eligible;
  return pool[hash32(`${scene}|${seed}`) % pool.length];
}

/** One entry point for both modes. */
export function atmosphereFor(scene: AtmosphereScene, mode: ExploreMode, guided: { seed: string; recent?: readonly AtmosphereId[] }): AtmosphereId {
  return mode === 'manual' ? manualAtmosphere(scene) : guidedAtmosphere(scene, guided);
}

/** Where the Creative Director Lab stores the founder's guided approvals (browser-local, dev). */
export const GUIDED_APPROVALS_KEY = 'aspire.creativeLab.guidedApproved.v1';

/**
 * Guided composed scenes use ONLY founder-approved atmospheres for that scene (seeded pick when several).
 * No approval → undefined → the plain stage of the Visual Direction Kit references.
 */
export function approvedGuidedAtmosphere(scene: AtmosphereScene, seed: string): AtmosphereId | undefined {
  let approved: unknown = [];
  try { approved = (JSON.parse(window.localStorage.getItem(GUIDED_APPROVALS_KEY) ?? '{}') as Record<string, unknown>)[scene] ?? []; } catch { return undefined; }
  if (!Array.isArray(approved)) return undefined;
  const valid = ATMOSPHERES.filter((a) => approved.includes(a.id) && a.scenes.includes(scene) && !a.labOnly).map((a) => a.id);
  return valid.length === 0 ? undefined : valid[hash32(`${scene}|${seed}`) % valid.length];
}
