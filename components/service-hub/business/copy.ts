/**
 * Owner-facing wording — the ONE home for every sentence on the Service Hub business page and Tim's scenes
 * (founder, 2026-12-01). Job tabs, the Overview brief and Tim's composed scenes all build their words here, so the
 * voice stays one voice and two screens can never describe the same fact differently.
 *
 * The voice (kept by __tests__/screenCopy.test.ts and the founder-approved list __tests__/__copy__/screen-copy.approved.txt):
 *   1. Whole sentences only — every line has a who and a what. A two-line headline is ONE sentence that wraps,
 *      never two fragments ("Five people." / "Both reserved for this job." are banned shapes).
 *   2. Talk TO the owner: "you / your" for their money, orders, choices and deadlines; plain names (Crew C, Gulf
 *      Materials) stay plain — not every line starts with "Your".
 *   3. Never "I" or "we" on screen: the same screen shows when the owner browses without Tim, and "I booked…" would
 *      claim he did something he didn't. "I" belongs to Tim's spoken voice only.
 *   4. No robot lines: never read a data field aloud or tell the owner what they already know (what their crew does).
 *      Every line is news or a consequence. Test: would a foreman say it to the owner on the phone? If not, cut it.
 *   5. Unconfirmed facts say "would" / "could" / "if". Do the date maths for the owner ("a day after Crew C needs it").
 *   6. Sentences use full weekday names ("Friday, Dec 4"); short forms ("Fri, Dec 4") are for tags and timelines.
 *   7. Labels stay labels (tags, legend items, timeline dates, view names) — no made-up sentence under a list of things.
 * Numbers stay exact. Pure — no data access; callers pass in record values.
 */
import { LIMITS, type Provenance } from '@/lib/magicCanvas/composition';

// ── Numbers, money and dates ──────────────────────────────────────────────────────────────────────────────────────

/** Whole dollars with a true minus sign. */
export const usd = (cents: number) =>
  `${cents < 0 ? '−' : ''}${(Math.abs(cents) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}`;

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** "five" up to twelve, digits after. */
export const numberWord = (n: number) => (Number.isInteger(n) && n >= 0 && n < WORDS.length ? WORDS[n] : String(n));
export const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
/** "one person", "five people", "14 people". */
export const countOf = (n: number, one: string, many: string) => `${numberWord(n)} ${plural(n, one, many)}`;
/** "1 working day", "7 working days", "1.8 working days". */
export const workingDays = (n: number) => `${n} working ${Math.abs(n) === 1 ? 'day' : 'days'}`;
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Lower-case the first letter for use mid-sentence, unless the word is an acronym ("OSHA walk" stays). */
export const lowerFirst = (s: string) => (s.length > 1 && s[1] === s[1].toLowerCase() ? s.charAt(0).toLowerCase() + s.slice(1) : s);

const toDate = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
const fmt = (iso: string, tz: string, o: Intl.DateTimeFormatOptions) => {
  const d = toDate(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { timeZone: tz, ...o });
};
/** Sentences, first mention: "Friday, Dec 4". */
export const dayFull = (iso: string, tz: string) => fmt(iso, tz, { weekday: 'long', month: 'short', day: 'numeric' });
/** Sentences, later mentions: "Friday". */
export const weekdayName = (iso: string, tz: string) => fmt(iso, tz, { weekday: 'long' });
/** Tags (labels): "Fri, Dec 4". */
export const dayTag = (iso: string, tz: string) => fmt(iso, tz, { weekday: 'short', month: 'short', day: 'numeric' });
/** Timeline dates (labels): "Dec 4". */
export const dateLabel = (iso: string, tz: string) => fmt(iso, tz, { month: 'short', day: 'numeric' });
/** The calendar date in the business's time zone ("2026-12-04"). */
export const ymdIn = (iso: string, tz: string) => {
  const d = toDate(iso);
  return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : d.toLocaleDateString('en-CA', { timeZone: tz });
};
/** Whole calendar days from `a` to `b`, in the business's time zone. */
export const daysBetween = (a: string, b: string, tz: string) =>
  Math.round((Date.parse(`${ymdIn(b, tz)}T12:00:00Z`) - Date.parse(`${ymdIn(a, tz)}T12:00:00Z`)) / 86_400_000);
/** "a day" / "two days". */
const dayGap = (n: number) => (n === 1 ? 'a day' : `${numberWord(n)} days`);

// ── Names ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** "200 West Park Avenue, Tallahassee, FL 32301, USA" → "200 West Park Avenue" (the street, so the type line stays one quiet line). */
export const placeLine = (address: string) => address.split(',')[0].trim();
/** "Crew C · Warehouse" → "Crew C" (the name an owner says out loud). */
export const crewShort = (name: string) => name.split('·')[0].trim();
export const plainSupplier = (name: string) => name.replace(/\s*\(demo\)\s*$/i, '');
/** "Specified roofing membrane package" → "Roofing membrane". */
export const materialName = (m: string) => cap(m.replace(/^specified\s+/i, '').replace(/\s+package$/i, '').trim());
/** Short enough for a headline or a timeline label: "Roofing membrane" → "Membrane" (a compound name stays whole). */
export const materialShort = (m: string) => {
  const s = materialName(m);
  return cap(s.length <= 12 || / and /.test(s) ? s : s.split(' ').slice(-1)[0]);
};
/** "Shingles and underlayment" / "Insulation boards" take "are"; "Roofing membrane" takes "is". */
export const isPlural = (material: string) => { const s = materialName(material); return / and /i.test(s) || /[^s]s$/i.test(s); };
/** The verb form that agrees with a material: agree(m, 'comes', 'come'). */
export const agree = (material: string, one: string, many: string) => (isPlural(material) ? many : one);
/** ["Membrane welder", "Scissor lift rental"] → "Membrane welder and scissor lift rental"; names keep their capitals. */
export const joinAnd = (items: readonly string[], names = false) => {
  const xs = items.map((x, i) => (i === 0 || names ? x : lowerFirst(x)));
  return xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
};
/** "Gulf Materials'" / "Crew C's". */
export const possessive = (name: string) => (/s$/i.test(name) ? `${name}'` : `${name}'s`);
/** "they're" / "both of them are" / "all five of them are". */
const theyAre = (n: number) => (n === 1 ? "they're" : n === 2 ? 'both of them are' : `all ${numberWord(n)} of them are`);
/** "them" / "both of them" / "all five of them". */
const allOfThem = (n: number) => (n === 1 ? 'them' : n === 2 ? 'both of them' : `all ${numberWord(n)} of them`);

/**
 * One sentence → the headline's lines: the whole sentence, wrapped at a word to fit the stage (gate limit), breaking
 * after a dash or comma when that keeps the lines even. Never two fragments, never a line that starts with a dash.
 */
export function wrapHeadline(sentence: string, max: number = LIMITS.headlineChars): string[] {
  if (sentence.length <= max) return [sentence];
  let best: { lines: string[]; score: number } | null = null;
  for (let i = sentence.indexOf(' '); i > 0; i = sentence.indexOf(' ', i + 1)) {
    const a = sentence.slice(0, i);
    const b = sentence.slice(i + 1);
    if (a.length > max || b.length > max || b.startsWith('—')) continue;
    // Never split a date ("Friday, / Dec 4") or leave one word alone; prefer breaking after a dash or comma.
    const splitsDate = /(day|Mon|Tue|Wed|Thu|Fri|Sat|Sun),$/.test(a) || /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d/.test(b);
    const score = Math.abs(a.length - b.length) - (/[—,]$/.test(a) ? 20 : 0) + (splitsDate ? 100 : 0) + (b.split(' ').length < 2 ? 100 : 0);
    if (!best || score < best.score) best = { lines: [a, b], score };
  }
  return best ? best.lines : [sentence];
}

/**
 * For rendering only: keep a date together ("Friday, Dec 4") and never start a line with a dash, so a sentence can
 * wrap anywhere the column needs without reading as cut off. (The words themselves are unchanged.)
 */
export const keepTogether = (text: string) => text
  .replace(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun), (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2})\b/g, '$1,\u00a0$2\u00a0$3')
  .replace(/ —/g, '\u00a0—');

/** A deadline named as a clause ("Crew starts on site") rather than a thing ("Final inspection"). */
const isClause = (name: string) => /\b(starts?|begins?|ends?|opens?|closes?|finish(es)?|arrives?)\b/i.test(name);
/** A deadline as a sentence: "Your final inspection is Friday, Dec 4." / "Your crew starts on site Monday, Dec 7." */
export function deadlineSentence(name: string, dateIso: string, tz: string): string {
  const n = lowerFirst(name.trim());
  return isClause(n) ? `Your ${n} ${dayFull(dateIso, tz)}.` : `Your ${n} is ${dayFull(dateIso, tz)}.`;
}
/** "your final inspection" — or "this date" when the deadline's name is a clause ("crew starts on site"). */
const deadlineRef = (name: string) => (isClause(name) ? 'this date' : `your ${lowerFirst(name)}`);

// ── Plain-English guard (jargon) ──────────────────────────────────────────────────────────────────────────────────

/** Words an owner should never have to decode. Each entry: pattern + the name reported by `findJargon`. */
export const BANNED_TERMS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bidle\b/i, 'idle'],
  [/\bmobiliz/i, 'mobilization'],
  [/\bmargins?\b/i, 'margin'],
  [/\bprofit floor\b|\byour floor\b/i, 'profit floor'],
  [/\bforecasts?\b/i, 'forecast'],
  [/\bretrofit/i, 'retrofit'],
  [/\bETAs?\b/, 'ETA'],
  [/\bspecs?\b|\bspecification\b/i, 'spec'],
  [/\bEAC\b/, 'EAC'],
  [/\bcommitments?\b|\bcommitted\b/i, 'commitments'],
  [/\bramp-up\b/i, 'ramp-up'],
  [/\bdependenc/i, 'dependency'],
  [/\boverhead\b/i, 'overhead'],
  [/\bsynthetic\b/i, 'synthetic'],
  [/\bwhat-if\b/i, 'what-if'],
  [/\bdecision preview\b/i, 'decision preview'],
  [/\bprojected\b/i, 'projected'],
  [/\bhypothetical\b/i, 'hypothetical'],
  [/\bunconfirmed\b/i, 'unconfirmed'],
  [/\breassign/i, 'reassign'],
  [/\bmilestones?\b/i, 'milestone'],
  [/\bshifts? at risk\b|\bat-risk shifts?\b/i, 'shift at risk'],
  [/\bon file\b/i, 'on file'],
  [/\b[EQOSPCV]-\d{2}\b/, 'record code'],
  [/→/, 'arrow shorthand'],
];

/** The banned terms present in `text` (empty = plain English). */
export function findJargon(text: string): string[] {
  return BANNED_TERMS.filter(([re]) => re.test(text)).map(([, name]) => name);
}

// ── Sentence-shape guard (cut-off and robot shapes) ───────────────────────────────────────────────────────────────

/** What a line on screen is: a sentence the owner reads, a title (a name), or a label (tag, legend, date). */
export type CopyKind = 'sentence' | 'title' | 'label';

/** Openings that leave out who is doing what ("Waits on the membrane…", "Shows who's scheduled…"). */
const NO_SUBJECT = /^(Waits?|Shows?|Showing|Assigned|Planned|Arrived|Arrives|Reserved|Both reserved|All reserved|Could|Was due|Now due|Due|Based on|Just a|An estimate|Delivered|Scheduled|Under way|Needs|Waiting|Ordered|Not yet|Instead of|Down from|Up from|Extra while|More than|Less than|Here is|Here's)\b/;
const HAS_VERB = /\b(is|are|was|were|be|been|has|have|had|can|could|would|will|did|does|do|says?|goes|comes?|made|make|pay|keeps?|lists?|changes|happens|moves|works|stays|holds|needs|starts|arrives|shows)\b|n['’]t\b|['’](s|re|ll|d|ve)\b/i;
const ONE_MANY = /\b(?:1|one|One) (?:people|workers|days|updates|records|prices|hours|crews|quotes|orders)\b|\b1 working days\b/;
const MANY_ONE = /\b(?:[02-9]|[1-9]\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten) (?:person|worker|update|record|price|hour|quote|order)\b(?![-'’])|\b(?:[02-9]|[1-9]\d+) working day\b/;

/** The voice rules a line breaks (empty = fine). Screen-level rules (repeats, "Your" count) live in the tests. */
export function copyProblems(text: string, kind: CopyKind): string[] {
  const out = findJargon(text).map((j) => `jargon: ${j}`);
  if (/\bI\b|\bI['’](m|ve|ll|d)\b/.test(text) || /\b(we|we['’](ll|re|ve|d)|our|ours)\b/i.test(text)) out.push('speaks as "I" or "we"');
  if (/…|\.\.\./.test(text)) out.push('cut off with "…"');
  if (ONE_MANY.test(text) || MANY_ONE.test(text)) out.push('one/many grammar');
  if (kind !== 'label' && /\s·\s/.test(text)) out.push('a list joined with "·"');
  if (kind !== 'sentence') return out;
  if (!/[.!?]$/.test(text.trim())) out.push('does not end like a sentence');
  if (/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun),/.test(text)) out.push('short weekday inside a sentence');
  for (const s of text.split(/(?<=[.!?])\s+(?=[A-Z$“"(0-9])/)) {
    if (!/^[A-Z“"(]/.test(s)) out.push(`starts without a subject: "${s}"`);
    else if (s.split(/\s+/).length < 3) out.push(`too short to be a sentence: "${s}"`);
    else if (NO_SUBJECT.test(s)) out.push(`leaves out who: "${s}"`);
    else if (/^(No|Nothing)\b/.test(s) && !HAS_VERB.test(s)) out.push(`no verb: "${s}"`);
  }
  return out;
}

/** Provenance is an internal code value (the quality gate keys on it); owners see these words. */
export const PROVENANCE_LABEL: Record<Provenance, string> = {
  'Current plan': "Today's plan",
  'What-if': 'Preview',
  'Reported plan': 'From the schedule',
  'Synthetic research': 'Practice research',
  'On file': '',
};

// ── Money ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Money labels (legend items, view names). */
export const MONEY = {
  spentSoFar: 'Spent so far',
  spent: 'Spent',
  alreadyOrdered: 'Agreed, not paid yet',
  stillToSpend: 'Still to spend',
  crewWaiting: 'Crew paid to wait',
  yourProfit: 'Your profit',
  profitShare: 'is your profit',
  profitShareDone: 'was your profit',
} as const;

export type MoneyStep = 'baseline' | 'delay' | 'switch';
type MoneyFacts = {
  step: MoneyStep;
  completed: boolean;
  profitCents: number;
  contractCents: number;
  /** The other supplier's plain name (switch). */
  supplier: string;
  /** The late material in plain words, lower case ("roofing membrane"); null when nothing is late. */
  material: string | null;
  /** The work day the crew would wait on, if there is a late delivery. */
  waitDayIso?: string | null;
  tz?: string;
};

export const moneyCopy = {
  eyebrow: (step: MoneyStep) => (step === 'delay' ? 'Money · if you wait' : step === 'switch' ? 'Money · if you switch' : 'Money on this job'),
  /** One sentence with the amount inside it (drawn large): "You should make $11,000 on this job." */
  headline({ step, completed, profitCents: p, supplier }: MoneyFacts): string {
    if (p < 0) {
      return completed ? `You lost ${usd(-p)} on this job.` : step === 'delay' ? `If you wait for the delivery, you'd lose ${usd(-p)}.`
        : step === 'switch' ? `If you switch to ${supplier}, you'd lose ${usd(-p)}.` : `This job is set to lose ${usd(-p)}.`;
    }
    if (p === 0) return completed ? 'This job broke even.' : 'This job is set to break even.';
    return completed ? `You made ${usd(p)} on this job.` : step === 'delay' ? `If you wait for the delivery, you'd make ${usd(p)}.`
      : step === 'switch' ? `If you switch to ${supplier}, you'd make ${usd(p)}.` : `You should make ${usd(p)} on this job.`;
  },
  /** What the amount means. Today's plan also says what the known risk would do to it (fix #2, 2026-12-01). */
  note(f: MoneyFacts & { waitCents: number; extraCents: number; idleAfterSwitchCents: number; waitProfitCents: number | null }): string {
    if (f.step === 'delay') return f.waitCents > 0 ? `That's ${usd(f.waitCents)} less, because you'd still pay your crew while they wait.` : "Waiting doesn't change what you make.";
    if (f.step === 'switch') {
      const price = f.extraCents > 0 ? `You'd pay ${usd(f.extraCents)} more` : f.extraCents < 0 ? `You'd pay ${usd(-f.extraCents)} less` : "You'd pay the same";
      if (f.idleAfterSwitchCents > 0) return `${price}, and you'd still pay your crew ${usd(f.idleAfterSwitchCents)} to wait.`;
      return `${price}, ${f.extraCents > 0 ? 'but' : 'and'} your crew would keep working.`;
    }
    const base = f.profitCents < 0 ? (f.completed ? `The costs on this job added up to more than the ${usd(f.contractCents)} it paid.` : `The costs on this job add up to more than the ${usd(f.contractCents)} it pays.`)
      : f.profitCents === 0 ? `The costs on this job use up the whole ${usd(f.contractCents)}.`
        : f.completed ? `That's what was left of the ${usd(f.contractCents)} after this job's costs.`
          : `That's what's left of the ${usd(f.contractCents)} after this job's costs.`;
    if (f.completed || f.material === null || f.waitProfitCents === null || f.waitProfitCents >= f.profitCents) return base;
    const after = f.waitProfitCents >= 0 ? `that drops to ${usd(f.waitProfitCents)}` : `that turns into a ${usd(-f.waitProfitCents)} loss`;
    return `${base} If the late ${f.material} ${agree(f.material, 'leaves', 'leave')} your crew waiting, ${after}.`;
  },
  /** Against the least the owner wanted to make on this job. */
  floor({ step, completed, profitCents, floorCents }: { step: MoneyStep; completed: boolean; profitCents: number; floorCents: number | null }): { text: string; highlight?: string } | undefined {
    if (floorCents === null) return undefined;
    const lead = `The least you wanted to make was ${usd(floorCents)}`;
    const diff = profitCents - floorCents;
    if (diff === 0) return { text: `${lead}, and that's exactly what ${completed ? 'you made' : step === 'baseline' ? "you're set to make" : "you'd make"}.` };
    const highlight = `${usd(Math.abs(diff))} ${diff > 0 ? 'ahead' : 'short'}`;
    const who = completed ? (diff > 0 ? 'you came out' : 'you came up') : step === 'baseline' ? "you're" : step === 'delay' && diff > 0 ? "you'd still be" : "you'd be";
    return { text: `${lead}, so ${who} ${highlight}.`, highlight };
  },
  caveat(f: MoneyFacts): string {
    const { step, profitCents, supplier, material } = f;
    if (step === 'delay') return `This assumes your crew has no other work they could do ${f.waitDayIso && f.tz ? `on ${weekdayName(f.waitDayIso, f.tz)}` : 'that day'}.`;
    if (step === 'switch') return switchConditions(supplier, material ?? 'material');
    return profitCents > 0 ? `Office costs and taxes still come out of that ${usd(profitCents)}.` : "Office costs and taxes aren't counted here — they come on top.";
  },
  caption: (contractCents: number) => `Where the ${usd(contractCents)} goes`,
  /** A late order whose cost isn't priced: said, not hidden. */
  otherLate: (material: string) => `Your ${lowerFirst(materialName(material))} ${agree(material, 'is', 'are')} running late too, and what that costs you isn't counted here yet.`,
  /**
   * Each ring slice as a sentence with its amount in it (founder, 2026-12-01: bare labels like "Ordered, not paid yet"
   * are "words that don't tell what's going on"). The four baseline sentences add up to the job's price.
   */
  slice(kind: 'spent' | 'committed' | 'remaining' | 'idle' | 'premium' | 'profit', cents: number, p: { step: MoneyStep; completed: boolean; supplier: string; material: string | null }): string {
    const a = usd(cents);
    switch (kind) {
      case 'spent': return p.completed ? `You spent ${a} on this job.` : `You've already spent ${a} on this job.`;
      case 'committed': return `You've agreed to pay ${a} more but haven't paid it yet.`;
      case 'remaining': return `You expect to spend ${a} more to finish the job.`;
      case 'idle': return `You'd pay your crew ${a} to wait.`;
      case 'premium': return `You'd pay ${p.supplier} ${a} more for the ${p.material ?? 'material'} than your first order costs.`;
      default: return p.completed ? `That left you ${a} — your profit.` : p.step === 'baseline' ? `That leaves you ${a} — your profit.` : `That would leave you ${a} — your profit.`;
    }
  },
  extraFor: (supplier: string) => `Extra for ${supplier}`,
  noBudget: "You haven't set up a budget for this job yet.",
  incomplete: "This job's budget isn't complete yet.",
} as const;

/**
 * Money story (Magic Canvas money directions, 2026-12-02): the lines Tim's money story needs that the Money scene,
 * Materials and Crew wording doesn't already have. Every other line in the story is moneyCopy / materialsCopy /
 * crewCopy / scheduleCopy, so Tim, the job tabs and the story always say the same thing the same way.
 */
export const moneyStoryCopy = {
  /** Beat 1 — what the job is worth and what the owner should make. */
  worth(p: { contractCents: number; profitCents: number; completed: boolean }): string {
    const pays = p.completed ? `This job paid you ${usd(p.contractCents)}` : `This job pays you ${usd(p.contractCents)}`;
    if (p.profitCents < 0) return p.completed ? `${pays}, but you lost ${usd(-p.profitCents)} on it.` : `${pays}, but it's set to lose ${usd(-p.profitCents)}.`;
    if (p.profitCents === 0) return p.completed ? `${pays}, and it broke even.` : `${pays}, and it's set to break even.`;
    return p.completed ? `${pays}, and you made ${usd(p.profitCents)} of it.` : `${pays}, and you should make ${usd(p.profitCents)} of it.`;
  },
  progress(p: { lifecycle: string; percent: number | null }): string {
    if (p.lifecycle === 'completed') return 'This job is finished.';
    if (p.lifecycle === 'upcoming' || p.percent === null) return "This job hasn't started yet.";
    return `Your crew reports this job is ${p.percent}% done.`;
  },
  /** Beat 2 — where the money goes. */
  costs(p: { costCents: number; contractCents: number; completed: boolean }): string {
    if (p.costCents > p.contractCents) return p.completed ? `This job's costs came to ${usd(p.costCents)}, more than the ${usd(p.contractCents)} it paid.` : `This job's costs add up to ${usd(p.costCents)}, more than the ${usd(p.contractCents)} it pays.`;
    return p.completed ? `This job's costs took ${usd(p.costCents)} of the ${usd(p.contractCents)}.` : `This job's costs take ${usd(p.costCents)} of the ${usd(p.contractCents)}.`;
  },
  /** What each kind of money is, when the owner opens it (how sure the number is). */
  basis: {
    spent: 'These are costs already recorded on this job.',
    committed: "These are orders and agreements you've made but haven't paid yet.",
    remaining: "This is your estimate of what's still left to buy and pay for. It can change.",
    profit: "This is what's left after the job's own costs. Office costs and taxes aren't taken out.",
  },
  budgetAsOf: (iso: string, tz: string) => `Your budget was last updated ${dayFull(iso, tz)}.`,
  /** Beat 4 — the late order's record, as the owner can check it. */
  recordAsOf: (iso: string, tz: string) => `From the update on ${dayFull(iso, tz)}.`,
  /** Beat 6 — the next step is checking, because the quote isn't confirmed (scenario recommendation). */
  checkWith: (supplier: string) => `Ask Tim to check with ${supplier}`,
  keepOrder: 'Keep my order',
  askTim: 'Ask Tim about this',
  notConfirmed: (supplier: string) => `${supplier} hasn't confirmed the price, the stock or the right material yet.`,
  /** The gain against waiting, said as a whole sentence. */
  better: (cents: number, supplier: string) => `Switching to ${supplier} leaves you ${usd(cents)} more than waiting.`,
  /** What the number in the middle of the Scenario dial is. */
  dial: {
    pays: (completed: boolean) => (completed ? 'What this job paid' : 'What this job pays'),
    crewWaits: 'If the crew waits',
    wait: 'If you wait',
    switchTo: (supplier: string) => `If you switch to ${supplier}`,
  },
  labOnly: 'Nothing is sent from the lab. In the app, Tim asks you to confirm before anything changes.',
  sample: 'Sample data',
  chapters: {
    job: 'The job', split: 'Where it goes', profit: 'Your profit', problem: 'What changed', option: 'Your options', decide: 'Decide',
    drift: 'Since you signed', control: 'What you control', recover: 'Ways back', watch: "What's left", answer: 'Your question',
  },
  // ── Money canvas (unified Creative Director, 2026-12-02) ──
  category: { materials: 'materials', labor: 'labor', equipment: 'equipment', subcontract: 'subcontractors' },
  categoryTitle: { materials: 'Materials', labor: 'Labor', equipment: 'Equipment', subcontract: 'Subcontractors' },
  margin: (percent: number, contractCents: number) => `That's ${percent}% of the ${usd(contractCents)} it pays.`,
  atRisk: (material: string, costCents: number) => `Your late ${material} could take ${usd(costCents)} of that.`,
  signedDiff: (diffCents: number) => (diffCents >= 0 ? `That's ${usd(diffCents)} more than you expected when you signed.` : `That's ${usd(-diffCents)} less than you expected when you signed.`),
  watch: (remainingCents: number, topLabel: string, topCents: number) => `You still expect to spend ${usd(remainingCents)} on this job, and ${usd(topCents)} of it is ${topLabel}.`,
  watchSupport: "That's the part of the cost you can still control.",
  driftLine: (signedProfitCents: number) => (signedProfitCents >= 0 ? `When you signed, you expected to make ${usd(signedProfitCents)} on this job.` : `When you signed, you expected to lose ${usd(-signedProfitCents)} on this job.`),
  driftSupport: (n: number, cents: number) => `${cap(numberWord(n))} ${n === 1 ? 'change' : 'changes'} since then added ${usd(cents)} to its cost.`,
  controlLine: (lockedCents: number) => `${usd(lockedCents)} of the cost is already paid or agreed, so it's mostly locked in.`,
  controlSupport: (remainingCents: number) => `${usd(remainingCents)} is still to spend. That's the part you can still control.`,
  recoverLine: (n: number, profitIfAllCents: number) => (profitIfAllCents >= 0 ? `If all ${numberWord(n)} of these work out, you'd make ${usd(profitIfAllCents)}.` : `Even if all ${numberWord(n)} of these work out, you'd still lose ${usd(-profitIfAllCents)}.`),
  recoverWithout: (profitCents: number) => (profitCents >= 0 ? `Without your customer's OK, you'd make ${usd(profitCents)}.` : `Without your customer's OK, you'd still lose ${usd(-profitCents)}.`),
  recoverFloor: (floorCents: number) => `That's still less than the ${usd(floorCents)} you wanted to make.`,
  needs: { customer: 'Needs your customer to agree', supplier: 'Needs your supplier to confirm', you: 'Up to you' },
  recoverDecideLine: (profitAfterCents: number) => (profitAfterCents >= 0 ? `If your customer agrees to the change order, you'd make ${usd(profitAfterCents)} on this job.` : `If your customer agrees to the change order, your loss would drop to ${usd(-profitAfterCents)}.`),
  draftChangeOrder: 'Ask Tim to draft the change order',
  notNow: 'Not now',
  customerNotAgreed: "Your customer hasn't agreed to it yet.",
  answerLine: (label: string, actualCents: number, committedCents: number) => (committedCents > 0 ? `You've spent ${usd(actualCents)} on ${label} so far, and agreed to ${usd(committedCents)} more.` : `You've spent ${usd(actualCents)} on ${label} so far.`),
  answerTop: (label: string, cents: number) => `The biggest part is ${lowerFirst(label)}, at ${usd(cents)}.`,
  answerLeft: (label: string, remainingCents: number) => (remainingCents > 0 ? `You expect to spend ${usd(remainingCents)} more on ${label}.` : `There's nothing left to spend on ${label}.`),
  arrival: (arrivesIso: string, needIso: string, crew: string | null, tz: string) => {
    const gap = daysBetween(needIso, arrivesIso, tz);
    const who = crew ?? 'your crew';
    return gap > 0 ? `It arrives ${dayFull(arrivesIso, tz)}, ${dayGap(gap)} after ${who} needs it.`
      : gap < 0 ? `It arrives ${dayFull(arrivesIso, tz)}, ${dayGap(-gap)} before ${who} needs it.`
        : `It arrives ${dayFull(arrivesIso, tz)}, the day ${who} needs it.`;
  },
  crewWaits: (days: number) => (days <= 0 ? 'Your crew keeps working.' : `Your crew waits ${numberWord(days)} working ${days === 1 ? 'day' : 'days'}.`),
  vsMinimum: (diffCents: number) => (diffCents >= 0 ? `You'd be ${usd(diffCents)} above your minimum.` : `You'd be ${usd(-diffCents)} below your minimum.`),
  notConfirmedBadge: 'Not confirmed yet',
  yourOrderBadge: 'Your current order',
  /** Small labels on the canvas figures and ruler ticks (beside an amount, never alone). */
  worthLabel: (profitCents: number, completed: boolean) => (completed ? (profitCents < 0 ? 'You lost' : 'You made') : profitCents < 0 ? 'Set to lose' : 'You should make'),
  tickMinimum: 'your minimum',
  tickSigned: 'when you signed',
  atRiskTag: (amount: string) => `${amount} at risk`,
  leftTag: (amount: string) => `${amount} left`,
  stillToSpend: 'still to spend',
  lockedIn: 'Locked in',
  yoursToControl: 'Yours to control',
  breakEven: 'Break even',
  now: 'Now',
  whenSigned: 'When you signed',
  paysTag: (amount: string) => `What it pays: ${amount}`,
  overTag: (amount: string) => `${amount} more than it pays`,
  ifAllTag: 'If they all work out',
  backToStory: 'Back to the story',
  /** Tim sync — status vocabulary (Portal One Tim spec §10). Sample mode always says nothing real happened. */
  switchChecks: (supplier: string) => [`Ask ${supplier} for a firm price`, 'Check they have the right material in stock', 'Confirm the delivery date', 'Check your first order can be cancelled for free'],
  recoverSteps: ['Draft the change order for the decking', 'Attach the inspection record', 'Bring the draft back to you to review'],
  status: {
    pending: 'Tim is waiting for your decision.',
    approvedSwitch: (supplier: string, sample: boolean) => (sample ? `You've approved the check in the demo. ${supplier} hasn't been contacted.` : `You've approved the check. Tim is asking ${supplier} now.`),
    approvedRecover: (sample: boolean) => (sample ? "You've approved drafting the change order in the demo. Nothing has been sent to your customer." : "You've approved drafting the change order. Tim will bring it back to you before anything is sent."),
    keptOrder: 'You kept your order. Tim will keep an eye on the delivery.',
    declined: "You've said no to this one for now. Tim will keep watching the job.",
    deferred: (day: string | null) => (day ? `You've put this off for now. Tim will bring it back before ${day}.` : "You've put this off for now. Tim will bring it back."),
    waitingFor: (supplier: string | null) => (supplier ? `Waiting for ${supplier} to confirm. Nothing changes until they do and you say so.` : 'Waiting for your review. Nothing is sent until you say so.'),
  },
  approve: 'Yes, do it',
  changeAnswer: 'Change my answer',
  followUpTitle: (sample: boolean) => (sample ? 'What Tim is doing (demo)' : 'What Tim is doing'),
} as const;

export const switchConditions = (supplier: string, material = 'material') =>
  `This only works if ${possessive(supplier)} price holds, they have the right ${material} in stock, and you can cancel your first order for free.`;

export const missingBudget = (asks: string[]) => `There's no total to show until it is.${asks.length ? ` ${asks[0]}` : ''}`;

const dayPhrase = (hours: number) => (hours === 8 ? 'a day' : `${hours} ${plural(hours, 'hour', 'hours')}`);
const versusMinimum = (profit: number, minimum: number | null) =>
  minimum === null ? '' : profit >= minimum ? `, ${usd(profit - minimum)} above your minimum` : `, ${usd(minimum - profit)} below your minimum`;

/** Tim's spoken briefing (he may say "we"): "If the delay holds, we'll have 5 people getting paid to wait for a day…" */
export function delaySentence(p: { workers: number; hours: number; waitCents: number; profitAfterCents: number; minimumCents: number | null }): string {
  const after = p.profitAfterCents >= 0
    ? `which still leaves ${usd(p.profitAfterCents)} profit${versusMinimum(p.profitAfterCents, p.minimumCents)}`
    : `which turns this job into a ${usd(-p.profitAfterCents)} loss`;
  return `If the delay holds, we'll have ${p.workers} ${plural(p.workers, 'person', 'people')} getting paid to wait for ${dayPhrase(p.hours)}. That's ${usd(p.waitCents)}, ${after}.`;
}

/** "If you switch to Gulf Materials, it costs $230 more, but you keep about $1,570 more profit ($29,770 in total)." */
export function switchSentence(p: { supplier: string; extraCents: number; profitAfterCents: number; gainCents: number }): string {
  return p.gainCents > 0
    ? `If you switch to ${p.supplier}, it costs ${usd(p.extraCents)} more, but you keep about ${usd(p.gainCents)} more profit (${usd(p.profitAfterCents)} in total).`
    : `If you switch to ${p.supplier}, it costs ${usd(p.extraCents)} more and doesn't save money on this job.`;
}

// ── Schedule ──────────────────────────────────────────────────────────────────────────────────────────────────────

export const scheduleCopy = {
  delayEyebrow: 'A late delivery is holding up work',
  /** "Your late roofing membrane puts Thursday's work at risk." */
  delayHeadline: (material: string, shiftStart: string, tz: string) => `Your delayed ${lowerFirst(materialName(material))} ${agree(material, 'puts', 'put')} the work on ${dayFull(shiftStart, tz)} at risk.`,
  /** "If Crew C can't work, you still pay $1,800 — that's five people for 8 hours at $45 an hour." (maths on screen, VD-09 D16) */
  delayCost: (p: { crew: string | null; workers: number; hours: number; days: number; rateCents: number; costCents: number }) => {
    const time = p.days > 1 ? `${numberWord(p.days)} working days of ${p.hours} ${plural(p.hours, 'hour', 'hours')}` : `${p.hours} ${plural(p.hours, 'hour', 'hours')}`;
    const text = `If ${p.crew ?? 'the crew'} can't work, you still pay ${usd(p.costCents)} — that's ${countOf(p.workers, 'person', 'people')} for ${time} at ${usd(p.rateCents)} an hour.`;
    return { text, highlight: usd(p.costCents) };
  },
  /** The deadline, with the gap counted for the owner — no reassurance the data doesn't prove (review, 2026-12-01). */
  delayDeadline: (p: { sameWork: boolean; deadlineIso: string; arrivesIso: string; material: string; tz: string }) => {
    const gap = daysBetween(p.arrivesIso, p.deadlineIso, p.tz);
    const which = p.sameWork ? 'deadline for this work' : 'next deadline';
    return gap > 0
      ? `Your ${which} is ${dayFull(p.deadlineIso, p.tz)}, ${dayGap(gap)} after the ${lowerFirst(materialShort(p.material))} ${agree(p.material, 'arrives', 'arrive')}.`
      : `This could push back your ${dayFull(p.deadlineIso, p.tz)} deadline.`;
  },
  /** Another late order on the same job: named, with the work that waits on it (if the schedule says). */
  otherLate: (material: string, waits: { task: string; startIso: string } | null, tz: string) => {
    const m = lowerFirst(materialName(material));
    return waits
      ? `Your ${m} ${agree(material, 'is', 'are')} running late too, and ${lowerFirst(waits.task)} on ${dayFull(waits.startIso, tz)} needs ${agree(material, 'it', 'them')}.`
      : `Your ${m} ${agree(material, 'is', 'are')} running late too, but nothing on the schedule waits on ${agree(material, 'it', 'them')} yet.`;
  },
  wasDue: (material: string) => `${materialShort(material)} was due`,
  arrives: (material: string) => `${materialShort(material)} arrives`,
  workDay: (crew: string | null) => (crew ? `${crew}'s work day` : 'Work day'),
  originalDate: 'Original date',
  atRisk: 'At risk',
  newDate: 'New date',
  deadline: 'Deadline',
  noCrewYet: 'No crew yet',
  eyebrow: (late: boolean) => (late ? 'A deadline is slipping' : 'Next deadline'),
  headline: (name: string, dateIso: string, tz: string, late: boolean) => (late ? `Your ${dayFull(dateIso, tz)} deadline has slipped.` : deadlineSentence(name, dateIso, tz)),
  /** Work with nobody on it leads, instead of a deadline that names a crew that doesn't exist yet. */
  unassigned: (task: string, startIso: string, tz: string) => `${cap(lowerFirst(task))} is ${dayFull(startIso, tz)}, and you haven't put a crew on it yet.`,
  /** The one line under the deadline: slip, slack or the gap that matters most. */
  context(p: { name: string; dateIso: string; slack: number; prevTask: string | null; nothingOrdered: boolean; workEndsIso: string | null; pending: { material: string; arrivesIso: string } | null; tz: string }): { text: string; highlight?: string } {
    if (p.slack < 0) {
      const behind = workingDays(-p.slack);
      const when = p.workEndsIso ? (isClause(p.name) ? `, and the work now runs to ${dayFull(p.workEndsIso, p.tz)}` : `, so ${deadlineRef(p.name)} now comes ${dayFull(p.workEndsIso, p.tz)}`) : '';
      return { text: `You're ${behind} behind${when}.`, highlight: behind };
    }
    // An order still on its way is the thing that can eat the spare days — say when it lands against the deadline.
    if (p.pending) {
      const gap = daysBetween(p.pending.arrivesIso, p.dateIso, p.tz);
      const m = lowerFirst(materialName(p.pending.material));
      const arrive = agree(p.pending.material, 'arrives', 'arrive');
      return { text: gap > 0 ? `Your ${m} ${arrive} ${dayFull(p.pending.arrivesIso, p.tz)}, ${dayGap(gap)} before your ${dayFull(p.dateIso, p.tz)} deadline.` : `Your ${m} ${arrive} ${dayFull(p.pending.arrivesIso, p.tz)}, after your ${dayFull(p.dateIso, p.tz)} deadline.` };
    }
    if (p.slack === 0) {
      return { text: p.prevTask ? `There's no room to spare — if ${lowerFirst(p.prevTask)} runs late, ${deadlineRef(p.name)} moves too.` : "There's no room to spare — if anything slips, this date moves." };
    }
    const spare = workingDays(p.slack);
    return p.nothingOrdered
      ? { text: `You have ${spare} to spare, but you haven't ordered any materials for this job yet.`, highlight: spare }
      : { text: `You have ${spare} to spare if something slips.`, highlight: spare };
  },
  nothing: "You haven't scheduled any work on this job yet.",
  noDeadline: "You haven't set a deadline for this job yet.",
} as const;

// ── Crew ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export const crewCopy = {
  /** "Your membrane now comes Friday, Dec 4 — a day after Crew C needs it." Same sentence on Overview and Crew. */
  lateHeadline(p: { material: string; arrivesIso: string; needIso: string; crew: string | null; tz: string }): string {
    const gap = daysBetween(p.needIso, p.arrivesIso, p.tz);
    const thing = lowerFirst(materialShort(p.material));
    const comes = agree(p.material, 'comes', 'come');
    if (gap <= 0) return `Your ${thing} now ${comes} ${dayFull(p.arrivesIso, p.tz)}.`;
    return `Your ${thing} now ${comes} ${dayFull(p.arrivesIso, p.tz)} — ${dayGap(gap)} after ${p.crew ?? 'the crew'} ${agree(p.material, 'needs it', 'needs them')}.`;
  },
  /** "If they can't work Thursday, you still pay all five of them — $1,800." */
  lateCost: (workers: number, costCents: number, dayIso: string, tz: string) => ({ text: `If they can't work ${weekdayName(dayIso, tz)}, you still pay ${allOfThem(workers)} — ${usd(costCents)}.`, highlight: usd(costCents) }),
  onJob: (crews: readonly string[], clear: boolean) => {
    const who = `${joinAnd(crews, true)} ${crews.length === 1 ? 'is' : 'are'} on this job`;
    return clear ? `${who}, and nothing is holding them up.` : `${who}.`;
  },
  /** What they're doing today (the card for today is then left out, so it isn't said twice). */
  today: (workers: number, task: string) => `${cap(theyAre(workers))} on ${lowerFirst(task)} today.`,
  noCrew: "You haven't put a crew on this job yet.",
  /** "Site setup is Monday, Dec 7, so you have until then to pick one." */
  pickBy: (task: string, startIso: string, tz: string) => `${cap(lowerFirst(task))} is ${dayFull(startIso, tz)}, so you have until then to pick one.`,
  afterTask: (task: string, crew: string | null) => `It can go ahead once ${crew ?? 'your crew'} finishes ${lowerFirst(task)}.`,
  equipment: 'Equipment',
  lensSubtitle: (people: number, crews: number) => `${countOf(people, 'person', 'people')} in ${countOf(crews, 'crew', 'crews')} · who is scheduled where, not live tracking`,
} as const;

/** Map lens + legacy callers. */
export const CREW = {
  borrowPreview: 'This is just a preview, so nothing has been rescheduled. Borrowed workers usually work at about 85% speed while they get to know the site.',
  wrongSkills: (names: string[]) => `${names.join(' and ')} ${names.length === 1 ? "doesn't" : "don't"} have the skills for this work.`,
  lensSubtitle: crewCopy.lensSubtitle,
} as const;

/** Crew tab: "Borrowing 2 from Oakwood … gets this job done about 1.8 working days sooner …" */
export function crewBorrowSentence(p: { workers: number; from: string; sooner: string; later: string; extraCents: number }): string {
  return `Borrowing ${p.workers} from ${p.from} gets this job done about ${p.sooner} sooner, and ${p.from} finishes about ${p.later} later. It costs about ${usd(p.extraCents)} extra while they get up to speed.`;
}

// ── Crew moves (Tim's workforce scenes) ───────────────────────────────────────────────────────────────────────────

export const moveCopy = {
  eyebrow: (workers: number) => `Moving ${countOf(workers, 'worker', 'workers')} · preview`,
  blockedEyebrow: 'Crew move · not possible',
  headline: (p: { saved: number; added: number; from: string }) => `This job would finish ${workingDays(p.saved)} sooner, and ${p.from} ${workingDays(p.added)} later.`,
  cost: (rampCents: number, movedCents: number | null) => ({
    text: `This move would cost you about ${usd(rampCents)} extra while they learn the site${movedCents === null ? '' : `, and ${usd(movedCents)} of their pay would move to this job`}.`,
    highlight: usd(rampCents),
  }),
  /** The days are planning estimates of ALL work left on each job — not the next deadline on the schedule. */
  caveat: 'This is just a preview, so nobody has been moved. The days are your planning estimates of all the work left on each job. Borrowed workers are usually a bit slower at first.',
  blocked: "That move won't work, and here's why.",
  blockedCaveat: 'This is just a preview, so nobody has been moved.',
  ableCrew: (crew: string, job: string | null, skills: string[]) => ({
    text: `${crew}${job ? `, on ${job},` : ''} has the ${joinAnd(skills)} skills this job needs.`,
    highlight: crew,
  }),
  noAbleCrew: 'None of your other crews has the skills this job needs.',
  gets: (workers: number) => `Gets ${countOf(workers, 'worker', 'workers')}`,
  gives: (workers: number) => `Gives ${countOf(workers, 'worker', 'workers')}`,
  downFrom: (before: number) => `That's down from ${before} ${plural(before, 'day', 'days')} of work.`,
  upFrom: (before: number) => `That's up from ${before} ${plural(before, 'day', 'days')} of work.`,
  reason: (i: number, total: number) => (total === 1 ? 'Reason' : `Reason ${i + 1}`),
  route: (from: string, to: string) => `From ${from} to ${to}`,
} as const;

// ── Materials ─────────────────────────────────────────────────────────────────────────────────────────────────────

type QuoteFacts = { supplier: string; priceCents: number | null; deliveryIso: string; confirmed: boolean; material: string };

export const materialsCopy = {
  /** "Your roofing membrane is late — it now comes Friday, Dec 4." */
  lateHeadline: (material: string, arrivesIso: string, tz: string) => `Your ${lowerFirst(materialName(material))} ${agree(material, 'is running late — it now comes', 'are running late — they now come')} ${dayFull(arrivesIso, tz)}.`,
  /** More than one order is late: say how many; the cards carry each one. */
  lateCount: (n: number) => `${cap(numberWord(n))} of your orders are running late.`,
  allHere: 'Everything you ordered for this job is here.',
  onTheWay: 'Everything you ordered is on its way.',
  quotesOnly: "You have quotes, but you haven't placed an order yet.",
  none: "You haven't ordered any materials yet.",
  /** When they're needed by — a consequence, not a date read aloud. */
  needBy: (name: string, dateIso: string, tz: string) => (isClause(name)
    ? `You'd need them in before your ${lowerFirst(name)} ${dayFull(dateIso, tz)}.`
    : `You'd need them in before your ${lowerFirst(name)} on ${dayFull(dateIso, tz)}.`),
  orderTag: 'Your order',
  orderTitle: (material: string, supplier: string | null) => (supplier ? `${materialName(material)} from ${supplier}` : materialName(material)),
  /** A late order is "coming" late (it hasn't failed to arrive yet); the new date is given when the headline doesn't. */
  orderDetail(p: { plannedIso: string; reportedIso: string; delivered: boolean; withNewDate: boolean; tz: string }): string {
    const late = daysBetween(p.plannedIso, p.reportedIso, p.tz);
    if (late > 0 && !p.delivered) {
      // "Meant to arrive" reads right whether that date is past or still ahead (it may be due tomorrow).
      return p.withNewDate
        ? `It was meant to arrive ${dayFull(p.plannedIso, p.tz)}, but it won't come until ${dayFull(p.reportedIso, p.tz)}.`
        : `It was meant to arrive ${dayFull(p.plannedIso, p.tz)}, but it's coming ${dayGap(late)} late.`;
    }
    return p.delivered ? `This order arrived ${dayFull(p.reportedIso, p.tz)}.` : `This order arrives ${dayFull(p.reportedIso, p.tz)}.`;
  },
  quoteTag: (ageDays: number | null) => (ageDays === null ? 'Quote' : `Quote · ${ageDays} days old`),
  quoteTitle: (q: { supplier: string; priceCents: number | null }) => (q.priceCents === null ? `${q.supplier} hasn't given a price` : `${q.supplier} quoted ${usd(q.priceCents)}`),
  /** Whether this quote actually helps with the late order — the maths done for the owner. */
  quoteDetail(q: QuoteFacts, late: { arrivesIso: string; priceCents: number | null } | null, tz: string): string {
    const when = `${q.confirmed ? 'They can' : 'They could'} deliver ${dayFull(q.deliveryIso, tz)}`;
    const stock = q.confirmed ? ", and they've confirmed stock." : `, but haven't confirmed they have the right ${lowerFirst(materialName(q.material))} in stock.`;
    if (!late || ymdIn(q.deliveryIso, tz) < ymdIn(late.arrivesIso, tz)) return `${when}${stock}`;
    const cheaper = late.priceCents !== null && q.priceCents !== null && q.priceCents < late.priceCents ? late.priceCents - q.priceCents : 0;
    return cheaper > 0
      ? `${when}. It's ${usd(cheaper)} cheaper, but it comes after your own order, so it won't fix the delay.`
      : `${when}. That's after your own order, so it won't fix the delay.`;
  },
  confirmFirst: 'The prices from other suppliers are only quotes. Nothing changes until you decide.',
  // Compare (wait or switch)
  compareEyebrow: 'Late delivery · two choices',
  compareHeadline: (netCents: number, other: string) => (netCents > 0 ? `Switching to ${other} would leave you ${usd(netCents)} better off.` : 'Waiting for your order costs you less than switching.'),
  compareScale: (baselineCents: number) => `Each bar is the profit you'd make, out of the ${usd(baselineCents)} you planned on.`,
  compareCaveat: 'Before you switch, make sure their price holds, they have the right material in stock, and your first order can be cancelled. Check the delivery date too.',
  waitTitle: 'Wait for your order',
  waitDetail: (idleCents: number, days: number) => (idleCents <= 0 ? "Waiting doesn't cost you anything extra."
    : days > 1 ? `You'd pay your crew ${usd(idleCents)} to wait ${numberWord(days)} working days.` : `You'd pay your crew ${usd(idleCents)} to wait.`),
  waitFootnote: (arrivesIso: string, tz: string) => `Your order arrives ${dayFull(arrivesIso, tz)}.`,
  switchTitle: (other: string) => `Switch to ${other}`,
  switchDetail: (deltaCents: number, idleCents: number, idleDays: number, material: string) => {
    const m = lowerFirst(materialName(material));
    const price = deltaCents > 0 ? `You'd pay ${usd(deltaCents)} more for the ${m}.` : deltaCents < 0 ? `You'd pay ${usd(-deltaCents)} less for the ${m}.` : `You'd pay the same for the ${m}.`;
    if (idleCents <= 0) return price;
    return `${price} You'd still pay your crew ${usd(idleCents)} to wait${idleDays > 1 ? ` ${numberWord(idleDays)} working days` : ''}.`;
  },
  switchFootnote: (arrivesIso: string, confirmed: boolean, tz: string) => (confirmed ? `It arrives ${dayFull(arrivesIso, tz)}.` : `It could arrive ${dayFull(arrivesIso, tz)}, if they confirm.`),
  moreProfit: 'More profit',
  // A price is missing
  unpricedEyebrow: 'Supplier options · a price is missing',
  unpricedHeadline: (missing: number) => `You can't compare these yet — ${missing === 1 ? 'one price is missing' : `${numberWord(missing)} prices are missing`}.`,
  unpricedCaveat: (suppliers: string[]) => (suppliers.length === 1
    ? `Ask ${suppliers[0]} for a price. You need it before you can compare profit.`
    : `Ask ${joinAnd(suppliers, true)} for prices. You need them before you can compare profit.`),
  unpricedCaption: (material: string) => `Your options for the ${lowerFirst(materialName(material))}`,
  yourOrderRow: 'Your order',
  rowValue: (priceCents: number | null, verb: 'due' | 'could arrive', iso: string, tz: string) => `${priceCents === null ? 'No price yet' : usd(priceCents)}, ${verb} ${dayTag(iso, tz)}`,
} as const;

/** Supplier map panel (labels). */
export const MATERIALS = {
  notConfirmed: 'They haven\'t confirmed stock, the right material or the price yet.',
  yourOrder: 'your order',
  expectedProfit: 'Expected profit',
  waitingCost: (cents: number) => `${usd(cents)} for the crew to wait`,
  noWaiting: 'no waiting',
} as const;

// ── Supplier research (Tim's evidence scenes) ─────────────────────────────────────────────────────────────────────

export const researchCopy = {
  eyebrow: 'Supplier research',
  headline(p: { supplier: string | null; earlier: boolean; confirmed: boolean; priced: boolean; cheaperCents: number; daysAfter: number; beatBy: number; order: { material: string; status: string; reportedIso: string } | null; tz: string }): string {
    if (!p.supplier) {
      if (!p.order) return 'There are no supplier quotes for this job.';
      const m = lowerFirst(materialName(p.order.material));
      if (p.order.status === 'delayed') return materialsCopy.lateHeadline(p.order.material, p.order.reportedIso, p.tz);
      return p.order.status === 'delivered' ? `Your ${m} arrived ${dayFull(p.order.reportedIso, p.tz)}.` : `Your ${m} ${agree(p.order.material, 'is', 'are')} due ${dayFull(p.order.reportedIso, p.tz)}.`;
    }
    if (p.earlier) {
      const by = p.beatBy > 0 ? ` by ${dayGap(p.beatBy)}` : '';
      return p.confirmed ? `${p.supplier} can beat your order${by} and has confirmed stock.` : `${p.supplier} could beat your order${by}, but hasn't confirmed stock.`;
    }
    const after = p.daysAfter > 0 ? `${dayGap(p.daysAfter)} after your order` : 'no sooner than your order';
    if (!p.priced) return `${p.supplier} has no price yet and would deliver ${after}.`;
    return p.cheaperCents > 0 ? `${p.supplier} is ${usd(p.cheaperCents)} cheaper, but would deliver ${after}.` : `${p.supplier} would deliver ${after}.`;
  },
  orderTag: (ageDays: number | null) => (ageDays === null ? 'Update on your order' : `Update on your order · ${ageDays} days old`),
  orderTitle: (supplier: string | null) => (supplier ? `Your order from ${supplier}` : 'Your order'),
  orderDetail(p: { plannedIso: string; reportedIso: string; priceCents: number | null; delivered: boolean; tz: string }): string {
    const when = p.delivered ? `It arrived ${dayFull(p.reportedIso, p.tz)}.`
      : p.plannedIso !== p.reportedIso ? `It was meant to arrive ${dayFull(p.plannedIso, p.tz)}, and now comes ${dayFull(p.reportedIso, p.tz)}.`
        : `It's due ${dayFull(p.reportedIso, p.tz)}.`;
    return p.priceCents === null ? when : `${when} ${p.delivered ? 'It cost' : 'It costs'} ${usd(p.priceCents)}.`;
  },
  /** With no quotes the headline already says when; the card adds only the price. */
  orderPrice: (priceCents: number, delivered: boolean) => `${delivered ? 'It cost' : 'It costs'} ${usd(priceCents)}.`,
  staleCaveat: (supplier: string, ageDays: number) => `${possessive(supplier)} quote is ${ageDays} days old. Ask them to confirm it before you choose.`,
  checkCaveat: "Before you choose, check that they have stock, that it's the right material, and what the terms are.",
} as const;

// ── Files ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export const filesCopy = {
  noUploads: "You haven't uploaded any contracts, permits or site photos for this job yet.",
  latestFour: 'These are the latest four.',
  orderUpdate: 'Update on your order',
  quoteFrom: (supplier: string) => (supplier ? `Quote from ${supplier}` : 'Quote'),
  moved: (supplier: string | null, plannedIso: string, reportedIso: string, tz: string) => (plannedIso === reportedIso
    ? `${supplier ?? 'Your supplier'} says your delivery is still on for ${dayFull(reportedIso, tz)}.`
    : `${supplier ?? 'Your supplier'} moved your delivery from ${dayFull(plannedIso, tz)} to ${dayFull(reportedIso, tz)}.`),
} as const;

// ── Overview ──────────────────────────────────────────────────────────────────────────────────────────────────────

export const overviewCopy = {
  finished: (dateIso: string, tz: string) => `You finished this job on ${dayFull(dateIso, tz)}.`,
  finishedCrew: (dateIso: string, tz: string) => `Nobody is scheduled here, because you finished this job on ${dayFull(dateIso, tz)}.`,
  finishedSchedule: (dateIso: string, tz: string) => `Nothing is scheduled, because you finished this job on ${dayFull(dateIso, tz)}.`,
  finishedMaterials: (dateIso: string, tz: string) => `Nothing is on order, because you finished this job on ${dayFull(dateIso, tz)}.`,
  atRisk: (task: string, startIso: string, tz: string) => `${cap(lowerFirst(task))} on ${dayFull(startIso, tz)} could slip.`,
  startsNoCrew: (startIso: string, tz: string) => `This job starts ${dayFull(startIso, tz)}, and you haven't put a crew on it yet.`,
  starts: (dateIso: string, tz: string) => `This job starts ${dayFull(dateIso, tz)}.`,
  watch: (crew: string | null) => `${crew ?? 'Your crew'} flagged this job to keep an eye on but didn't say why, so ask them.`,
  noDeadline: "You haven't set a deadline for this job yet.",
  noMaterials: "This job is on schedule, but you haven't ordered any materials yet.",
  onTrack: 'This job is on schedule, and none of your materials are late.',
  /** Money matters even when the schedule is fine (the Money tab says the same thing in more detail). */
  losing: (lossCents: number) => `This job is on schedule, but it's set to lose ${usd(lossCents)}.`,
  belowMinimum: (shortCents: number) => `This job is on schedule, but it's set to make ${usd(shortCents)} less than the least you wanted.`,
  slipped: (dateIso: string, workEndsIso: string, tz: string) => `Your ${dayFull(dateIso, tz)} deadline has slipped — the work now runs to ${dayFull(workEndsIso, tz)}.`,
  quiet: "You haven't had a crew update on this job lately.",
  /** Overview "Next" row (a label): "Final inspection on Fri, Dec 4" / "Crew starts on site Mon, Dec 7". */
  next: (name: string, dateIso: string, tz: string) => (isClause(name) ? `${name} ${dayTag(dateIso, tz)}` : `${name} due ${dayTag(dateIso, tz)}`),
} as const;

export const PROGRESS = {
  label: 'How far along',
  fromLatest: "From the crew's last update",
  noneYet: 'No crew update yet',
  final: "From the crew's final update",
} as const;

// ── Cause and effect (the delay story, step by step) ─────────────────────────────────────────────────────────────

export const causeCopy = {
  caption: (material: string) => `What the late ${lowerFirst(materialShort(material))} leads to, step by step`,
  arrives: (material: string, reportedIso: string, tz: string) =>
    `Your ${lowerFirst(materialName(material))} now ${agree(material, 'arrives', 'arrive')} ${dayFull(reportedIso, tz)}.`,
  wasDue: (plannedIso: string, tz: string) => `It was due ${dayFull(plannedIso, tz)}.`,
  blocked: (crew: string | null, startIso: string, material: string, tz: string) =>
    `${crew ? `${possessive(crew)} work` : 'The work'} on ${dayFull(startIso, tz)} can't start without ${agree(material, 'it', 'them')}.`,
  onSchedule: "It's already on your schedule for this job.",
  wait: (workers: number, hours: number, costCents: number) =>
    `${cap(countOf(workers, 'person', 'people'))} would be paid to wait for ${dayPhrase(hours)}. That's ${usd(costCents)}.`,
  waitMaths: (workers: number, hours: number, days: number, rateCents: number) =>
    `That's ${countOf(workers, 'person', 'people')} for ${days > 1 ? `${numberWord(days)} working days of ${hours} hours` : `${hours} ${plural(hours, 'hour', 'hours')}`} at ${usd(rateCents)} an hour.`,
  profit: (afterCents: number) => (afterCents >= 0
    ? `Your profit on this job would drop to ${usd(afterCents)}.`
    : `This job would lose ${usd(-afterCents)}.`),
  profitBefore: (beforeCents: number) => `It's ${usd(beforeCents)} if the work goes ahead as planned.`,
} as const;

// ── Living Project History (today's photo beside a labelled illustration) ──────────────────────────────────────────

export const historyCopy = {
  eyebrow: (view: string) => (view === 'future_concept' ? 'The work you have planned' : 'Another way it could have looked'),
  headline: (name: string, view: string) => (view === 'future_concept'
    ? `Here is ${name} today, beside the planned work.`
    : `Here is ${name} as finished, beside another finish.`),
  before: (view: string) => (view === 'future_concept' ? 'Today' : 'As finished'),
  after: (view: string) => (view === 'future_concept' ? 'Planned work, illustration' : 'Another finish, illustration'),
  caption: (view: string) => (view === 'future_concept'
    ? 'The right-hand picture is an illustration of the planned work, not a photo of the site.'
    : 'The right-hand picture is an illustration of another finish, not a photo of the site.'),
} as const;

// ── Schedule story (guided Schedule canvas, Creative Lab) ─────────────────────────────────────────────────────────
const dayPart = (iso: string) => {
  const h = Number(iso.slice(11, 13));
  return Number.isFinite(h) && h >= 12 ? 'afternoon' : 'morning';
};
export const scheduleStoryCopy = {
  chapters: { week: 'Your week', risk: 'What changed', ripple: 'If you wait', option: 'Your options', decide: 'Decide', watch: "What's next" } as const,
  weekLine: (crews: number, jobs: number) => `Your ${countOf(crews, 'crew is', 'crews are')} booked on ${countOf(jobs, 'job', 'jobs')} over the next two weeks.`,
  weekSupport: (crew: string, job: string, dayIso: string, tz: string) => `${crew} is set to put the membrane on ${job} on ${dayFull(dayIso, tz)}.`,
  riskLine: (crew: string, material: string, needIso: string, arrivesIso: string, tz: string) =>
    `${crew} needs the ${lowerFirst(materialShort(material))} on ${dayFull(needIso, tz)}, but it now comes on the ${dayPart(arrivesIso)} of ${dayFull(arrivesIso, tz)}.`,
  rippleLine: (task: string, toIso: string, next: { task: string; toIso: string } | null, tz: string) =>
    `If you wait, ${lowerFirst(task)} moves to ${dayFull(toIso, tz)}${next ? `, and ${lowerFirst(next.task)} moves to ${dayFull(next.toIso, tz)}` : ''}.`,
  spare: (after: number, before: number, deadlineIso: string, tz: string) =>
    after <= 0
      ? `That leaves you no spare days before your ${dayFull(deadlineIso, tz)} deadline, down from ${numberWord(before)}.`
      : `That leaves you ${countOf(after, 'spare day', 'spare days')} before your ${dayFull(deadlineIso, tz)} deadline, down from ${numberWord(before)}.`,
  optionHolds: (supplier: string) => `If you switch to ${supplier}, your week stays exactly as planned.`,
  optionMoves: (supplier: string | null, task: string, toIso: string, tz: string) =>
    supplier ? `If you switch to ${supplier}, ${lowerFirst(task)} still moves to ${dayFull(toIso, tz)}.` : `If you wait for your order, ${lowerFirst(task)} moves to ${dayFull(toIso, tz)}.`,
  watchLine: 'Nothing on your schedule is waiting on a late delivery.',
  watchSupport: (job: string, deadlineIso: string, spare: number, tz: string) =>
    spare > 0
      ? `Your next deadline on ${job} is ${dayFull(deadlineIso, tz)}, and you have ${countOf(spare, 'spare day', 'spare days')} before it.`
      : `Your next deadline on ${job} is ${dayFull(deadlineIso, tz)}, and the work runs right up to it.`,
  people: (n: number) => countOf(n, 'person', 'people'),
  deadlineTag: 'Your deadline',
  todayTag: 'Today',
  arrivesTag: (material: string, iso: string, tz: string) => `${materialShort(material)} arrives ${dayPart(iso)}`,
  neededTag: 'Needed',
  waitCost: (cents: number) => `You pay ${usd(cents)} if they wait.`,
  spareTag: (n: number) => (n <= 0 ? 'No spare days' : `${countOf(n, 'spare day', 'spare days')}`),
  spareBefore: (n: number) => (n <= 0 ? 'No spare days before your deadline' : `${cap(countOf(n, 'spare day', 'spare days'))} before your deadline`),
  boardLabel: (job: string) => `Your crews' next two weeks, with ${job} in orange.`,
} as const;

// ── Workforce story (guided Workforce canvas, Creative Lab) ───────────────────────────────────────────────────────
export const workforceStoryCopy = {
  chapters: { people: 'Your people', free: 'Thursday', lend: 'If you lend them', ways: 'Your options', board: 'Your week', decide: 'Decide', watch: "What's next" } as const,
  peopleLine: (crews: number, people: number) => `You have ${countOf(crews, 'crew', 'crews')} and ${countOf(people, 'person', 'people')} working this week.`,
  peopleSupport: (crew: string, job: string) => `${crew} is on ${job}.`,
  crewTitle: (people: number, job: string) => `${cap(countOf(people, 'person', 'people'))} on ${job}`,
  crewSkills: (skills: readonly string[]) => `${cap(skills.join(' and '))} work.`,
  freeLine: (crew: string, people: number, dayIso: string, tz: string) =>
    `On ${dayFull(dayIso, tz)}, ${crew} can't put the membrane down, so ${countOf(people, 'person', 'people')} would be paid to wait.`,
  freeSupport: (cents: number) => `That's ${usd(cents)} for a day with no work done.`,
  lendLine: (people: number, to: string, dayIso: string, cents: number, tz: string) =>
    `If you lend all ${numberWord(people)} to ${to} on ${dayFull(dayIso, tz)}, the ${usd(cents)} buys a day of work instead of a wait.`,
  lendSupport: (to: string, after: number, before: number) => `${to} would have ${after} days of work left instead of ${before}.`,
  fromDetail: (crew: string, dayIso: string, tz: string) => `${crew} can't work here on ${dayFull(dayIso, tz)}.`,
  toDetail: (people: number) => `With ${countOf(people, 'more person', 'more people')} for a day, there's less work left.`,
  toTag: 'Gets the help',
  optWait: { title: 'Let them wait', detail: (cents: number) => `You pay ${usd(cents)} for a day with no work done.` },
  optLend: { title: (to: string) => `Lend them to ${to}`, detail: (cents: number) => `The same ${usd(cents)} buys a day of work there.` },
  optSwitch: { title: (supplier: string) => `Switch to ${supplier}`, detail: (crew: string, job: string) => `The membrane comes in time, so ${crew} works on ${job}.` },
  optionTag: 'Option',
  waysLine: {
    wait: (crew: string) => `If you do nothing, ${crew} waits and the day is lost.`,
    lend: (to: string) => `Lending them to ${to} keeps everyone working.`,
    switch: (supplier: string) => `If you switch to ${supplier}, nobody needs to move at all.`,
  },
  boardLine: (crew: string, to: string, mondayIso: string, tz: string) => `${crew} would spend Thursday on ${to}, then start your membrane on ${dayFull(mondayIso, tz)}.`,
  loanBlock: (to: string) => `Helping on ${to.split(" ")[0]}`,
  decideLine: (crew: string, to: string) => `Lending ${crew} to ${to} turns a wasted day into a day of work.`,
  decideCaveat: (supplier: string, crew: string, job: string) => `If you switch to ${supplier} instead, ${crew} works on ${job} that day and this isn't needed.`,
  decideTitle: (crew: string, to: string) => `Lend ${crew} to ${to} on Thursday`,
  primary: 'Ask Tim to set it up',
  secondary: 'Keep them where they are',
  status: {
    pending: 'Tim is waiting for your answer.',
    approved: (crew: string) => `You've approved lending ${crew} in the demo. Nobody has been told yet.`,
    rejected: (crew: string) => `You've said no, so ${crew} stays where they are.`,
    deferred: 'You\'ve put this off for now. Tim will bring it back before Thursday.',
  },
  followUp: (crew: string, to: string) => [
    `Check ${to}'s lead can take ${crew} for the day`,
    `Tell ${crew} where to go on Thursday`,
    `Confirm the start time with ${to}`,
  ],
  followUpTitle: 'What Tim is doing (demo)',
  waiting: (to: string) => `Waiting for ${to}'s lead to confirm. Nobody moves until they do and you say so.`,
  changeAnswer: 'Change my answer',
  watchLine: 'Every crew has work it can do this week.',
  watchSupport: (crew: string, job: string) => `${crew} is on ${job}.`,
} as const;

// ── Job profile story (guided Job profile canvas, Creative Lab) ───────────────────────────────────────────────────
const monthDay = (iso: string, tz: string) => fmt(iso, tz, { month: 'short', day: 'numeric' });
export const jobProfileCopy = {
  chapters: { open: 'The job', profile: 'Who and what', progress: 'Where it stands', journal: 'What happened', record: 'The record', needs: 'What needs you', decide: 'Decide', calm: 'All clear' } as const,
  openLine: (name: string, kind: string, cents: number) => `${name} is a ${kind.trim().includes(' ') ? kind : `${kind} job`} worth ${usd(cents)}.`,
  openSupport: (pct: number) => `Your crew reports this job is ${pct}% done.`,
  profileLine: (crew: string, people: number, next: string, dueIso: string, tz: string) =>
    `${crew} has ${countOf(people, 'person', 'people')} on this job, and ${lowerFirst(next)} is due by ${dayFull(dueIso, tz)}.`,
  progressLine: (pct: number, next: string) => `The job is ${pct}% done, and the next big step is ${lowerFirst(next)}.`,
  eyebrow: 'Job profile',
  rows: { crew: 'Crew', worth: 'Worth', next: 'Next', latest: 'Latest update' },
  crewRow: (crew: string, people: number) => `${crew}, ${countOf(people, 'person', 'people')}`,
  nextRow: (next: string, dueIso: string, tz: string) => `${next} by ${dayFull(dueIso, tz)}`,
  progressCaption: "From the crew's last update",
  milestones: {
    started: (task: string) => `${task} started`,
    today: (pct: number) => `Today, ${pct}% done`,
    keyDay: (task: string) => task,
    deadline: (name: string) => `Deadline for ${lowerFirst(name)}`,
  },
  milestoneSub: { done: 'Done', inProgress: 'In progress', today: 'Where the job is now', atRisk: 'At risk', due: 'Due' },
  pages: {
    started: (task: string, iso: string, tz: string) => `${task} started on ${dayFull(iso, tz)}.`,
    // Field reports record what the crew is doing as a task name ("Shingle installation") or a state ("Waiting for…").
    report: (claim: string) => {
      const c = lowerFirst(claim.replace(/\.$/, ''));
      return /^waiting\b/.test(c) ? `Your crew's last update says the crew is ${c}.` : `Your crew's last update says the crew is working on ${c}.`;
    },
    supplier: (from: string, to: string) => `Your supplier moved the membrane delivery from ${from} to ${to}.`,
    quote: (supplier: string, claim: string) => `${supplier} says: “${claim.replace(/\.$/, '')}.”`,
  },
  pageTag: { started: 'Schedule', report: 'Field report', supplier: 'Supplier update', quote: 'Quote' },
  recordLine: (iso: string, tz: string, from: string, to: string) => `Your supplier's update on ${dayFull(iso, tz)} moved the delivery from ${from} to ${to}.`,
  recordSent: (iso: string, tz: string) => `Your supplier sent this on ${dayFull(iso, tz)}.`,
  recordSay: 'This is the record behind the late membrane.',
  needsLine: 'One thing needs you on this job.',
  needsSupport: (material: string) => `Your ${lowerFirst(materialShort(material))} is late, and Tim has a way to keep the week on track.`,
  calmLine: 'Nothing on this job needs you today.',
  monthDay,
} as const;
