/**
 * Magic Canvas component ledger — every one of the 49 saved 21st.dev components (V1.2 disposition manifest,
 * docs/specs/magic-canvas-v1.2/02_Design/component_dispositions.csv) with its REAL build status.
 *
 * Founder, 2026-12-01: "most of the components is not built — the part that makes it magic canvas." The disposition
 * list alone never proved anything was built, so this ledger is checked by a guard test against the import graph:
 *   - 'canvas' → a file carrying the `21st.dev #<id>` attribution is loaded by the live canvas (BusinessCanvas);
 *   - 'lab'    → it is loaded by the Creative Director Lab (dev only) and awaits founder approval there;
 *   - 'not_built' → only allowed for the ids in NOT_BUILT_ALLOWLIST (the test caps it; it may only shrink);
 *   - 'pattern' / 'deferred' / 'rejected' → technique only, waiting on data, or founder-rejected (never in code).
 */
export type ComponentDecision = 'adopt' | 'variant' | 'lab' | 'pattern' | 'defer';
export type BuildStatus = 'canvas' | 'lab' | 'not_built' | 'pattern' | 'deferred' | 'rejected';
export type ComponentRow = { id: number; name: string; decision: ComponentDecision; wave: string; status: BuildStatus; note?: string };

export const COMPONENTS: readonly ComponentRow[] = [
  // W1 — atmosphere, numbers, money
  { id: 6703, name: 'Background Gradient Snippet', decision: 'adopt', wave: 'W1', status: 'canvas' },
  { id: 7559, name: 'Background Components', decision: 'variant', wave: 'W1', status: 'canvas' },
  { id: 6554, name: 'Gradient Background 4', decision: 'variant', wave: 'W1', status: 'canvas' },
  { id: 6672, name: 'Background snippets', decision: 'variant', wave: 'W1', status: 'canvas' },
  { id: 1537, name: 'Dot Pattern', decision: 'variant', wave: 'W1', status: 'lab', note: 'Evidence texture; founder no-clutter rule keeps it lab-only.' },
  { id: 927, name: 'Dot Pattern', decision: 'variant', wave: 'W1', status: 'lab', note: 'Evidence texture; founder no-clutter rule keeps it lab-only.' },
  { id: 5655, name: 'Glowing Shadow', decision: 'adopt', wave: 'W1', status: 'canvas' },
  { id: 1667, name: 'Sliding Number', decision: 'adopt', wave: 'W1', status: 'canvas' },
  { id: 21513, name: 'Number Ticker Currency Counter', decision: 'adopt', wave: 'W1', status: 'canvas' },
  { id: 47563, name: 'Radial Progress', decision: 'adopt', wave: 'W1', status: 'canvas' },
  { id: 30656, name: 'Donut Chart With Center Stats', decision: 'variant', wave: 'W1', status: 'canvas' },
  { id: 30818, name: 'Chart Pie', decision: 'variant', wave: 'W1', status: 'canvas' },
  { id: 874, name: 'Sparkles Text', decision: 'adopt', wave: 'W1', status: 'rejected', note: 'Founder 2026-12-01: "no sparkles text".' },
  { id: 38000, name: 'Particle Title', decision: 'variant', wave: 'W1-lab', status: 'canvas', note: 'Founder-approved title effect.' },
  { id: 2189, name: 'Vapour Text Effect', decision: 'variant', wave: 'W1-lab', status: 'canvas', note: 'Founder-approved title effect.' },
  { id: 43190, name: 'Liquid Text', decision: 'lab', wave: 'W1-lab', status: 'canvas', note: 'Founder-approved title effect (WebGL2 only).' },
  { id: 35289, name: 'Liquid Metal Shader', decision: 'lab', wave: 'W1-lab', status: 'not_built' },
  { id: 2738, name: 'Particle Wave', decision: 'lab', wave: 'W1-lab', status: 'not_built' },
  // W2 — enter project, living project
  { id: 26047, name: 'Zoom Slider', decision: 'adopt', wave: 'W2', status: 'canvas', note: 'Enter-project entrance (primary).' },
  { id: 35718, name: 'Circular Theme Reveal', decision: 'variant', wave: 'W2', status: 'canvas', note: 'Enter-project entrance.' },
  { id: 2522, name: 'Image Reveal', decision: 'adopt', wave: 'W2', status: 'canvas', note: 'Enter-project entrance.' },
  { id: 36224, name: 'Ink Blot Reveal Image Carousel', decision: 'lab', wave: 'W2-lab', status: 'lab' },
  { id: 14831, name: 'Progressive Flux Loader', decision: 'adopt', wave: 'W2', status: 'canvas', note: 'Real map-loading phases.' },
  { id: 7763, name: 'Image Comparison Slider', decision: 'adopt', wave: 'W2', status: 'canvas', note: 'Living Project History.' },
  { id: 2833, name: 'Linear Card', decision: 'adopt', wave: 'W2', status: 'canvas' },
  { id: 3723, name: 'PARALLAX SCROLL FEATURE SECTION', decision: 'pattern', wave: 'W2', status: 'pattern' },
  { id: 37500, name: 'Hotel Elevator Doors Image Gallery', decision: 'pattern', wave: 'W2', status: 'pattern' },
  // W3 — time
  { id: 26930, name: 'Product Timeline', decision: 'adopt', wave: 'W3', status: 'canvas' },
  { id: 2687, name: 'Visualize Booking', decision: 'adopt', wave: 'W3', status: 'canvas' },
  { id: 28273, name: 'Growth Story Timeline', decision: 'variant', wave: 'W3', status: 'canvas' },
  { id: 44662, name: '3D Journal Page Carousel', decision: 'variant', wave: 'W3', status: 'canvas', note: 'Open evidence (recorded records only).' },
  // W4 — evidence
  { id: 47123, name: 'Frosted Folder Lookbook', decision: 'adopt', wave: 'W4', status: 'canvas' },
  { id: 4311, name: 'Drag cards', decision: 'variant', wave: 'W4', status: 'canvas' },
  // W5 — cause and effect
  { id: 1820, name: 'Radial Orbital Timeline', decision: 'adopt', wave: 'W5', status: 'canvas' },
  { id: 19861, name: 'How It Works', decision: 'variant', wave: 'W5', status: 'canvas' },
  // W6 — workforce
  { id: 10616, name: 'Glassmorphism Portfolio', decision: 'adopt', wave: 'W6', status: 'canvas' },
  // W7 — research
  { id: 44928, name: 'Scroll Stacking Cards', decision: 'adopt', wave: 'W7', status: 'canvas' },
  { id: 44650, name: 'Scroll Stacking Cards (tilt)', decision: 'variant', wave: 'W7', status: 'canvas' },
  { id: 28371, name: 'Works Wheel', decision: 'variant', wave: 'W7', status: 'canvas' },
  { id: 10466, name: 'Feature Carousel', decision: 'variant', wave: 'W7', status: 'canvas' },
  // Pattern-only / later
  { id: 29196, name: 'Numbers Stats Grid', decision: 'pattern', wave: 'W1', status: 'pattern' },
  { id: 47685, name: 'Fernly Project Dashboard', decision: 'pattern', wave: 'later', status: 'pattern' },
  { id: 43096, name: 'Interactive Tech Stack Bento Grid', decision: 'pattern', wave: 'later', status: 'pattern' },
  { id: 46684, name: 'Glass Dashboard', decision: 'pattern', wave: 'later', status: 'pattern' },
  { id: 36225, name: 'RGB Glitch Image Carousel', decision: 'pattern', wave: 'later', status: 'pattern' },
  { id: 44670, name: 'Peak Chart', decision: 'defer', wave: 'later', status: 'deferred', note: 'Needs a real dated money series.' },
  { id: 43785, name: 'Steps', decision: 'defer', wave: 'later', status: 'deferred', note: 'Approval drafts arrive with Canvas Desk.' },
  { id: 24182, name: 'Digit Stream', decision: 'lab', wave: 'later', status: 'not_built' },
  { id: 37292, name: 'data-rain', decision: 'lab', wave: 'later', status: 'not_built' },
];

/** The only ids allowed to be unbuilt (W1-lab shaders and the "later" lab effects). This list may only shrink. */
export const NOT_BUILT_ALLOWLIST: readonly number[] = [35289, 2738, 24182, 37292];
