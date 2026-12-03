/**
 * Tim ↔ money canvas sync (Portal One Tim spec P1-TIM r1.0, 2026-12-02). The canvas follows Tim's conversation; it never
 * runs its own agenda and never decides.
 *   Conversation phase  present → recommend → decision → act → advance (spec §3.3), derived from the beat + decision.
 *   Canvas commands     Tim's EXISTING allowlisted bridge actions drive the story (no new tool actions):
 *                         next_beat → next beat · compare → the options · present_evidence → open the record ·
 *                         restore_view → back to the story · cancel → the owner takes over (manual).
 *   Owner decisions     arrive ONLY as an explicit approval event from the owner (a click on the canvas, or the
 *                       orchestrator relaying a clear spoken answer) — never from silence or an ambiguous "okay", never
 *                       from a canvas command. Approving twice changes nothing (idempotent).
 *   Status vocabulary   (spec §10) approval pending → approved → executing → … In SAMPLE mode the work is simulated
 *                       and labelled; it stops at "waiting for … to confirm" — the canvas never claims it is done.
 * Pure. Wording lives in copy.ts.
 */
import type { CanvasCommand } from '@/lib/magicCanvas/canvasBridge';
import { moneyStoryCopy, weekdayName } from '../copy';
import type { MoneyStory } from './story';
import type { CostCategory } from './labSamples';

export type TimPhase = 'present' | 'recommend' | 'decision' | 'act' | 'advance';
export type DecisionStatus = 'pending' | 'approved' | 'rejected' | 'deferred';
export type Guidance = 'tim' | 'owner';

export type MoneySession = {
  beatIndex: number;
  answer: CostCategory | null;
  decision: DecisionStatus;
  /** How far the (simulated, in sample mode) follow-up work has got: index into `followUp(story)`. */
  workStep: number;
  guidance: Guidance;
  /** The record Tim opened (present_evidence), if any. */
  evidenceId: string | null;
};

export const startSession = (beatIndex = 0): MoneySession => ({ beatIndex, answer: null, decision: 'pending', workStep: 0, guidance: 'tim', evidenceId: null });

export function timPhase(story: MoneyStory, s: MoneySession): TimPhase {
  const ch = story.beats[s.beatIndex]?.chapter;
  if (ch === 'decide') return s.decision === 'pending' ? 'decision' : s.decision === 'approved' ? 'act' : 'advance';
  if (ch === 'option' || ch === 'recover') return 'recommend';
  return 'present';
}

/** The follow-up work an approval starts — the real checks the scenario requires before anything changes. */
export function followUp(story: MoneyStory): { key: string; label: string }[] {
  const d = story.decision;
  if (!d) return [];
  if (d.kind === 'switch') {
    const o = story.options.find((x) => x.id === d.optionId);
    const who = o?.supplier ?? 'the supplier';
    return moneyStoryCopy.switchChecks(who).map((label, i) => ({ key: `check-${i}`, label }));
  }
  return moneyStoryCopy.recoverSteps.map((label, i) => ({ key: `step-${i}`, label }));
}

export type Ack = { status: 'applied' | 'rejected' | 'stale'; reason?: string; advance?: boolean };

/** Tim's allowlisted canvas commands, applied to the money story. */
export function applyCanvasCommand(story: MoneyStory, s: MoneySession, cmd: CanvasCommand): { session: MoneySession; ack: Ack } {
  const last = story.beats.length - 1;
  switch (cmd.action) {
    case 'next_beat':
      if (s.beatIndex >= last && !s.answer) return { session: s, ack: { status: 'applied', advance: true } }; // the story is told: Tim advances to the next agenda item
      return { session: { ...s, answer: null, beatIndex: s.answer ? s.beatIndex : Math.min(last, s.beatIndex + 1), evidenceId: null }, ack: { status: 'applied' } };
    case 'compare': {
      const i = story.beats.findIndex((b) => b.chapter === 'option' || b.chapter === 'recover');
      return i < 0 ? { session: s, ack: { status: 'rejected', reason: 'This story has no options to compare.' } } : { session: { ...s, answer: null, beatIndex: i }, ack: { status: 'applied' } };
    }
    case 'present_evidence': {
      const id = cmd.evidenceIds[0];
      const known = [story.problem?.evidence?.id, ...story.options.map((o) => o.evidence?.id), story.decision?.evidence?.id, ...(story.drift?.drivers.map((d) => d.evidence?.id) ?? []), ...(story.recovery?.options.map((o) => o.evidence?.id) ?? [])];
      return id && known.includes(id) ? { session: { ...s, evidenceId: id }, ack: { status: 'applied' } } : { session: s, ack: { status: 'rejected', reason: 'That record is not part of this story.' } };
    }
    case 'restore_view':
      return { session: { ...s, answer: null, evidenceId: null }, ack: { status: 'applied' } };
    case 'cancel':
      return { session: { ...s, guidance: 'owner' }, ack: { status: 'applied' } };
    default:
      return { session: s, ack: { status: 'rejected', reason: 'Not a money-story command.' } };
  }
}

/** An owner question Tim understood (the answer focus), or back to the story. */
export function applyQuestion(story: MoneyStory, s: MoneySession, category: CostCategory | null): { session: MoneySession; ack: Ack } {
  if (category && !story.answers[category]) return { session: s, ack: { status: 'rejected', reason: 'No cost lines for that yet.' } };
  return { session: { ...s, answer: category }, ack: { status: 'applied' } };
}

/**
 * The owner's decision. ONLY call this with an explicit answer from the owner (source says how it was given).
 * Silence and ambiguous acknowledgements never reach here (spec §3.3: no approval from silence).
 */
export function applyDecision(story: MoneyStory, s: MoneySession, outcome: 'approve' | 'reject' | 'defer' | 'reconsider', source: 'owner-click' | 'owner-voice'): { session: MoneySession; ack: Ack } {
  void source;
  if (!story.decision || story.completed) return { session: s, ack: { status: 'rejected', reason: 'There is no decision to make here.' } };
  const next: DecisionStatus = outcome === 'approve' ? 'approved' : outcome === 'reject' ? 'rejected' : outcome === 'defer' ? 'deferred' : 'pending';
  if (s.decision === next) return { session: s, ack: { status: 'stale', reason: 'Already recorded.' } }; // idempotent
  const decideAt = story.beats.findIndex((b) => b.chapter === 'decide');
  return { session: { ...s, decision: next, workStep: 0, answer: null, beatIndex: decideAt >= 0 ? decideAt : s.beatIndex }, ack: { status: 'applied' } };
}

/** Simulated progress of the follow-up (sample mode): advances one step, and stops BEFORE the last one (pending). */
export function advanceWork(story: MoneyStory, s: MoneySession): MoneySession {
  if (s.decision !== 'approved') return s;
  const steps = followUp(story).length;
  return { ...s, workStep: Math.min(steps - 1, s.workStep + 1) };
}

/** What has actually happened, in the spec's status words (sample mode says so). */
export function statusLine(story: MoneyStory, s: MoneySession, sample: boolean): string | null {
  const d = story.decision;
  if (!d) return null;
  const o = d.kind === 'switch' ? story.options.find((x) => x.id === d.optionId) : null;
  const who = o?.supplier ?? '';
  switch (s.decision) {
    case 'pending': return moneyStoryCopy.status.pending;
    case 'approved': return d.kind === 'switch' ? moneyStoryCopy.status.approvedSwitch(who, sample) : moneyStoryCopy.status.approvedRecover(sample);
    case 'rejected': return d.kind === 'switch' ? moneyStoryCopy.status.keptOrder : moneyStoryCopy.status.declined;
    case 'deferred': return moneyStoryCopy.status.deferred(story.problem ? weekdayName(story.problem.needIso, story.tz) : null);
  }
}

/** The honest last word while work is still running: what it is waiting for. */
export function waitingLine(story: MoneyStory, s: MoneySession): string | null {
  if (s.decision !== 'approved') return null;
  const steps = followUp(story);
  const d = story.decision;
  const o = d?.kind === 'switch' ? story.options.find((x) => x.id === d.optionId) : null;
  return s.workStep >= steps.length - 1 ? moneyStoryCopy.status.waitingFor(o?.supplier ?? null) : null;
}
