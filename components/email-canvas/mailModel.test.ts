import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarDays, dateKey, filterMail, replyRecipient, type CanvasMail } from './mailModel';

const mail = (id: string, account: string, date: string, overrides: Partial<CanvasMail> = {}): CanvasMail => ({ id, account, folder: 'Inbox', sender: 'Maya Chen', company: 'Cedar Ridge Construction', email: 'maya@example.com', to: 'alex@example.com', subject: 'Oakwood Plaza scope', body: 'Please review the revised roofing scope.', receivedAt: date, unread: true, starred: false, project: 'Oakwood Plaza', initials: 'CR', color: '#bcd1cc', attachments: [], ...overrides });
const rows = [mail('a', 'gmail', '2026-11-14T10:00:00'), mail('b', 'business', '2026-11-13T09:00:00'), mail('c', 'gmail', '2026-11-14T11:00:00', { folder: 'Sent', starred: true })];
test('account, folder and day scope do not leak matching subjects', () => {
  assert.deepEqual(filterMail(rows, { account: 'gmail', folder: 'Inbox', date: '2026-11-14' }).map(m => m.id), ['a']);
  assert.equal(filterMail(rows, { account: 'business', folder: 'Inbox', date: '2026-11-14' }).length, 0);
});
test('search matches company, project and filename without changing scope', () => {
  const withFile = [mail('doc', 'business', '2026-11-14T09:00:00', { attachments: [{ id: 'p1', name: 'roofing-bid.pdf', kind: 'bid', size: '145 KB' }] })];
  assert.equal(filterMail(withFile, { account: 'all', folder: 'Inbox', query: 'Cedar roofing' }).length, 1);
  assert.equal(filterMail(withFile, { account: 'gmail', folder: 'Inbox', query: 'roofing' }).length, 0);
  assert.equal(filterMail(withFile, { account: 'all', folder: 'Inbox', query: 'nonexistent' }).length, 0);
});
test('calendar spans complete Monday-first weeks including leap day', () => {
  const days = calendarDays(2024, 1);
  assert.equal(days.length % 7, 0);
  assert.equal(days[0].getDay(), 1);
  assert.ok(days.some(d => dateKey(d) === '2024-02-29'));
});
test('starred view preserves account restriction and local date keys', () => {
  assert.deepEqual(filterMail(rows, { account: 'gmail', folder: 'Starred' }).map(m => m.id), ['c']);
  assert.equal(dateKey(new Date(2026, 10, 14, 23, 59)), '2026-11-14');
});
test('reply addresses the correspondent for received and outgoing mail', () => {
  assert.deepEqual(replyRecipient(rows[0]), { email:'maya@example.com', name:'Maya Chen' });
  assert.deepEqual(replyRecipient(mail('sent','gmail','2026-11-14T10:00:00',{folder:'Sent',email:'alex@example.com',to:'Maya Chen <maya@example.com>'})), { email:'maya@example.com', name:'Maya Chen' });
});
