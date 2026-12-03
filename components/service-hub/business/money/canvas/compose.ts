/**
 * Money canvas — the Creative Director's composition engine (founder brief 2026-12-02 "creative refinement & unified
 * money intelligence"). Keynote, Money Flow and the rest are no longer templates: they are CAPABILITIES the Director
 * composes moment by moment, from what Tim is saying (the beat) and the job's situation:
 *   photo     the job's own photo — hero, receding, or a CONTEXTUAL CLOSE-UP on the subject Tim is talking about
 *             (crew, materials, equipment…), chosen through Visual Asset Intelligence (one photo carries the story)
 *   title     the job's name + its worth (cinematic on the opening, a quiet corner after)
 *   streams   the money flowing out of the contract (by how sure it is, or by category when a question asks)
 *   cushion   the profit moment: how far above (or below) the owner's minimum, and what is threatening it
 *   moment    the one focused composition for this beat: dates · options · decide · drift · control · recover ·
 *             watch · answer
 *   tone      the stage atmosphere: warm (money is good), neutral (operational), serious (losing money)
 *   say       where Tim's line sits, so it never fights the subject
 * Pure and deterministic: the same story + beat always composes the same frame. Every capability stays mounted, so a
 * change of beat is a transformation of what's on stage — not a new slide.
 *
 * WHEN TO USE AN IMAGE (founder 2026-12-02: "know when to use images and when not"):
 *   USE the job's photo when it tells the owner something the numbers can't —
 *     the job itself (hero, opening), the people/things a problem is about (crew waiting → crew close-up),
 *     what a decision physically changes (switch supplier → the material), the subject of a question (materials → pallets).
 *   SOFTEN it (blurred, faint) only as the bridge from the job into its money (the split) — atmosphere, never content.
 *   DON'T use it when the beat is a relationship between numbers (profit vs minimum, the drift waterfall, what you
 *     control, the recovery ladder, the options timeline): a picture there is noise.
 *   NEVER a picture that isn't this job's (no stand-ins), and NEVER text on a picture except the opening title card
 *     and chrome (job name, caption, Back pill). A close-up owns one half; everything Tim says lives in the other half.
 */
import type { AssetSubject, ImageryChoice } from '@/lib/magicCanvas/assets';
import type { Beat, MoneyStory } from '../story';
import type { CostCategory } from '../labSamples';

export type PhotoShot = { mode: 'hero' | 'recede' | 'off' } | { mode: 'closeup'; subject: AssetSubject; side: 'left' | 'right' };
export type Moment = 'none' | 'dates' | 'options' | 'decide' | 'drift' | 'control' | 'recover' | 'watch' | 'answer';
export type Tone = 'warm' | 'neutral' | 'serious';

export type Shot = {
  beat: Beat;
  tone: Tone;
  photo: PhotoShot;
  imagery: ImageryChoice;
  title: 'hero' | 'corner';
  streams: 'off' | 'status' | 'category';
  streamsFocus: string | null;
  cushion: 'off' | 'hero' | 'side';
  /** The profit the cushion shows (the plan, after the problem, or an option). */
  cushionCents: number;
  cushionRisk: number;
  moment: Moment;
  say: { left: string; top: string; width: string };
};

const SUBJECT_FOR: Record<CostCategory, AssetSubject> = { materials: 'materials', labor: 'crew', equipment: 'equipment', subcontract: 'site' };

export function composeShot(story: MoneyStory, beat: Beat, imagery: (subject: AssetSubject) => ImageryChoice): Shot {
  const hasPhoto = imagery('site').kind === 'photo';
  const losing = story.profitCents <= 0 && !story.completed;
  const closeup = (subject: AssetSubject, side: 'left' | 'right'): { photo: PhotoShot; imagery: ImageryChoice } => {
    const choice = imagery(subject);
    // A subject with no honest image falls back to a non-photographic composition (never a random picture).
    return choice.kind === 'photo' ? { photo: { mode: 'closeup', subject, side }, imagery: choice } : { photo: { mode: 'off' }, imagery: choice };
  };
  const base: Shot = {
    beat, tone: losing ? 'serious' : 'warm', photo: { mode: 'off' }, imagery: imagery('site'), title: 'corner', streams: 'off', streamsFocus: null,
    cushion: 'off', cushionCents: story.profitCents, cushionRisk: 0, moment: 'none', say: { left: '5%', top: '9%', width: '46%' },
  };
  switch (beat.chapter) {
    case 'job':
      return { ...base, photo: { mode: hasPhoto ? 'hero' : 'off' }, title: 'hero', say: { left: '5%', top: '64%', width: '48%' } };
    case 'split':
      return { ...base, tone: 'neutral', photo: { mode: hasPhoto ? 'recede' : 'off' }, streams: 'status', say: { left: '64%', top: '10%', width: '32%' } };
    case 'profit':
      return {
        ...base, streams: 'status', streamsFocus: 'profit', cushion: 'hero', cushionRisk: story.problem?.costCents ?? 0,
        say: { left: '34%', top: '36%', width: '58%' },
      };
    case 'problem': {
      // One subject: the late delivery. The crew it strands on the left; Tim's line and the three days on the right.
      // (The profit hit already cracked off the cushion on the way in, and the options price it next.)
      const c = closeup('crew', 'left');
      return {
        ...base, tone: 'neutral', ...c, moment: 'dates', cushion: 'off', cushionCents: story.profitCents, cushionRisk: story.problem?.costCents ?? 0,
        say: c.photo.mode === 'off' ? { left: '5%', top: '9%', width: '50%' } : { left: '56%', top: '9%', width: '39%' },
      };
    }
    case 'option': {
      const o = story.options.find((x) => x.id === beat.optionId);
      return { ...base, tone: o?.belowFloor ? 'neutral' : 'warm', moment: 'options', cushionCents: o?.profitCents ?? story.profitCents, say: { left: '5%', top: '8%', width: '68%' } };
    }
    case 'decide': {
      const c = story.decision?.kind === 'switch' ? closeup('materials', 'right') : null;
      const pictured = !!c && c.photo.mode !== 'off';
      return { ...base, ...(c ?? {}), moment: 'decide', say: pictured ? { left: '5%', top: '8%', width: '40%' } : { left: '5%', top: '8%', width: '58%' } };
    }
    case 'drift':
      return { ...base, moment: 'drift', say: { left: '5%', top: '8%', width: '56%' } };
    case 'control':
      return { ...base, moment: 'control', say: { left: '5%', top: '8%', width: '56%' } };
    case 'recover':
      return { ...base, moment: 'recover', say: { left: '5%', top: '8%', width: '60%' } };
    case 'watch': {
      const top = [...story.categories].sort((a, b) => b.remainingCents - a.remainingCents)[0];
      const c = closeup(top ? SUBJECT_FOR[top.category] : 'site', 'left');
      // No honest image: a two-column composition (Tim left, the numbers right) instead of half an empty stage.
      return { ...base, ...c, moment: 'watch', say: c.photo.mode === 'off' ? { left: '5%', top: '16%', width: '42%' } : { left: '56%', top: '9%', width: '39%' } };
    }
    case 'answer': {
      const c = closeup(beat.category ? SUBJECT_FOR[beat.category] : 'site', 'left');
      return {
        ...base, tone: 'neutral', ...c, streams: 'off', streamsFocus: beat.category ?? null,
        // Photo on the left: "Back to the story" heads Tim's column, the answer follows it.
        moment: 'answer', say: c.photo.mode === 'off' ? { left: '5%', top: '16%', width: '42%' } : { left: '56%', top: '19%', width: '39%' },
      };
    }
    default:
      return base;
  }
}
