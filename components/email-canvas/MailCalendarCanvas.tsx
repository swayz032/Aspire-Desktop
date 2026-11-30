import React, { useMemo } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { calendarDays, dateKey, friendlyDate, type CalendarView, type CanvasMail } from './mailModel';
import { EmptyState, MailRow } from './MailPrimitives';

interface Props { rows: CanvasMail[]; date: string | null; onDate: (date: string | null) => void; onOpen: (m: CanvasMail) => void; today: Date; month:Date; setMonth:(date:Date)=>void; view:CalendarView; setView:(view:CalendarView)=>void; source?: 'email' | 'office' }
export function MailCalendarCanvas({ rows, date, onDate, onOpen, today, month, setMonth, view, setView, source = 'email' }: Props) {
  const itemLabel = source === 'office' ? 'message' : 'email';
  const countLabel = (count: number) => `${count} ${itemLabel}${count === 1 ? '' : 's'}`;
  const days = calendarDays(month.getFullYear(), month.getMonth());
  const selected = date ? new Date(`${date}T12:00:00`) : today;
  const start = new Date(selected); start.setDate(start.getDate() - (start.getDay() + 6) % 7);
  const week = Array.from({length:7}, (_, i) => {const d = new Date(start); d.setDate(d.getDate()+i); return d;});
  const mailByDay = useMemo(() => {
    const grouped = new Map<string, CanvasMail[]>();
    for (const mail of rows) {
      const key = dateKey(new Date(mail.receivedAt));
      const existing = grouped.get(key);
      if (existing) existing.push(mail);
      else grouped.set(key, [mail]);
    }
    return grouped;
  }, [rows]);
  const dayRows = mailByDay.get(dateKey(selected)) ?? [];
  const backToCalendar = () => {
    setView('Month');
    onDate(null);
  };
  const shift = (direction: number) => {
    if (view === 'Month') {setMonth(new Date(month.getFullYear(),month.getMonth()+direction,1)); onDate(null);}
    else {const d = new Date(selected); d.setDate(d.getDate()+direction*(view === 'Week' ? 7 : 1)); onDate(dateKey(d)); setMonth(new Date(d.getFullYear(),d.getMonth(),1));}
  };
  return <section className="ec-calendar" aria-label={source === 'office' ? 'Office message calendar' : 'Email calendar'}>
    <div className="ec-canvas-heading"><div><h1>{view === 'Month' ? month.toLocaleDateString('en-US',{month:'long'}) : friendlyDate(`${dateKey(selected)}T12:00:00`,{month:'long',day:'numeric'})}<span>{view === 'Month' ? month.getFullYear() : selected.toLocaleDateString('en-US',{weekday:'long'})}</span></h1></div>
      <div className="ec-calendar-controls"><div className="ec-segmented" aria-label="Calendar view">{(['Month','Week','Day'] as const).map(v => <button key={v} aria-pressed={view===v} onClick={() => {setView(v); if(v!=='Month'&&!date) onDate(dateKey(today)); if(v==='Month') onDate(null);}}>{v}</button>)}</div><div className="ec-date-controls"><button onClick={() => {setMonth(new Date(today.getFullYear(),today.getMonth(),1));onDate(view==='Month'?null:dateKey(today));}}>Today</button><button aria-label="Previous period" onClick={() => shift(-1)}><ChevronLeft size={17}/></button><button aria-label="Next period" onClick={() => shift(1)}><ChevronRight size={17}/></button></div></div>
    </div>
    {view === 'Month' ? <><div className="ec-weekdays">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <span key={d}>{d}</span>)}</div><div className="ec-month-grid">{days.map(d => {
      const key = dateKey(d);
      const mail = mailByDay.get(key) ?? [];
      const isToday = key === dateKey(today);
      const classes = [
        'ec-day',
        d.getMonth() !== month.getMonth() && 'is-outside',
        isToday && 'is-today',
        mail.length > 0 && 'has-mail',
        mail.length > 1 && 'has-multiple',
      ].filter(Boolean).join(' ');
      return (
        <button key={key} className={classes}
          aria-label={`${friendlyDate(`${key}T12:00:00`, { month: 'long', day: 'numeric' })}, ${countLabel(mail.length)}`}
          onClick={() => { onDate(key); setView('Day'); }}>
          <span className="ec-day-top">
            <time dateTime={key}>{d.getDate()}</time>
            {mail.some(message => message.unread) && <i/>}
            {mail.length > 0 && <small className="ec-day-count">{mail.length}<span> {itemLabel}{mail.length !== 1 ? 's' : ''}</span></small>}
          </span>
          <span className="ec-day-mail">
            {mail.slice(0, 3).map(message => (
              <span key={message.id} title={message.subject} style={{ '--sender-color': message.color } as React.CSSProperties}>
                <b>{message.company}</b>
                <span className="ec-calendar-sender-mobile">{message.initials}</span>
                {mail.length === 1 && <span className="ec-calendar-subject">{message.subject}</span>}
              </span>
            ))}
          </span>
        </button>
      );
    })}</div><div className="ec-calendar-note"><span><i/>{source === 'office' ? 'Unread Office messages' : 'Unread correspondence'}</span><span>Received dates · {Intl.DateTimeFormat().resolvedOptions().timeZone}</span></div></> : <motion.div initial={{opacity:0}} animate={{opacity:1}} className="ec-day-view"><button className="ec-text-button" onClick={backToCalendar}><ArrowLeft size={15}/>Back to calendar</button>{view==='Week'&&<div className="ec-week-strip">{week.map(d=><button key={dateKey(d)} aria-pressed={dateKey(d)===dateKey(selected)} onClick={()=>onDate(dateKey(d))}><span>{d.toLocaleDateString('en-US',{weekday:'short'})}</span><strong>{d.getDate()}</strong><small>{countLabel(mailByDay.get(dateKey(d))?.length ?? 0)}</small></button>)}</div>}<div className="ec-list-heading"><h2>{dayRows.length} message{dayRows.length === 1 ? '' : 's'}</h2></div>{dayRows.length?dayRows.map(m=><MailRow key={m.id} mail={m} onOpen={onOpen}/>):<EmptyState title="A clear day">{source === 'office' ? 'No Office messages on this date. Choose another day or go back to the calendar.' : 'No emails in this mailbox view for this date. Choose another day or go back to the calendar.'}</EmptyState>}</motion.div>}
  </section>;
}
