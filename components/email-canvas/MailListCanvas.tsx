import React, { useMemo } from 'react';
import { ArrowUpRight, CalendarDays, Paperclip, Star, X } from 'lucide-react';
import { dateKey, friendlyDate, mailTime, type CanvasMail } from './mailModel';
import { EmptyState, SenderMark } from './MailPrimitives';

export type ListFilter = 'All mail' | 'Unread' | 'With attachments';
interface Props { folder:string; rows:CanvasMail[]; date:string|null; onClearDate:()=>void; filter:ListFilter; onFilter:(filter:ListFilter)=>void; onOpen:(mail:CanvasMail)=>void; mailboxFilters: React.ReactNode; live?:boolean }
export function MailListCanvas({ folder, rows, date, onClearDate, filter, onFilter, onOpen, mailboxFilters, live = false }: Props) {
  const { groups, count } = useMemo(() => {
    const groups = new Map<string, CanvasMail[]>();
    let count = 0;
    for (const mail of rows) {
      if (filter === 'Unread' && !mail.unread) continue;
      if (filter === 'With attachments' && mail.attachments.length === 0) continue;
      const day = dateKey(new Date(mail.receivedAt));
      if (date && day !== date) continue;
      const group = groups.get(day);
      if (group) group.push(mail);
      else groups.set(day, [mail]);
      count++;
    }
    return { groups, count };
  }, [rows, filter, date]);

  return <section className={`ec-list-canvas${live ? ' ec-list-live' : ''}`} aria-label="Email list">
    <div className="ec-list-tools">
      <div className="ec-list-title">
        <h1>{folder}</h1>
        <span className="ec-list-count" role="status">{count} message{count === 1 ? '' : 's'}</span>
      </div>
      <div className="ec-list-filters">
        {date && <button className="ec-date-chip" onClick={onClearDate}><CalendarDays size={15}/>{friendlyDate(`${date}T12:00:00`)}<X size={14}/><span>All dates</span></button>}
        <div className="ec-segmented" role="group" aria-label="Filter email list">
          {(['All mail', 'Unread', 'With attachments'] as const).map(value => (
            <button key={value} aria-pressed={filter === value} onClick={() => onFilter(value)}>{value}</button>
          ))}
          {mailboxFilters}
        </div>
      </div>
    </div>
    <div className="ec-list-messages" role="region" aria-label="Messages" tabIndex={0}>
    {groups.size ? Array.from(groups, ([day, messages], index) => (
      <section className="ec-list-day" key={day}>
        <h2>{friendlyDate(`${day}T12:00:00`, { weekday: 'long', month: 'long', day: 'numeric' })}</h2>
        {index === 0 && <div className="ec-list-columns" aria-hidden="true"><span>From</span><span>Conversation</span>{!live && <span>Next step</span>}</div>}
        {messages.map(mail => (
          <button className={`ec-list-open ${mail.unread ? 'is-unread' : ''}`} key={mail.id} onClick={() => onOpen(mail)}>
            <span className="ec-list-sender">
              <SenderMark mail={mail}/>
              <span>
                <strong>{live ? mail.sender : mail.company}{mail.unread && <i aria-label="Unread"/>}</strong>
                <span className="ec-list-sender-meta">
                  {live ? (mail.company !== mail.sender && <span title={mail.email}>{mail.company}</span>) : <span>{mail.sender}</span>}
                  <time dateTime={mail.receivedAt}>{mailTime(mail.receivedAt)}</time>
                  {mail.starred ? <Star size={14} fill="currentColor" aria-label="Starred"/> : <ArrowUpRight size={15} aria-hidden="true"/>}
                </span>
              </span>
            </span>
            <span className="ec-list-subject">
              <strong>{mail.subject}</strong>
              {mail.body && <span>{live ? mail.body : mail.body.split('\n\n').slice(1).join(' ') || mail.body}</span>}
              {(mail.project || mail.attachments.length > 0) && <small>{mail.project}{mail.attachments.length > 0 && <span><Paperclip size={13}/>{mail.attachments.length} attachment{mail.attachments.length === 1 ? '' : 's'}</span>}</small>}
            </span>
            {!live && <span className="ec-list-action" hidden={!mail.action}>{mail.action && <span title={mail.action}>{mail.action}</span>}</span>}
          </button>
        ))}
      </section>
    )) : <EmptyState title="Nothing in this view">Change the date or filter to see more of your correspondence.</EmptyState>}
    </div>
  </section>;
}
