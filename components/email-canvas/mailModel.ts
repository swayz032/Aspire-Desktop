export type CanvasMode = 'List' | 'Calendar' | 'Search' | 'Attachments' | 'Contacts' | 'Compose';
export type DocumentKind = 'invoice' | 'agreement' | 'bid' | 'plan' | 'photo' | 'file';
export interface CanvasAttachment { id: string; name: string; kind: DocumentKind; size: string; url?: string; amount?: string }
export interface CanvasMail {
  id: string; account: string; folder: string; sender: string; company: string; email: string; to: string;
  subject: string; body: string; receivedAt: string; unread: boolean; starred: boolean;
  project: string; initials: string; color: string; attachments: CanvasAttachment[]; action?: string;
}
export interface MailScope { account: string; folder: string; date?: string; query?: string }
export type CalendarView = 'Month' | 'Week' | 'Day';
export function replyRecipient(mail: CanvasMail) {
  if (mail.folder !== 'Sent') return { email: mail.email, name: mail.sender };
  const match = mail.to.match(/^\s*(.*?)\s*<([^>]+)>/);
  return match ? { email: match[2].trim(), name: match[1].replace(/^"|"$/g, '').trim() } : { email: mail.to.trim(), name: mail.to.split('@')[0] };
}
export function dateKey(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function calendarDays(year: number, month: number) {
  const start = new Date(year, month, 1);
  start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  const last = new Date(year, month + 1, 0);
  last.setDate(last.getDate() + (7 - last.getDay()) % 7);
  const days: Date[] = [];
  for (const d = new Date(start); d <= last; d.setDate(d.getDate() + 1)) days.push(new Date(d));
  return days;
}
export function filterMail(rows: CanvasMail[], scope: MailScope) {
  const terms = (scope.query || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  return rows.filter(m => {
    if (scope.account !== 'all' && m.account !== scope.account) return false;
    if (scope.folder === 'Starred' ? !m.starred : m.folder !== scope.folder) return false;
    if (scope.date && dateKey(new Date(m.receivedAt)) !== scope.date) return false;
    const haystack = [m.sender, m.company, m.email, m.subject, m.project, m.body, ...m.attachments.map(a => a.name)].join(' ').toLowerCase();
    return terms.every(t => haystack.includes(t));
  }).sort((a,b) => +new Date(b.receivedAt) - +new Date(a.receivedAt));
}
export const friendlyDate = (value: string, options?: Intl.DateTimeFormatOptions) => new Date(value).toLocaleDateString('en-US', options || { month: 'short', day: 'numeric' });
export const mailTime = (value: string) => new Date(value).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
