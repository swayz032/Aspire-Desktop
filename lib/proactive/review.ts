import type { FinnFinanceBriefing } from './financeAnalysis';

const MINUTE = 60_000;
export const reviewDurations = [0, 5, 30, 60, 120] as const;
export const reminderOptions = ['15m', '30m', '1h', 'laterToday'] as const;
export type ReminderOption = typeof reminderOptions[number];
export type ReviewAction = 'accept' | 'decline' | 'view' | 'dismiss' | 'complete' | ReminderOption;
export type CallStatus = 'queued' | 'awaiting' | 'ringing' | 'accepted' | 'declined' | 'missed' | 'postponed' | 'notified' | 'completed';

export type ReviewSettings = {
  duration: typeof reviewDurations[number];
  automatic: boolean;
  ringtone: boolean;
  quietStart: number;
  quietEnd: number;
  timezone: string;
  cooldownMinutes: number;
  ringSeconds: number;
};

export const reviewSettings: ReviewSettings = {
  duration: 30, automatic: true, ringtone: true, quietStart: 20, quietEnd: 7,
  timezone: 'UTC', cooldownMinutes: 60, ringSeconds: 32,
};

export type ReviewEnvironment = { workspace: 'finance' | 'home' | 'other'; available: boolean; busy: boolean; tab: string };
export type WorkspaceReady = { id: string; agent: string; workspace: ReviewEnvironment['workspace']; briefing: FinnFinanceBriefing };
export type ReviewState = {
  version: 1;
  id: string;
  task: { status: 'analyzing' | 'ready'; dueAt: number; briefing: FinnFinanceBriefing };
  call: { status: CallStatus; dueAt?: number; ringUntil?: number; ownerTab?: string; lastRingAt?: number; reminder?: boolean };
  notice?: { unread: boolean; createdAt: number };
  log: { at: number; message: string }[];
};

function withLog(state: ReviewState, at: number, message: string): ReviewState {
  return { ...state, log: [...state.log.slice(-29), { at, message }] };
}

export function beginReview(state: ReviewState | null, event: WorkspaceReady, settings: ReviewSettings, now: number) {
  if (event.agent !== 'finn' || event.workspace !== 'finance' || !event.briefing.simulation || state) return state;
  return withLog({
    version: 1, id: event.id,
    task: { status: 'analyzing', dueAt: now + settings.duration * 1000, briefing: event.briefing },
    call: { status: 'queued' }, log: [],
  }, now, 'Finance sample populated. Finn review assigned.');
}

function quietHour(now: number, settings: ReviewSettings) {
  const hourOptions = { hour: '2-digit', hourCycle: 'h23' } as const;
  let hour: number;
  try {
    hour = Number(new Intl.DateTimeFormat('en-US', { ...hourOptions, timeZone: settings.timezone }).format(now));
  } catch {
    hour = Number(new Intl.DateTimeFormat('en-US', hourOptions).format(now));
  }
  const { quietStart, quietEnd } = settings;
  return quietStart <= quietEnd ? hour >= quietStart && hour < quietEnd : hour >= quietStart || hour < quietEnd;
}

function nextAvailableHour(now: number, settings: ReviewSettings) {
  let candidate = Math.floor(now / MINUTE) * MINUTE + MINUTE;
  while (candidate < now + 26 * 60 * MINUTE && quietHour(candidate, settings)) candidate += 15 * MINUTE;
  return candidate;
}

function notify(state: ReviewState, now: number, message: string, status: CallStatus = 'notified') {
  return withLog({ ...state, call: { status, lastRingAt: state.call.lastRingAt }, notice: { unread: true, createdAt: now } }, now, message);
}

export function advanceReview(state: ReviewState, owner: ReviewEnvironment, settings: ReviewSettings, now: number): ReviewState {
  if (state.task.status === 'analyzing') {
    if (now < state.task.dueAt) return state;
    state = withLog({ ...state, task: { ...state.task, status: 'ready' } }, now, 'Finn saved the finance briefing.');
  }
  const call = state.call;
  if (call.status === 'ringing') {
    if (now >= (call.ringUntil ?? now)) return notify(state, now, 'The incoming call went unanswered.', 'missed');
    if (call.ownerTab === owner.tab && (owner.workspace !== 'finance' || owner.busy || !owner.available)) {
      return notify(state, now, 'The owner became unavailable during the call.', 'missed');
    }
    return state;
  }
  if (!['queued', 'awaiting', 'postponed'].includes(call.status) || (call.dueAt ?? 0) > now) return state;
  if (!settings.automatic || !state.task.briefing.requiresOwner) return notify(state, now, 'Briefing delivered without ringing.');
  if (!owner.available || owner.workspace !== 'finance') return notify(state, now, 'The owner was unavailable in Finance Hub. Briefing delivered.');
  if (quietHour(now, settings)) {
    if (!call.reminder) return notify(state, now, 'Quiet hours active. Briefing delivered.');
    return withLog({ ...state, call: { ...call, dueAt: nextAvailableHour(now, settings) } }, now, 'Reminder deferred during quiet hours.');
  }
  if (owner.busy) {
    if (call.status === 'awaiting' && call.dueAt === undefined) return state;
    return withLog({ ...state, call: { status: 'awaiting', lastRingAt: call.lastRingAt, reminder: call.reminder } }, now, 'Waiting for the active session to end.');
  }
  const eligibleAt = (call.lastRingAt ?? -Infinity) + settings.cooldownMinutes * MINUTE;
  if (!call.reminder && now < eligibleAt) {
    return withLog({ ...state, call: { ...call, status: 'awaiting', dueAt: eligibleAt } }, now, 'Waiting for the call cooldown.');
  }
  return withLog({
    ...state, call: { status: 'ringing', ownerTab: owner.tab, ringUntil: now + settings.ringSeconds * 1000, lastRingAt: now },
  }, now, 'Finn is ringing in Finance Hub.');
}

export function nextReviewWake(state: ReviewState | null) {
  if (!state) return undefined;
  if (state.task.status === 'analyzing') return state.task.dueAt;
  return state.call.status === 'ringing' ? state.call.ringUntil : state.call.dueAt;
}

export function respondToReview(state: ReviewState, action: ReviewAction, tab: string, now: number): ReviewState {
  if (state.task.status !== 'ready') return state;
  const call = state.call;
  if (action === 'complete') {
    if (call.status !== 'accepted') return state;
    return withLog({ ...state, call: { ...call, status: 'completed' } }, now, 'Owner finished the briefing.');
  }
  if (call.status !== 'ringing' || call.ownerTab !== tab || now >= (call.ringUntil ?? now)) {
    return action === 'view' && state.notice?.unread ? { ...state, notice: { ...state.notice, unread: false } } : state;
  }
  const lastRingAt = call.lastRingAt;
  const delay = { '15m': 15, '30m': 30, '1h': 60, laterToday: 120 };
  if (action in delay) {
    return withLog({
      ...state, call: { status: 'postponed', lastRingAt, reminder: true, dueAt: now + delay[action as ReminderOption] * MINUTE },
    }, now, 'Owner scheduled a reminder.');
  }
  const status = action === 'accept' || action === 'view' ? 'accepted' : action === 'decline' ? 'declined' : 'missed';
  return withLog({
    ...state, call: { status, lastRingAt },
    notice: { createdAt: state.notice?.createdAt ?? now, unread: status === 'missed' },
  }, now, status === 'accepted' ? 'Owner opened the briefing.' : `The call was ${status}. The briefing is saved.`);
}
