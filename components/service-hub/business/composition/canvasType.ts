/**
 * The regular text set of the Magic Canvas stage (Magic Canvas V1.2 Wave 1b; DESIGN_CONSTITUTION "Typography from the
 * existing Aspire design system; concise headline, readable supporting line, tabular figures"; CHOREOGRAPHY_AND_TYPOGRAPHY
 * "Respect existing typography tokens").
 *
 * Every piece of text on a composed scene takes ONE of these roles — no hand-typed sizes in the composer CSS.
 *   - Reading text (body, supporting line, label, item title, lead sentence) lands on the app's shared Typography tokens
 *     (constants/tokens.ts).
 *   - Display text (scene headline, hero figure, option figures) uses the stage's display steps: the shared tokens stop
 *     at 28px, a full-screen stage needs larger type. These steps are the ones already proven by the layout audit.
 * Each role steps down with the stage height (container queries) and on narrow windows. Cinematic titles and the number
 * components render INTO these roles, so an effect always settles to exactly the regular text.
 */
import { Typography } from '@/constants/tokens';

export type TypeRole =
  | 'headline' | 'hero' | 'heroUnit' | 'figure' | 'figureDays' | 'figureUnit' | 'center'
  | 'itemTitle' | 'lead' | 'body' | 'support' | 'label';

/** Stage-height steps (container queries on the `.scn` stage) plus the narrow-window step. */
export type TypeStep = 'base' | 'narrow' | 'h880' | 'h720' | 'h620' | 'h560';

export type RoleSpec = {
  role: TypeRole;
  /** What the owner sees it used for (shown in the Creative Lab specimen). */
  use: string;
  /** Size in px per step; steps not listed inherit the previous (larger) step. */
  size: Partial<Record<TypeStep, number>> & { base: number };
  weight: number;
  /** Shared token this role is built on; null = stage display step (no token that large). */
  token: keyof typeof Typography | null;
};

const px = (t: keyof typeof Typography) => Typography[t].fontSize;

export const TYPE_ROLES: readonly RoleSpec[] = [
  { role: 'headline', use: 'Scene headline — the answer, in one or two short lines', size: { base: 46, narrow: 34, h880: 40, h720: 34, h620: 31, h560: 29 }, weight: 500, token: null },
  { role: 'hero', use: 'The one big number of a scene', size: { base: 84, narrow: 60, h880: 68, h720: 54, h620: 48, h560: 44 }, weight: 500, token: null },
  { role: 'heroUnit', use: 'Unit next to the big number', size: { base: 26 }, weight: 400, token: null },
  { role: 'figure', use: 'Each option’s amount when comparing', size: { base: 62, narrow: 46, h880: 52, h720: 42, h620: 38, h560: 34 }, weight: 500, token: null },
  { role: 'figureDays', use: 'Day counts when comparing (below the headline in importance)', size: { base: 40, narrow: 30, h880: 34, h720: 30, h620: 27, h560: 25 }, weight: 500, token: null },
  { role: 'figureUnit', use: 'Unit next to an option’s figure', size: { base: 20, h620: 17 }, weight: 400, token: null },
  { role: 'center', use: 'Percentage in the middle of a ring chart', size: { base: 50 }, weight: 500, token: null },
  { role: 'itemTitle', use: 'Title of an option or a record', size: { base: px('title'), h720: px('headline') }, weight: 500, token: 'title' },
  { role: 'lead', use: 'A sentence that must be read, e.g. why a move is blocked', size: { base: px('headline') }, weight: 400, token: 'headline' },
  { role: 'body', use: 'Context line and timeline steps', size: { base: px('body') }, weight: 400, token: 'body' },
  { role: 'support', use: 'Supporting lines, notes, caveats, legends, breadcrumb', size: { base: px('body'), h720: px('caption') }, weight: 400, token: 'body' },
  { role: 'label', use: 'Eyebrow, tags, provenance pill, small labels', size: { base: px('caption') }, weight: 400, token: 'caption' },
];

const STEP_ORDER: readonly TypeStep[] = ['base', 'narrow', 'h880', 'h720', 'h620', 'h560'];
const HEIGHT_STEPS: readonly TypeStep[] = ['h880', 'h720', 'h620', 'h560'];

const cssName = (role: TypeRole) => `--type-${role.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
/** `var(--type-…)` for a role — what the composer CSS uses instead of a pixel size. */
export const typeVar = (role: TypeRole) => `var(${cssName(role)})`;

/** The size a role resolves to at a step (height steps cascade: a smaller stage keeps the last size set above it). */
export function roleSize(spec: RoleSpec, step: TypeStep): number {
  if (step === 'base' || step === 'narrow') return spec.size[step] ?? spec.size.base;
  let size = spec.size.base;
  for (const s of HEIGHT_STEPS) {
    if (spec.size[s] !== undefined) size = spec.size[s] as number;
    if (s === step) break;
  }
  return size;
}

const declarations = (step: TypeStep) =>
  TYPE_ROLES.filter((r) => r.size[step] !== undefined).map((r) => `${cssName(r.role)}: ${r.size[step]}px;`).join(' ');

/**
 * CSS custom properties for every role. Defaults and the narrow step live on `.scn`; height steps are container
 * queries on the `.scn` stage, so they are set on its direct children (a container query cannot style the container).
 * A child's own value wins over the inherited narrow value — the same precedence the per-class rules had.
 */
export const canvasTypeCss = [
  `.scn { ${declarations('base')} }`,
  `@media (max-width: 900px) { .scn { ${declarations('narrow')} } }`,
  ...HEIGHT_STEPS.map((s) => `@container scn (max-height: ${s.slice(1)}px) { .scn > * { ${declarations(s)} } }`),
].join('\n');

export const TYPE_STEPS = STEP_ORDER;
