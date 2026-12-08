/**
 * Sample data for the Service Hub Overview Tim rail.
 *
 * Every record here is illustrative. The workspace panel labels itself
 * "Sample" until this module is replaced by Tim's real task feed
 * (orchestrator receipts + approval queue). Do not import this anywhere
 * that presents data as real.
 */

export type CoworkerId = 'eli' | 'sarah' | 'finn' | 'clara' | 'quinn' | 'nora' | 'ava';

export interface Coworker {
  id: CoworkerId;
  name: string;
  role: string;
  /** Canonical agent photo (assets/avatars), resolved to a URI at render. */
  avatar: number;
}

/** Tim's face crop from assets/agents/tim/tim-portrait.png. */
export const TIM_AVATAR: number = require('@/assets/agents/tim/tim-avatar.png');

export const COWORKERS: Record<CoworkerId, Coworker> = {
  eli: { id: 'eli', name: 'Eli', role: 'Inbox', avatar: require('@/assets/avatars/eli.png') },
  sarah: { id: 'sarah', name: 'Sarah', role: 'Front Desk', avatar: require('@/assets/avatars/sarah.png') },
  finn: { id: 'finn', name: 'Finn', role: 'Finance', avatar: require('@/assets/avatars/finn.png') },
  clara: { id: 'clara', name: 'Clara', role: 'Legal', avatar: require('@/assets/avatars/clara.png') },
  quinn: { id: 'quinn', name: 'Quinn', role: 'Invoicing', avatar: require('@/assets/avatars/quinn.png') },
  nora: { id: 'nora', name: 'Nora', role: 'Conference', avatar: require('@/assets/avatars/nora.png') },
  ava: { id: 'ava', name: 'Ava', role: 'Chief of Staff', avatar: require('@/assets/avatars/ava.png') },
};

export type TimTaskStatus = 'active' | 'needs-you' | 'completed';

export interface TimTask {
  id: string;
  status: TimTaskStatus;
  title: string;
  /** Job / customer context, one short line. */
  context: string;
  with: CoworkerId[];
  /** Active: progress step label. Needs you: what is being asked. Completed: time. */
  detail: string;
  /** Active tasks only: completed steps / total steps. */
  progress?: { done: number; total: number };
  /** Needs-you tasks only: the action the owner takes. */
  action?: string;
}

export const TIM_TASKS: TimTask[] = [
  {
    id: 'a1', status: 'active', title: 'Rescheduling Henderson AC install',
    context: 'Moving to Thursday, 8–11 AM', with: ['sarah'],
    detail: 'Confirming with customer', progress: { done: 2, total: 3 },
  },
  {
    id: 'a2', status: 'active', title: 'Collecting deposit on Ruiz panel upgrade',
    context: 'Invoice #1042 · $1,850', with: ['quinn', 'finn'],
    detail: 'Reminder sent', progress: { done: 1, total: 3 },
  },
  {
    id: 'a3', status: 'active', title: 'Sorting supplier quotes for Oakridge remodel',
    context: '4 quotes in · 2 pending', with: ['eli'],
    detail: 'Comparing lead times', progress: { done: 3, total: 4 },
  },
  {
    id: 'a4', status: 'active', title: 'Drafting change order for Bayview kitchen',
    context: 'Cabinet upgrade · +$3,200', with: ['clara'],
    detail: 'Terms under review', progress: { done: 1, total: 2 },
  },
  {
    id: 'n1', status: 'needs-you', title: 'Approve Bayview kitchen estimate',
    context: '$24,600 · ready to send', with: ['finn', 'clara'],
    detail: 'Profit checked: 31% of the job', action: 'Review',
  },
  {
    id: 'n2', status: 'needs-you', title: 'Send Ruiz final invoice',
    context: '$1,850 · due on completion', with: ['quinn'],
    detail: 'Job marked complete today', action: 'Approve',
  },
  {
    id: 'n3', status: 'needs-you', title: 'Confirm Tuesday site walk with GC',
    context: 'Lakeview addition · 9:30 AM', with: ['nora', 'sarah'],
    detail: 'GC proposed the time', action: 'Confirm',
  },
  {
    id: 'c1', status: 'completed', title: 'Booked 3 maintenance visits from missed calls',
    context: 'All confirmed by text', with: ['sarah'], detail: '9:42 AM',
  },
  {
    id: 'c2', status: 'completed', title: 'Reconciled May job costs',
    context: '38 jobs · 0 mismatches', with: ['finn'], detail: '8:15 AM',
  },
  {
    id: 'c3', status: 'completed', title: 'Filed signed Henderson contract',
    context: 'Countersigned and stored', with: ['clara'], detail: 'Yesterday',
  },
  {
    id: 'c4', status: 'completed', title: 'Sent 12 appointment reminders',
    context: 'For this week’s service calls', with: ['eli', 'ava'], detail: 'Yesterday',
  },
];
