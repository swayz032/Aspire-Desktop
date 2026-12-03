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
