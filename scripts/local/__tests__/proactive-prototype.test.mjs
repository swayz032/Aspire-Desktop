import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceReview, beginReview, respondToReview, reviewSettings } from '../../../lib/proactive/review.ts';

const time = Date.parse('2026-11-23T15:00:00Z');
const settings = { ...reviewSettings, timezone: 'America/New_York' };
const briefing = { title: 'Sample review', summary: 'Check payroll readiness', findings: [], simulation: true, requiresOwner: true };
const available = { workspace: 'finance', available: true, busy: false, tab: 'one' };
const event = { id: 'finance-preview-v1', agent: 'finn', workspace: 'finance', briefing };
const start = () => beginReview(null, event, settings, time);

test('workspace readiness schedules one review and rings within Finance only when ready', () => {
  const review = start();
  assert.equal(review.task.status, 'analyzing');
  assert.equal(beginReview(review, event, settings, time + 1), review);
  assert.equal(advanceReview(review, available, settings, time + 29_999), review);
  const ringing = advanceReview(review, available, settings, time + 30_000);
  assert.equal(ringing.call.status, 'ringing');
  assert.equal(ringing.task.status, 'ready');
  assert.equal(ringing.call.ownerTab, 'one');
  assert.equal(advanceReview(ringing, {...available, tab:'two'}, settings, time + 30_001), ringing);
  assert.equal(respondToReview(ringing, 'accept', 'two', time + 30_001), ringing);
  assert.equal(respondToReview(ringing, 'accept', 'one', time + 30_001).call.status, 'accepted');
});

test('leaving Finance delivers one notification and never rings when returning', () => {
  const departed = advanceReview(start(), {...available, workspace:'home'}, settings, time + 30_000);
  assert.equal(departed.call.status, 'notified');
  assert.equal(departed.notice.unread, true);
  assert.equal(advanceReview(departed, available, settings, time + 90_000), departed);
  assert.equal(respondToReview(departed, 'view', 'one', time + 90_001).notice.unread, false);
});

test('declining, missing and postponing preserve the analysis', () => {
  const ready = time + 30_000;
  const ringing = advanceReview(start(), available, settings, ready);
  const declined = respondToReview(ringing, 'decline', 'one', ready + 100);
  assert.equal(declined.call.status, 'declined');
  assert.equal(declined.task.briefing, briefing);
  assert.equal(advanceReview(declined, available, settings, ready + 3_600_000), declined);
  assert.equal(advanceReview(ringing, available, settings, ringing.call.ringUntil).call.status, 'missed');
  const reminder = respondToReview(ringing, '15m', 'one', ready + 100);
  assert.equal(reminder.call.status, 'postponed');
  assert.equal(advanceReview(reminder, available, settings, reminder.call.dueAt).call.status, 'ringing');
});

test('owner availability, existing sessions, quiet hours and calling authorization gate ringing', () => {
  assert.equal(beginReview(null, {...event, agent: 'nora'}, settings, time), null);
  const ready = time + 30_000;
  const busy = advanceReview(start(), {...available, busy:true}, settings, ready);
  assert.equal(busy.call.status, 'awaiting');
  assert.equal(advanceReview(busy, available, settings, ready + 1).call.status, 'ringing');
  const quiet = Date.parse('2026-11-24T02:00:00Z');
  const quietReview = advanceReview(start(), available, settings, quiet);
  assert.equal(quietReview.call.status, 'notified');
  assert.equal(advanceReview(start(), {...available, available:false}, settings, ready).call.status, 'notified');
});
