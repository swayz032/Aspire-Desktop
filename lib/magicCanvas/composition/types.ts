/**
 * Magic Canvas composition plans (Visual Direction Kit V1.0 §3–§4). A plan is DATA, not UI: the Director builds a
 * loose candidate from intent + verified engine data; the quality gate turns it into a strict plan (or rejects it)
 * before anything renders. Tim selects meaning and focus only — never layout, CSS, colours, amounts or sources.
 */
/**
 * `crew_roster` is the manual Crew tab: who is on a job, their work days and equipment (founder, 2026-12-01).
 * `project_history` is the Living Project History scene: today's photo beside the job's planned finish (only for a
 * job that has a labelled future/alternate image) with its reported progress.
 */
export type CompositionIntentKind = 'cost_composition' | 'compare_outcomes' | 'time_dependency' | 'evidence' | 'workforce_move' | 'crew_roster' | 'project_history';
/** Unit of a compared value: integer cents, or working days (one decimal). */
export type CompareUnit = 'usd_cents' | 'working_days';
export type Provenance = 'Current plan' | 'What-if' | 'Reported plan' | 'Synthetic research' | 'On file';
export type PrimitiveId = 'proportion-donut' | 'compare-pair' | 'timeline-track' | 'evidence-list' | 'number-table' | 'cause-chain' | 'image-compare';

/**
 * The one hero number. `inline`: the amount sits INSIDE the headline sentence, drawn large ("You should make $11,000 on
 * this job.") instead of a separate block under a dangling headline (founder, 2026-12-01: no cut-off sentences).
 */
export type HeroBlock =
  | { kind: 'currency'; cents: number; note?: string; inline?: boolean }
  | { kind: 'count'; value: number; unit: string; note?: string }
  /** Reported progress (Radial Progress #47563): only what the crew reported; null = not started (never shown as 0%). */
  | { kind: 'progress'; percent: number | null; label: string; note?: string };

/** Slice tone: neutral greys, the ONE accent (orange), or a labelled semantic risk. */
export type SliceTone = 'neutral-1' | 'neutral-2' | 'neutral-3' | 'accent' | 'risk' | 'caution';

export type VisualBlock =
  | { primitive: 'proportion-donut'; totalCents: number; center: { percent: number; label: string }; /** e.g. "Where the $48,000 goes" */ caption?: string; slices: { key: string; label: string; cents: number; tone: SliceTone; /** The slice as a sentence, amount inside (legend). */ explain?: string }[] }
  | {
    primitive: 'compare-pair'; unit: CompareUnit; scaleMax: number;
    options: {
      key: string; title: string; value: number; detail: string;
      /** Plain-words label for the option (the selected one's tag explains why it carries the accent). */
      tag?: string;
      /** Omit when the headline already says it. */ footnote?: string;
      selected: boolean;
    }[];
  }
  /** `iso`: the point's real date (YYYY-MM-DD, job time zone) so a calendar can place it; `date` stays the display label. */
  | { primitive: 'timeline-track'; photoAssetId?: string; points: { key: string; date: string; iso?: string; label: string; sub: string; accent: boolean }[] }
  /** `detail` is optional: a list of things (equipment) or a card the headline already explains carries none. */
  | { primitive: 'evidence-list'; items: { key: string; tag: string; title: string; detail?: string; highlighted: boolean }[] }
  | { primitive: 'number-table'; caption: string; rows: { label: string; value: string }[] }
  /**
   * Cause and effect (Explain causal links): an ordered chain where each step leads to the next. Every step is a whole
   * sentence built from verified records; exactly one step carries the accent (the consequence the headline is about).
   */
  | { primitive: 'cause-chain'; caption: string; steps: { key: string; title: string; detail: string; accent: boolean }[] }
  /**
   * Two images of the SAME job (Image Comparison): today's photo and a labelled planned-finish/alternate image. Labels
   * say what each image is; an illustration is always called one (never presented as the real current state).
   */
  | { primitive: 'image-compare'; before: { assetId: string; label: string }; after: { assetId: string; label: string }; caption: string };

/** What a director (deterministic today, a model in a future benchmark) proposes — deliberately loose. */
export type CandidatePlan = {
  intent: CompositionIntentKind;
  subjectId: string;
  scene: string;
  subjectName: string;
  provenance: Provenance;
  demo: boolean;
  eyebrow: string;
  headline: string[];
  heroes: HeroBlock[];
  crewGlyphs?: number;
  /** One whole sentence; `highlight` is the part of it drawn in the accent colour (must appear in `text`). */
  context?: { highlight?: string; text: string };
  caveat?: string;
  visuals: VisualBlock[];
  motion: 'value-roll' | 'morph' | 'none';
  /** Every record the plan cites (for scope checks). */
  refs: string[];
};

/** What the renderer accepts — at most one hero, exactly one visual, one accent, one motion. */
export type CompositionPlan = Omit<CandidatePlan, 'heroes' | 'visuals'> & { hero: HeroBlock | null; visual: VisualBlock };

export type GateViolation = { code: string; message: string; fixed: boolean };
export type GateResult = { ok: true; plan: CompositionPlan; violations: GateViolation[] } | { ok: false; plan: null; violations: GateViolation[] };
