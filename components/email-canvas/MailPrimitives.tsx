import React from 'react';
import { ArrowUpRight, FileText, Paperclip, Star } from 'lucide-react';
import { friendlyDate, mailTime, type CanvasMail, type CanvasAttachment } from './mailModel';

export function SenderMark({ mail }: { mail: CanvasMail }) {
  return <span className="ec-sender-mark" style={{ '--sender-color': mail.color } as React.CSSProperties}>{mail.initials}</span>;
}
export function MailRow({ mail, onOpen }: { mail: CanvasMail; onOpen: (mail: CanvasMail) => void }) {
  return <button className={`ec-mail-row ${mail.unread ? 'is-unread' : ''}`} onClick={() => onOpen(mail)}>
    <SenderMark mail={mail}/><span className="ec-row-content"><span className="ec-row-company">{mail.company}{mail.unread && <i aria-label="Unread"/>}</span><strong>{mail.subject}</strong><span className="ec-row-excerpt">{mail.body.replace(/\n/g,' ')}</span><span className="ec-row-tags"><span>{mail.project || mail.sender}</span>{mail.attachments.length > 0 && <span><Paperclip size={12}/>{mail.attachments.length} attachment{mail.attachments.length > 1 ? 's' : ''}</span>}{mail.action && <span className="ec-amber-text">{mail.action}</span>}</span></span>
    <span className="ec-row-end"><time>{friendlyDate(mail.receivedAt)}</time><span>{mailTime(mail.receivedAt)}</span>{mail.starred ? <Star size={14} fill="currentColor"/> : <ArrowUpRight size={16}/>}</span>
  </button>;
}
export function EmptyState({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="ec-empty"><FileText size={27} strokeWidth={1}/><h3>{title}</h3><p>{children}</p></div>;
}
export function DocumentArtwork({ attachment: a, mail, large = false }: { attachment: CanvasAttachment; mail: CanvasMail; large?: boolean }) {
  if(a.kind==='photo')return <div className={`ec-photo-preview ${large?'ec-photo-large':''}`}><img src={a.url} alt="Illustrative aerial view of delivery access and loading bays"/><span>Illustrative project photo</span></div>;
  return <div className={`ec-paper ec-paper-${a.kind} ${large ? 'ec-paper-large' : ''}`} aria-label={`${a.name} sample document preview`}>
    <div className="ec-paper-brand"><b>{mail.initials}<span>.</span></b><span>{mail.company}<small>Project correspondence</small></span><em>{a.kind === 'agreement' ? 'Service agreement' : a.kind === 'invoice' ? 'Invoice' : a.kind === 'plan' ? 'Drawing set' : 'Bid invitation'}</em></div>
    {a.kind === 'invoice' ? <><span className="ec-paper-label">Amount due</span><strong className="ec-paper-amount">{a.amount || '$2,450.00'}</strong><div className="ec-paper-meta"><span>INV-2048</span><span>Due Nov 16, 2026</span></div><div className="ec-paper-rule"/><p className="ec-paper-project">{mail.project}</p><div className="ec-line-item"><span>Roofing materials</span><span>$1,800.00</span></div><div className="ec-line-item"><span>Delivery & accessories</span><span>$650.00</span></div><div className="ec-paper-total"><span>Total · USD</span><b>{a.amount || '$2,450.00'}</b></div><div className="ec-paper-stamp">Delivery confirmed for November 16</div></> : a.kind === 'plan' ? <><span className="ec-paper-label">{mail.project} / Revision C</span><div className="ec-blueprint"><svg viewBox="0 0 280 175" fill="none" aria-hidden="true"><path d="M20 20H260V150H20Z M95 20V85H20 M95 85H190V150 M190 20V85H260 M95 110H130V150 M225 85V120H260"/><path d="M10 5H270M5 10V160M20 165H260" strokeDasharray="3 3"/><path d="M35 35H75V65H35ZM110 35H170V65H110ZM210 35H245V65H210Z"/><circle cx="150" cy="110" r="15"/></svg></div><h3>Roof detail A-204</h3><div className="ec-paper-meta"><span>Issued for review</span><span>Rev. C</span></div><div className="ec-paper-rule"/><p>Exterior assembly & parapet connection</p></> : <><span className="ec-paper-label">{a.kind === 'agreement' ? 'Prepared for Northline Build' : 'Exterior package / Phase two'}</span><h3>{mail.project}</h3><p className="ec-document-subtitle">{a.kind === 'agreement' ? 'Project service agreement' : 'Invitation to bid'}</p><div className="ec-paper-rule"/><p><b>{a.kind === 'agreement' ? '01  Scope of services' : 'Project overview'}</b></p><p>Exterior works, project coordination and delivery milestones for the Oakwood Plaza development.</p><div className="ec-faux-lines"><i/><i/><i/></div><p><b>{a.kind === 'agreement' ? '02  Schedule & terms' : 'Submission requirements'}</b></p><p>{a.kind === 'agreement' ? 'Version 3 · Updated November 13, 2026' : 'Submit by November 20, 2026 · 3 PM Eastern'}</p><div className="ec-signature-line">{a.kind === 'agreement' ? 'Authorized signature' : 'Northline Build / Scope review'}</div></>}
    <div className="ec-paper-foot"><span>Illustrative document</span><span>1 / 1</span></div>
  </div>;
}
