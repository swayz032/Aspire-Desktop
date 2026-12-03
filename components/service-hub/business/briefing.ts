/**
 * Tim's opening briefing (proactive Tim, spec §4.2). Turns the Operations Agenda into what Tim says first — warm, plain,
 * ≤2 sentences, the most important thing first — and a compact agenda he leads from. Pure templates, no model text.
 */
import type { Agenda, AgendaItem } from './agenda';

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const count = (n: number) => (n < COUNT.length ? COUNT[n] : String(n));
const firstSentence = (s: string) => (s.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? s);

function greeting(asOf: string, tz: string): string {
  const hour = Number(new Date(asOf).toLocaleString('en-US', { timeZone: tz, hour: 'numeric', hour12: false }));
  return hour < 12 ? 'Morning!' : hour < 17 ? 'Afternoon!' : 'Evening!';
}

/** The item Tim opens with (and the canvas shows): the first new one since the owner last heard, else the top one. */
export function leadItem(agenda: Agenda, lastHeard: string[] = []): AgendaItem | null {
  if (agenda.items.length === 0) return null;
  const fresh = lastHeard.length ? agenda.items.filter((i) => !lastHeard.includes(i.id)) : agenda.items;
  return fresh[0] ?? agenda.items[0];
}

export function briefingLine(agenda: Agenda, lastHeard: string[] = [], tz = 'America/New_York'): string {
  const hi = greeting(agenda.asOf, tz);
  if (agenda.allGood || agenda.items.length === 0) {
    return `${hi} Good news — nothing needs you today.${agenda.onTrack[0] ? ` ${agenda.onTrack[0]}` : ''}`;
  }
  const n = agenda.items.length;
  if (lastHeard.length) {
    const fresh = agenda.items.filter((i) => !lastHeard.includes(i.id));
    if (fresh.length === 0) {
      return `${hi} Nothing new since we last talked. ${n === 1 ? 'One thing is' : `${count(n)} things are`} still open, starting with ${agenda.items[0].subjectName}.`;
    }
    // A whole sentence follows the colon, so it keeps its capital (and job names are proper nouns).
    return `${hi} Since we last talked, ${fresh.length === 1 ? 'one new thing' : `${count(fresh.length).toLowerCase()} new things`}: ${firstSentence(fresh[0].facts.what)}`;
  }
  const opener = `${n === 1 ? 'One thing needs' : `${count(n)} things need`} you today${agenda.onTrack.length ? ', and the rest is on track' : ''}.`;
  return `${hi} ${opener} ${firstSentence(agenda.items[0].facts.what)}`;
}

// ── P1-TIM §3.2: greet before the report ──────────────────────────────────────────────────────────────────────────
const WARMUPS: Record<'morning' | 'afternoon' | 'evening', string[]> = {
  morning: ["Morning! How's the day treating you?", "Hey, good morning! How's everything going?", 'Morning! How are things on your end?'],
  afternoon: ["Afternoon! How's the day going?", "Hey, good afternoon! How's everything holding up?", "Afternoon! How's your day been so far?"],
  evening: ["Evening! How did the day go?", "Hey, good evening! How's everything going?", "Evening! How's the day wrapping up?"],
};
const RETURNING = ['Hey, welcome back.', 'Good to hear from you again.', "Hey, you're back."];
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/**
 * Tim's first words (`{{greeting}}`): a greeting and a short warm-up that WAITS for the owner — never the report.
 * Varies with the time of day and the day, never repeats a recently used line (`recent`), and a returning owner gets a
 * "welcome back" instead of a second morning greeting (spec P1-TIM §3.2). Pure.
 */
export function greetingLine(asOf: string, tz: string, opts: { returning?: boolean; recent?: readonly string[] } = {}): string {
  const hour = Number(new Date(asOf).toLocaleString('en-US', { timeZone: tz, hour: 'numeric', hour12: false }));
  const pool = opts.returning ? RETURNING : WARMUPS[hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'];
  const fresh = pool.filter((g) => !(opts.recent ?? []).includes(g));
  const from = fresh.length ? fresh : pool;
  return from[hash(`${asOf.slice(0, 10)}|${opts.returning ? 'r' : 'f'}|${(opts.recent ?? []).length}`) % from.length];
}

/** The one-sentence orientation Tim gives AFTER the warm-up (`{{orient_line}}`): the briefing without its greeting word. */
export function orientLine(agenda: Agenda, lastHeard: string[] = [], tz = 'America/New_York'): string {
  return briefingLine(agenda, lastHeard, tz).replace(/^(Morning|Afternoon|Evening)!\s*/, '');
}

/**
 * The directory Tim maps the owner's words to (`{{directory}}`), built from the records at session start — never
 * written into his prompt (spec P1-TIM §2: no permanent project facts in the prompt).
 */
export function directoryForTim(world: { projects: { id: string; name: string; lifecycle?: string }[]; crews: { id: string; name: string; skills: string[] }[];
  schedule: { projectId: string; crewId: string | null }[]; evidence: { id: string; type: string; subjectId: string }[];
  quotes?: { id: string; projectId: string; supplierId: string }[]; suppliers?: { id: string; name: string }[] }): string {
  const jobs = world.projects.map((p) => `${p.id} ${p.name}${p.lifecycle && p.lifecycle !== 'active' ? ` (${p.lifecycle})` : ''}`);
  const crews = world.crews.map((c) => {
    const on = [...new Set(world.schedule.filter((s) => s.crewId === c.id).map((s) => s.projectId))];
    return `${c.id} ${c.name} (${c.skills.join(', ')})${on.length ? ` on ${on.join(', ')}` : ''}`;
  });
  const records = world.evidence.map((e) => `${e.id} ${e.type.replace(/^fixture_/, '').replace(/_/g, ' ')} for ${e.subjectId}`);
  // Quotes name their supplier and their record, so "Gulf Materials' quote" maps to the quote (compare) and its record (present_evidence).
  const quotes = (world.quotes ?? []).map((q) => {
    const rec = world.evidence.find((e) => e.subjectId === q.id);
    const supplier = world.suppliers?.find((s) => s.id === q.supplierId)?.name ?? q.supplierId;
    return `${q.id} ${supplier} for ${q.projectId}${rec ? ` (record ${rec.id})` : ''}`;
  });
  return JSON.stringify({ jobs, crews, records, quotes });
}

const SHOW: Record<string, string> = { cost_composition: 'money', compare_outcomes: 'options', time_dependency: 'schedule', evidence: 'records', workforce_move: 'crew move' };

/** Compact agenda for Tim's prompt (`{{agenda}}`): the facts, his recommendation, the decision, and what to show. */
export function agendaForTim(agenda: Agenda): string {
  return JSON.stringify({
    allGood: agenda.allGood,
    // All good: the engine picks the one look-ahead (the one the briefing already used) — a list invites a tour.
    onTrack: agenda.allGood ? agenda.onTrack.slice(0, 1) : agenda.onTrack,
    items: agenda.items.map((i) => ({
      id: i.id,
      job: i.subjectId,
      jobName: i.subjectName,
      what: i.facts.what,
      why: i.facts.why,
      impact: i.facts.impact,
      recommend: `${i.recommendation.action}. ${i.recommendation.reason}`,
      ...(i.decision ? { decision: i.decision.question } : {}),
      show: i.scene ? `${SHOW[i.scene.intent]} ${i.scene.projectId}` : null,
      ...(i.decisionScene ? { showForDecision: `${SHOW[i.decisionScene.intent]} ${i.decisionScene.projectId}` } : {}),
    })),
  });
}
