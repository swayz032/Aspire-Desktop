/**
 * Presentation registry + the Choreography Director's pick (Magic Canvas V1.2 waves 2–7,
 * CHOREOGRAPHY_AND_TYPOGRAPHY.md "One engine, variable expression"). Pure.
 *
 * Every adopted/variant 21st.dev component that draws scene content is registered here against the primitive it
 * draws and the INTENTION it serves (spec table: Show time, Open evidence, Explore research, Explain causal links,
 * Compare, Update values, Living Workforce, Living Project History). The pick:
 *   - guided only (manual job tabs keep the approved look → 'default');
 *   - primary first; an alternative when the primary was the last pick for this family (variety without losing the
 *     "same action stays recognizable" rule); seeded tie-break so a replay looks identical;
 *   - narrow stages (the composer scrolls there) and missing data fall back to the default renderer.
 */
import type { PrimitiveId, VisualBlock } from '@/lib/magicCanvas/composition';

export type PresentationId =
  // built-in renderers in SceneComposer (the approved defaults)
  | 'default'
  // timeline-track — Show time
  | 'product-timeline' | 'visualize-booking' | 'growth-story' | 'service-calendar'
  // evidence-list — Open evidence (a specific record was asked for)
  | 'frosted-folder' | 'drag-cards' | 'journal'
  // evidence-list — Explore research (Tim's supplier research overview)
  | 'stacking-cards' | 'stacking-tilt' | 'works-wheel' | 'feature-carousel'
  // proportion-donut — Update values / Living Financial Intelligence
  | 'pie'
  // compare-pair (working days) — Living Workforce
  | 'glass-crews'
  // compare-pair (money) — Decision preview (founder-supplied Pendulum Wipe, lab until approved)
  | 'pendulum-wipe'
  // founder-supplied lab pieces: Crumpled Paper (open evidence), Workflow Tree (cause and effect)
  | 'crumpled-paper' | 'workflow-tree'
  // cause-chain — Explain causal links
  | 'orbital' | 'how-it-works'
  // image-compare — Living Project History
  | 'image-compare';

export type PresentationFamily = 'time' | 'open-evidence' | 'research' | 'money' | 'workforce' | 'causal' | 'history' | 'decision';

export type PresentationSpec = {
  id: Exclude<PresentationId, 'default'>;
  primitive: PrimitiveId;
  family: PresentationFamily;
  label: string;
  /** 21st.dev attribution: '#<id> @author'. */
  source: string;
  /** 'lab' = Creative Lab only until the founder approves it there (never picked for the product). */
  tier: 'primary' | 'alternative' | 'lab';
  /** Data the presentation needs beyond its primitive (e.g. a photo); false → not eligible for this visual. */
  fits?: (v: VisualBlock) => boolean;
};

const evidenceCount = (min: number, max: number) => (v: VisualBlock) => v.primitive === 'evidence-list' && v.items.length >= min && v.items.length <= max;

export const PRESENTATIONS: readonly PresentationSpec[] = [
  // W3 — Time
  { id: 'product-timeline', primitive: 'timeline-track', family: 'time', label: 'Product Timeline', source: '21st.dev #26930', tier: 'primary' },
  { id: 'visualize-booking', primitive: 'timeline-track', family: 'time', label: 'Visualize Booking', source: '21st.dev #2687', tier: 'primary' },
  { id: 'growth-story', primitive: 'timeline-track', family: 'time', label: 'Growth Story Timeline', source: '21st.dev #28273', tier: 'alternative' },
  // Founder-supplied Event Manager calendar, read-only + Service Hub themed (needs real dates on every point).
  { id: 'service-calendar', primitive: 'timeline-track', family: 'time', label: 'Service Calendar', source: 'Event Manager (founder-supplied)', tier: 'alternative',
    fits: (v) => v.primitive === 'timeline-track' && v.points.length > 0 && v.points.every((p) => !!p.iso) },
  // W4 — Open evidence (Living Documents)
  { id: 'frosted-folder', primitive: 'evidence-list', family: 'open-evidence', label: 'Frosted Folder', source: '21st.dev #47123', tier: 'primary' },
  { id: 'drag-cards', primitive: 'evidence-list', family: 'open-evidence', label: 'Drag Cards', source: '21st.dev #4311', tier: 'alternative', fits: evidenceCount(2, 4) },
  { id: 'journal', primitive: 'evidence-list', family: 'open-evidence', label: '3D Journal', source: '21st.dev #44662', tier: 'alternative' },
  // W7 — Immersive research
  // VDK §4: research primary = Zoom Slider (used as the enter-project geometry) OR Works Wheel; stacks are alternatives.
  { id: 'works-wheel', primitive: 'evidence-list', family: 'research', label: 'Works Wheel', source: '21st.dev #28371', tier: 'primary', fits: evidenceCount(3, 4) },
  { id: 'stacking-cards', primitive: 'evidence-list', family: 'research', label: 'Scroll Stacking Cards', source: '21st.dev #44928', tier: 'primary', fits: evidenceCount(2, 4) },
  { id: 'stacking-tilt', primitive: 'evidence-list', family: 'research', label: 'Scroll Stacking (tilt)', source: '21st.dev #44650', tier: 'alternative', fits: evidenceCount(2, 4) },
  { id: 'feature-carousel', primitive: 'evidence-list', family: 'research', label: 'Feature Carousel', source: '21st.dev #10466', tier: 'alternative', fits: evidenceCount(2, 4) },
  // W1 leftover — money
  { id: 'pie', primitive: 'proportion-donut', family: 'money', label: 'Chart Pie', source: '21st.dev #30818', tier: 'alternative' },
  // W6 — Living Workforce
  { id: 'glass-crews', primitive: 'compare-pair', family: 'workforce', label: 'Glassmorphism Portfolio', source: '21st.dev #10616', tier: 'primary', fits: (v) => v.primitive === 'compare-pair' && v.unit === 'working_days' },
  // W5 — Explain causal links
  { id: 'orbital', primitive: 'cause-chain', family: 'causal', label: 'Radial Orbital Timeline', source: '21st.dev #1820', tier: 'primary' },
  { id: 'how-it-works', primitive: 'cause-chain', family: 'causal', label: 'How It Works', source: '21st.dev #19861', tier: 'alternative' },
  // W2 — Living Project History
  { id: 'image-compare', primitive: 'image-compare', family: 'history', label: 'Image Comparison', source: '21st.dev #7763', tier: 'primary' },
  // Founder-supplied (2026-12-01) — Decision preview; lab until approved in the Creative Lab
  { id: 'pendulum-wipe', primitive: 'compare-pair', family: 'decision', label: 'Pendulum Wipe', source: 'Pendulum Wipe Hero (founder-supplied)', tier: 'lab', fits: (v) => v.primitive === 'compare-pair' && v.options.length === 2 },
  { id: 'crumpled-paper', primitive: 'evidence-list', family: 'open-evidence', label: 'Crumpled Paper', source: 'Crumpled Paper Reveal (founder-supplied)', tier: 'lab' },
  { id: 'workflow-tree', primitive: 'cause-chain', family: 'causal', label: 'Workflow Tree', source: 'Project Workflow Tree (founder-supplied)', tier: 'lab' },
];

/** Which intention a visual serves: an evidence list is "open evidence" when a record was asked for, else research. */
export function familyOf(v: VisualBlock, ctx: { openedRecord: boolean }): PresentationFamily | null {
  switch (v.primitive) {
    case 'timeline-track': return 'time';
    case 'evidence-list': return ctx.openedRecord ? 'open-evidence' : 'research';
    case 'proportion-donut': return 'money';
    case 'compare-pair': return v.unit === 'working_days' ? 'workforce' : 'decision';
    case 'cause-chain': return 'causal';
    case 'image-compare': return 'history';
    default: return null;
  }
}

/** Primitives that cannot be drawn by the built-in renderer: they always need a presentation. */
const NO_DEFAULT: readonly PrimitiveId[] = ['cause-chain', 'image-compare'];

export function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export type PresentationPickInput = {
  mode: 'manual' | 'guided';
  visual: VisualBlock;
  /** True when Tim opened a specific record (present_evidence), not the research overview. */
  openedRecord: boolean;
  seed: string;
  /** Presentations used on recent guided scenes, oldest first. */
  recent?: readonly PresentationId[];
  viewportWidth: number;
  /** Lab/founder narrowing; undefined = every registered presentation. */
  eligible?: readonly PresentationId[];
  /** Creative Lab only: lab-tier presentations may be picked. */
  includeLab?: boolean;
};

/** The composer's narrow-window breakpoint (its body scrolls below it): plain renderers there. */
export const PRESENTATION_MIN_WIDTH = 900;

export function eligiblePresentations(input: Pick<PresentationPickInput, 'visual' | 'openedRecord' | 'eligible' | 'includeLab'>): PresentationSpec[] {
  const family = familyOf(input.visual, { openedRecord: input.openedRecord });
  if (!family) return [];
  return PRESENTATIONS.filter((p) => p.family === family && p.primitive === input.visual.primitive
    && (p.tier !== 'lab' || input.includeLab === true)
    && (!p.fits || p.fits(input.visual)) && (!input.eligible || input.eligible.includes(p.id)));
}

export function pickPresentation(input: PresentationPickInput): PresentationId {
  const pool = eligiblePresentations(input);
  const mustDraw = NO_DEFAULT.includes(input.visual.primitive);
  if (pool.length === 0) return 'default';
  if (!mustDraw && (input.mode === 'manual' || input.viewportWidth <= PRESENTATION_MIN_WIDTH)) return 'default';
  const last = [...(input.recent ?? [])].reverse().find((id) => pool.some((p) => p.id === id));
  const fresh = pool.filter((p) => p.id !== last);
  const options = fresh.length > 0 ? fresh : pool;
  const primaries = options.filter((p) => p.tier === 'primary');
  const tier = primaries.length > 0 && last === undefined ? primaries : options;
  return tier[hash32(`presentation|${input.seed}`) % tier.length].id;
}
