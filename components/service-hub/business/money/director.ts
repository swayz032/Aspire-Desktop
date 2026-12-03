/**
 * Money Creative Director (Magic Canvas money overhaul, 2026-12-02). The old Director picked a background seed and a
 * component per primitive; it could not reason about the STORY. This one decides, from the story and the owner's
 * question, which creative direction tells it best — and says why. Every direction is a validated composition recipe
 * built from approved rendering primitives (no generated code): same Aspire identity, different composition.
 *
 * Capabilities each direction declares (what the Director reasons over):
 *   narrative  — how it tells picture → problem → why → solution
 *   answers    — the owner questions it answers best
 *   fits       — the money situations it serves best
 *   imagery    — how the job's real photo is used (never decoration: identity, stage, or context for a cause)
 *   interaction— what the owner can do with it in Manual mode (or when interrupting Tim)
 *   motion     — its motion grammar (one continuous stage; ≤ 2 simple stages per beat)
 */
import type { MoneyStory, Situation } from './story';

export type DirectionId = 'keynote' | 'flow' | 'site' | 'scenario';
export type OwnerQuestion = 'overview' | 'where' | 'why' | 'what-to-do';

export type DirectionSpec = {
  id: DirectionId;
  label: string;
  narrative: string;
  composition: string;
  motion: string;
  imagery: string;
  interaction: string;
  answers: OwnerQuestion[];
  fits: Situation[];
  needsPhoto: boolean;
  minWidth: number;
};

export const MONEY_DIRECTIONS: readonly DirectionSpec[] = [
  {
    id: 'keynote', label: 'Keynote',
    narrative: 'Cinematic: the contract number itself splits into what it pays for, then your profit takes the stage.',
    composition: 'Typography-led, asymmetric; numbers are the actors; textured pillars on one baseline.',
    motion: 'Numbers split and travel to their pillars; pillars merge and grow; one figure rolls at a time.',
    imagery: 'The job photo opens the story full-bleed, then recedes; it returns only beside the cause.',
    interaction: 'Open any pillar to see how sure that number is; pick an option pillar to compare.',
    answers: ['overview', 'why'], fits: ['ahead', 'healthy', 'tight', 'below-target', 'losing', 'finished', 'finished-loss'],
    needsPhoto: false, minWidth: 720,
  },
  {
    id: 'flow', label: 'Money Flow',
    narrative: 'Spatial: the contract pours into what it pays for; a late delivery shows up upstream and its cost peels off your profit.',
    composition: 'A left-to-right flow across the whole stage; amounts sit where the money lands.',
    motion: 'Streams grow out of the contract; a new stream branches off when something changes.',
    imagery: 'The job photo is a small identity mark beside the job name.',
    interaction: 'Open any stream; switch between options and watch the streams re-route.',
    answers: ['where', 'why'], fits: ['losing', 'cost-pressure', 'at-risk', 'below-target', 'healthy', 'finished-loss'],
    needsPhoto: false, minWidth: 900,
  },
  {
    id: 'site', label: 'Job Site',
    narrative: 'Project-driven: the job site is the stage; your money stands like a building — paid at the base, profit as the roof.',
    composition: 'Full-bleed job photo with the money building standing on it; the week of work appears when timing matters.',
    motion: 'The building rises floor by floor; the camera moves to the roof; a week strip slides in for the cause.',
    imagery: 'The real job photo is the stage throughout, darker while numbers lead, brighter when the site is the point.',
    interaction: 'Open any floor; step through options and see when each delivery lands in the week.',
    answers: ['overview', 'why'], fits: ['ahead', 'healthy', 'tight', 'cost-pressure', 'at-risk'],
    needsPhoto: true, minWidth: 900,
  },
  {
    id: 'scenario', label: 'Scenario',
    narrative: 'Interactive: a profit dial against your minimum, and a map of every option by when it arrives and what you keep.',
    composition: 'Dial on the left, trade-off map on the right; the minimum is a line you can see every option against.',
    motion: 'The ring opens into its pieces, closes onto your profit, and the needle follows each option.',
    imagery: 'The job photo is a small identity mark; the late order arrives as an event card.',
    interaction: 'Pick any option on the map — the dial, the minimum and the trade-offs update together.',
    answers: ['what-to-do', 'why'], fits: ['cost-pressure', 'at-risk', 'tight', 'below-target'],
    needsPhoto: false, minWidth: 900,
  },
];

export const directionSpec = (id: DirectionId) => MONEY_DIRECTIONS.find((d) => d.id === id)!;

/** The question the story itself raises when Tim wasn't asked one. */
export function impliedQuestion(story: MoneyStory): OwnerQuestion {
  if (story.recommendation) return 'what-to-do';
  if (story.problem) return 'why';
  if (story.situation === 'losing' || story.situation === 'finished-loss' || story.situation === 'below-target') return 'where';
  return 'overview';
}

export type DirectionPick = { direction: DirectionId; question: OwnerQuestion; reasons: string[]; ranked: { id: DirectionId; score: number }[] };

/**
 * Picks the direction for this story: deterministic (the same story and question always get the same direction — the
 * owner never has to re-learn a picture at random). Variety comes from different questions and different situations.
 */
export function directMoney(story: MoneyStory, ctx: { question?: OwnerQuestion; viewportWidth: number; hasPhoto: boolean }): DirectionPick {
  const question = ctx.question ?? impliedQuestion(story);
  const ranked = MONEY_DIRECTIONS.map((d, order) => {
    let score = 0;
    if (d.answers[0] === question) score += 4; else if (d.answers.includes(question)) score += 2;
    if (d.fits.includes(story.situation)) score += 2;
    if (d.id === 'scenario' && story.options.length >= 2) score += 2;
    if (d.id === 'site' && (story.completed || story.progressPercent === null)) score -= 2; // nothing on site to stand on yet / any more
    if (d.needsPhoto && !ctx.hasPhoto) score -= 10;
    if (ctx.viewportWidth < d.minWidth) score -= 10;
    return { id: d.id, score: score - order * 0.01 };
  }).sort((a, b) => b.score - a.score);
  const pick = directionSpec(ranked[0].id);
  const reasons = [
    `Answers "${QUESTION_WORDS[question]}"${pick.answers[0] === question ? ' best' : ''}.`,
    ...(pick.fits.includes(story.situation) ? [`Suits a job that is ${SITUATION_WORDS[story.situation]}.`] : []),
    ...(pick.id === 'scenario' && story.options.length >= 2 ? [`There are ${story.options.length} real options to compare.`] : []),
  ];
  return { direction: pick.id, question, reasons, ranked: ranked.map((r) => ({ id: r.id, score: Math.round(r.score) })) };
}

const QUESTION_WORDS: Record<OwnerQuestion, string> = {
  overview: 'how is this job doing', where: 'where does my money go', why: 'why is my money changing', 'what-to-do': 'what should I do',
};
const SITUATION_WORDS: Record<Situation, string> = {
  ahead: 'well ahead of its minimum', healthy: 'healthy', tight: 'close to its minimum', 'below-target': 'below its minimum',
  'cost-pressure': 'facing an unexpected cost', 'at-risk': 'at risk of falling under its minimum', losing: 'losing money',
  finished: 'finished', 'finished-loss': 'finished at a loss',
};
export const questionWords = (q: OwnerQuestion) => QUESTION_WORDS[q];

// ── Story gate (fail closed) ──────────────────────────────────────────────────────────────────────────────────────

export type StoryViolation = { code: string; message: string };

/** A story plays only if its beats come from its data and every line is a whole sentence. */
export function checkMoneyStory(story: MoneyStory): { ok: boolean; violations: StoryViolation[] } {
  const v: StoryViolation[] = [];
  const has = (id: string) => story.beats.some((b) => b.id === id);
  const losing = story.profitCents <= 0 && !story.completed;
  if (!has('job') || (!losing && (!has('split') || !has('profit'))) || (losing && !has('control'))) v.push({ code: 'STORY_SPINE', message: 'Every money story starts with the job; a losing job shows what can still change, any other job where the money goes and the profit.' });
  if (has('recover') !== !!story.recovery) v.push({ code: 'STORY_RECOVER', message: 'Ways back appear only when there are recorded recovery options.' });
  if (has('problem') !== !!story.problem) v.push({ code: 'STORY_PROBLEM', message: 'A problem beat needs a real late order that makes a crew wait.' });
  if (story.problem && story.completed) v.push({ code: 'STORY_PROBLEM', message: 'A finished job has no problem to solve.' });
  const optionBeats = story.beats.filter((b) => b.chapter === 'option').length;
  if (optionBeats !== story.options.length || (optionBeats > 0 && optionBeats < 2)) v.push({ code: 'STORY_OPTIONS', message: 'Options appear only as a real, priced comparison of two or more.' });
  for (const o of story.options) {
    const s = o.split;
    if (s.spent + s.committed + s.remaining + s.idle + s.profit !== story.contractCents) v.push({ code: 'STORY_SUM', message: `${o.title} doesn't add up to the contract.` });
  }
  if (has('decide') !== (!!story.decision && !story.completed)) v.push({ code: 'STORY_DECIDE', message: 'A decision beat needs an option that really beats waiting, or a real way back.' });
  if (story.pieces.reduce((n, p) => n + (p.kind === 'profit' ? 0 : p.cents), 0) !== story.costCents) v.push({ code: 'STORY_SUM', message: "The cost pieces don't add up." });
  for (const b of story.beats) {
    for (const t of [b.line, b.support, b.caveat]) {
      if (t !== undefined && (!/[.!?]$/.test(t.trim()) || /[·•|]/.test(t))) v.push({ code: 'STORY_LINE', message: `"${t}" is not a whole sentence.` });
    }
  }
  return { ok: v.length === 0, violations: v };
}

/** Every "$12,345" in some rendered text that the story does NOT contain (a fabricated or stale amount). */
export function untracedAmounts(text: string, story: MoneyStory): string[] {
  const known = new Set(story.amounts.map((c) => Math.round(c / 100)));
  return [...text.matchAll(/\$([\d,]+)/g)].map((m) => m[1]).filter((n) => !known.has(Number(n.replace(/,/g, ''))));
}
