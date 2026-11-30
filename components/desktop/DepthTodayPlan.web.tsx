import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { ArrowRight, Banknote, ChartNoAxesCombined, ClipboardCheck, ClipboardList, FileSignature, FileText, ReceiptText, UsersRound, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { resolvePublicAssetUrl } from '@/lib/publicAssetUrl';
import { AspireGlassLayer } from './AspireDepthGlass';
import { depthPlanStyles } from './depthPlanStyles';

const sampleTasks = [
  { id: 'payroll', title: 'Review Friday payroll', agent: 'Finn', timing: 'By 2 PM', icon: Banknote, action: 'Review payroll',
    description: 'Finn prepared the $18,460 payroll run for 12 employees. Review it before the 2 PM cutoff.',
    review: 'Check the payroll total and employee count before the run is submitted to Authority Queue.' },
  { id: 'contract', title: 'Prepare the Riverside subcontract', agent: 'Tim', timing: 'Before Monday', icon: FileSignature, action: 'Review contract',
    description: 'The Riverside crew starts Monday. Tim needs the scope and start date confirmed before the subcontract goes for signature.',
    review: 'Check the scope, start date, and signature section before the subcontract goes to Authority Queue.' },
  { id: 'invoice', title: 'Resolve the freight discrepancy', agent: 'Finn', timing: 'Before 3 PM', icon: ReceiptText, action: 'Review freight charge',
    description: 'Finn found a $180 freight charge on the $4,280 materials invoice that isn’t on the purchase order.',
    review: 'Ask the supplier to confirm the charge or issue a corrected invoice before it goes for approval.' },
  { id: 'quote', title: 'Check the Oak Street estimate scope', agent: 'Tim', timing: 'Today', icon: FileText, action: 'Review scope',
    description: 'The $12,750 exterior painting quote is drafted. Check that the prep, trim, and access requirements are included.',
    review: 'Compare the draft quote with the site notes and flag any scope gaps before the estimate is sent.' },
  { id: 'crew', title: 'Review a crew reassignment', agent: 'Tim', timing: 'Today', icon: UsersRound, action: 'Review change',
    description: 'The lift delivery slipped. Move two painters to interior work while the exterior job waits.',
    review: 'Review the proposed crew move and confirm that the interior job is ready for two painters.' },
  { id: 'marketing', title: 'Check exterior lead quality', agent: 'Ava', timing: 'Today', icon: ChartNoAxesCombined, action: 'Review lead report',
    description: 'The exterior painting campaign reached its weekly cap. Check how many leads became estimate appointments before a proposed $300 increase.',
    review: 'Compare campaign spend with qualified leads and booked estimates before submitting any budget change for approval.' },
].map(item => ({ ...item, image: resolvePublicAssetUrl(`today-plan/${item.id}.webp`) }));

type PlanItem = {
  id: string;
  title: string;
  agent?: string | null;
  timing: string;
  icon: typeof ClipboardCheck;
  description: string;
  action: string;
  review?: string;
  image?: string;
  taskId?: string;
};

const upcomingTime = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
function dueLabel(value: string | null) {
  if (!value) return 'Today';
  const date = new Date(value);
  return Number.isFinite(date.valueOf()) ? upcomingTime.format(date) : 'Today';
}

function useOperationsPlan(suiteId?: string, officeId?: string) {
  const [result, setResult] = useState<{ items: PlanItem[]; error: boolean } | null>(null);
  useEffect(() => {
    if (!suiteId || !officeId) return;
    let disposed = false;
    const tomorrow = new Date();
    tomorrow.setHours(24, 0, 0, 0);
    setResult(null);
    const tasks = supabase.from('tasks')
      .select('id, title, description, priority, due_at')
      .eq('suite_id', suiteId).eq('office_id', officeId).eq('is_completed', false)
      .lt('due_at', tomorrow.toISOString()).order('due_at', { ascending: true }).limit(12);
    void Promise.resolve(tasks).then(due => {
      if (disposed) return;
      const rows = [...(due.data ?? [])].sort((a, b) => Number(b.priority === 'high') - Number(a.priority === 'high'));
      setResult({ items: rows.map(record => ({
        id: `task-${record.id}`, title: record.title, timing: dueLabel(record.due_at),
        description: record.description || 'This task needs a next step.', icon: ClipboardCheck,
        action: 'Review task', taskId: record.id,
      })), error: Boolean(due.error) });
    }).catch(() => {
      if (!disposed) setResult({ items: [], error: true });
    });
    return () => { disposed = true; };
  }, [suiteId, officeId]);
  return {
    result,
    async complete(taskId: string) {
      if (!suiteId || !officeId) return false;
      const response = await supabase.from('tasks').update({ is_completed: true })
        .eq('suite_id', suiteId).eq('office_id', officeId).eq('id', taskId).select('id').maybeSingle();
      if (response.error || !response.data) return false;
      setResult(current => current ? { ...current, items: current.items.filter(item => item.taskId !== taskId) } : current);
      return true;
    },
  };
}

function cardPosition(index: number, currentIndex: number, count: number) {
  let diff = index - currentIndex;
  if (diff > count / 2) diff -= count;
  if (diff < -count / 2) diff += count;
  if (diff === 0) return 0;
  return Math.abs(diff) === 1 ? diff : null;
}

// Feature Carousel motion and card-stack layout adapted from 0xUrvish (MIT).
export default function DepthTodayPlan({ suiteId, officeId }: { suiteId?: string; officeId?: string }) {
  const { result: live, complete } = useOperationsPlan(suiteId, officeId);
  const [mode, setMode] = useState<'live' | 'sample'>();
  const [selection, setSelection] = useState<string>();
  const [review, setReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [completing, setCompleting] = useState(false);
  const reducedMotion = useReducedMotion();
  const sample = mode === 'sample' || (mode === undefined && (live ? !live.items.length : !suiteId || !officeId));
  const items: PlanItem[] = sample ? sampleTasks : live?.items ?? [];
  const index = Math.max(0, items.findIndex(item => selection === item.id));
  const selected = items[index];
  const spring = reducedMotion ? { duration: 0 } : { type: 'spring' as const, stiffness: 260, damping: 25, mass: 0.8 };

  function select(item: PlanItem) {
    setSelection(item.id);
    setReview(false);
    setReviewError('');
  }

  return <div className="depth-plan-carousel">
    <style>{depthPlanStyles}</style>
    <div className="depth-plan-rail">
      <div className="depth-plan-rail-glass" aria-hidden="true"><AspireGlassLayer radius={0} workstation /></div>
      <h2><ClipboardList size={22} /> Today’s Plan</h2>
      <p className="depth-plan-mode">{sample ? 'Sample plan' : 'Live plan'}{items.length ? ` · ${items.length} actions` : ''}</p>
      <div className="depth-plan-list" role="group" aria-label="Today’s actions"
        onKeyDown={event => {
          if (!items.length || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
          event.preventDefault();
          const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
          select(items[next]);
          event.currentTarget.querySelectorAll('button')[next]?.focus();
        }}>
        {items.map(item => {
          const Icon = item.icon;
          return <button type="button" key={item.id} aria-pressed={item.id === selected?.id} onClick={() => select(item)}>
            <Icon size={17} aria-hidden="true" />
            <span><strong>{item.title}</strong><small>{item.timing}</small></span>
          </button>;
        })}
      </div>
      <button className="depth-plan-switch" type="button" onClick={() => {
        setMode(sample ? 'live' : 'sample');
        setSelection(undefined);
        setReview(false);
        setReviewError('');
      }}>{sample ? 'Show live plan' : 'View sample plan'}</button>
    </div>
    <div className="depth-plan-stage" onKeyDown={event => {
      if (event.key === 'Escape' && review) { event.stopPropagation(); setReview(false); }
    }}>
      {selected ? <div className="depth-plan-deck">
        {items.map((item, itemIndex) => {
          const position = cardPosition(itemIndex, index, items.length);
          const active = position === 0;
          const sibling = position === -1 || position === 1;
          const Icon = item.icon;
          return <motion.article key={item.id} initial={false}
            animate={{ x: active ? '0%' : sibling ? `${position * 12}%` : '0%',
              scale: active ? 1 : sibling ? .86 : .72, opacity: active ? 1 : sibling ? .52 : 0,
              rotate: active ? 0 : (position ?? 0) * 3, zIndex: active ? 3 : sibling ? 2 : 1 }}
            transition={spring} data-active={active} aria-hidden={!active} inert={!active}>
            <div className="depth-plan-visual">
              {item.image ? <img src={item.image} alt="" draggable={false} loading={active ? 'eager' : 'lazy'} />
                : <div className="depth-plan-live-visual"><Icon size={76} strokeWidth={1.1} /></div>}
            </div>
            <AnimatePresence>
              {active && <motion.div className="depth-plan-brief" initial={reducedMotion ? false : {opacity:0,y:10}}
                animate={{opacity:1,y:0}} exit={{opacity:0,y:5}} transition={{duration:reducedMotion ? 0 : .2}}>
                <p className="depth-plan-meta">{[item.agent, item.timing].filter(Boolean).join(' · ')}</p>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <button className="depth-plan-action" type="button" onClick={() => { setReviewError(''); setReview(true); }}>
                  {item.action}<ArrowRight size={16} aria-hidden="true" />
                </button>
              </motion.div>}
            </AnimatePresence>
          </motion.article>;
        })}
      </div> : <div className="depth-plan-empty" role="status">
        <ClipboardCheck size={34} />
        <h3>{!live && suiteId && officeId ? 'Loading your plan…' : live?.error ? 'Your live plan couldn’t load' : 'No actions due today'}</h3>
      </div>}
      {review && selected && <div className="depth-plan-review" role="region" aria-label={sample ? 'Sample task review' : 'Task review'}>
        <div><h3>{selected.title}</h3><button type="button" aria-label="Close task review" onClick={() => setReview(false)}><X size={19} /></button></div>
        <small>{sample ? 'Sample task' : selected.timing}</small>
        <p>{selected.review ?? selected.description}</p>
        {selected.taskId && <button className="depth-plan-action" disabled={completing} type="button" onClick={async () => {
          if (!selected.taskId || completing) return;
          setCompleting(true);
          try {
            if (await complete(selected.taskId)) { setMode('live'); setReview(false); return; }
            setReviewError('Could not complete this task. Try again.');
          } catch {
            setReviewError('Could not complete this task. Try again.');
          } finally {
            setCompleting(false);
          }
        }}>{completing ? 'Saving…' : 'Mark complete'}</button>}
        {reviewError && <p role="alert">{reviewError}</p>}
      </div>}
    </div>
  </div>;
}
