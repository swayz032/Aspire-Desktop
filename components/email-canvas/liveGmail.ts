import type { MailAttachment, MailDetail, MailThread } from '@/types/mail';
import type { CanvasAttachment, CanvasMail } from './mailModel';

const senderColors = ['#8ac7ed', '#f3ce83', '#83d6bc', '#c6b5ed', '#eeb28e'];

function snippetText(snippet: string) {
  if (!snippet.includes('&') || typeof document === 'undefined') return snippet;
  const template = document.createElement('template');
  template.innerHTML = snippet.replace(/</g, '&lt;');
  return template.content.textContent ?? snippet;
}

function canvasAttachment(file: MailAttachment): CanvasAttachment {
  return { id: file.id, name: file.name, size: file.size, kind: file.type.startsWith('image/') ? 'photo' : 'file' };
}

export function fromGmailThread(thread: MailThread): CanvasMail {
  const labels = thread.labelIds ?? [];
  const sender = thread.senderName || thread.senderEmail || 'Unknown sender';
  const domain = thread.senderEmail.includes('@') ? thread.senderEmail.split('@').at(-1) ?? '' : '';
  const initials = sender.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const address = (thread.senderEmail || sender).toLowerCase();
  const colorIndex = [...address].reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) % senderColors.length, 0);
  return {
    id: thread.id,
    account: 'gmail',
    folder: labels.includes('INBOX') ? 'Inbox' : labels.includes('SENT') ? 'Sent' : 'Archive',
    sender,
    company: domain || sender,
    email: thread.senderEmail,
    to: thread.recipients.join(', '),
    subject: thread.subject,
    body: snippetText(thread.preview).replace(/\s+/g, ' ').trim(),
    receivedAt: thread.timestamp,
    unread: thread.unread,
    starred: labels.includes('STARRED'),
    project: '',
    initials,
    color: senderColors[colorIndex],
    attachments: (thread.attachmentSummaries ?? []).map(canvasAttachment),
  };
}

function plainText(content: string) {
  if (!/<(?:!doctype|\/?(?:html|body|div|p|br|table|span|a)\b)/i.test(content)) return content;
  // A template keeps message markup inert. Only extracted text reaches the workspace.
  const template = document.createElement('template');
  template.innerHTML = content;
  template.content.querySelectorAll('script,style,head,noscript').forEach(node => node.remove());
  template.content.querySelectorAll('br,div,p,tr').forEach(node => node.after(document.createTextNode('\n')));
  return (template.content.textContent ?? '').trim().replace(/\n{3,}/g, '\n\n');
}

export function withGmailDetail(mail: CanvasMail, detail: MailDetail): CanvasMail {
  const body = detail.messages.map(message => plainText(message.content)).filter(Boolean).join('\n\n');
  const attachments = detail.messages.flatMap(message => message.attachments.map(canvasAttachment));
  return { ...mail, body: body || mail.body, attachments };
}
