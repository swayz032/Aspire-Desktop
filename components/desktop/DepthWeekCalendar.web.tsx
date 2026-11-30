import React, { useMemo, useState } from 'react';
import { ArrowUpRight, BarChart3, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock3, MapPin, Pencil, Plus, Users, Video, X } from 'lucide-react';
import { rowToCalendarEvent, useRealtimeCalendarEvents, type CalendarEvent } from '@/hooks/useRealtimeCalendarEvents';
import { useAuthFetch } from '@/lib/authenticatedFetch';
import { useSupabase } from '@/providers';

const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
const fullDate = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const monthTitle = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
const types: Record<CalendarEvent['type'], string> = {
  meeting: 'Meeting', task: 'Task', reminder: 'Reminder', call: 'Call', deadline: 'Deadline', other: 'Other',
};
const sources = { all: 'All calendars', office: 'Office calendar', bookings: 'Bookings' } as const;
type View = 'month' | 'week' | 'day';
type Source = keyof typeof sources;
const portraits: Record<string, string> = {
  Ava: '/finance-workspace/team/ava-96.webp',
  Finn: '/finance-workspace/team/finn-96.webp',
  Eli: '/finance-workspace/team/eli-96.webp',
};

function addDays(date: Date, offset: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset);
}
function weekStart(date: Date) {
  return addDays(date, -((date.getDay() + 6) % 7));
}
function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(value => String(value).padStart(2, '0')).join('-');
}
function eventDate(event: CalendarEvent) {
  return event.startAt && !event.isAllDay ? dateKey(new Date(event.startAt)) : event.date;
}
function eventMinute(event: CalendarEvent) {
  if (event.isAllDay) return -1;
  if (event.startAt) {
    const date = new Date(event.startAt);
    return date.getHours() * 60 + date.getMinutes();
  }
  const match = event.time.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!match) return 0;
  return (Number(match[1]) % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0)) * 60 + Number(match[2]);
}

function eventDuration(event: CalendarEvent) {
  if (event.isAllDay) return 0;
  if (event.endAt && event.startAt) {
    const duration = (Date.parse(event.endAt) - Date.parse(event.startAt)) / 60_000;
    if (Number.isFinite(duration) && duration > 0) return duration;
  }
  return Math.max(0, parseInt(event.duration ?? '', 10) || 0);
}

function monthDays(date: Date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const start = weekStart(first);
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

function moveMonth(date: Date, step: number) {
  return new Date(date.getFullYear(), date.getMonth() + step, 1);
}

function showSamplesOnOpen() {
  if (typeof window === 'undefined') return false;
  return ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname) ||
    new URLSearchParams(window.location.search).get('workspacePreview') === '1';
}

function Attendees({ event, sample, limit = 3 }: { event: CalendarEvent; sample: boolean; limit?: number }) {
  const names = event.participants ?? [];
  if (!names.length) return null;
  return <span className="depth-attendees" aria-label={names.join(', ')}>
    {names.slice(0, limit).map((name, index) => {
      const photo = sample ? portraits[name] : undefined;
      const initials = name.split(/[\s._@-]+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase();
      return <span key={`${name}-${index}`} title={name} data-tone={index % 3}>
        {photo ? <img src={photo} alt="" draggable={false} /> : initials}
      </span>;
    })}
    {names.length > limit && <small>+{names.length - limit}</small>}
  </span>;
}

const examples: [number, number, string, CalendarEvent['type'], number][] = [
  [0, 8, 'Crew kickoff', 'meeting', 60], [0, 13, 'Site walkthrough', 'task', 90],
  [1, 9, 'Riverside estimate', 'task', 120], [1, 14, 'Client check-in', 'call', 60],
  [2, 8, 'Materials delivery', 'reminder', 90], [2, 11, 'Proposal due', 'deadline', 120],
  [3, 9, 'Production meeting', 'meeting', 90], [3, 13, 'Exterior inspection', 'task', 120],
  [4, 8, 'Project handoff', 'meeting', 60], [4, 12, 'Progress billing', 'deadline', 90],
  [5, 10, 'Site access call', 'call', 90], [6, 9, 'Equipment check', 'reminder', 90],
  [0, 15, 'Project schedule review', 'meeting', 90], [3, 16, 'Supplier check-in', 'call', 60],
  [4, 17, 'Estimate follow-up', 'task', 60],
];
function sampleEvents(week: Date): CalendarEvent[] {
  return examples.map(([offset, hour, title, type, duration], index) => {
    const date = addDays(week, offset);
    date.setHours(hour);
    return { id: `sample-${index}`, date: dateKey(date), startAt: date.toISOString(), title, type, calendar: 'office',
      participants: index % 4 === 0 ? ['Ava', 'Finn', 'Eli'] : index % 4 === 2 ? ['Ava', 'Eli'] : [],
      location: index % 4 === 0 ? 'Project office' : undefined,
      time: date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }), duration: `${duration} min` };
  });
}

const hourFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
function hourLabel(hour: number) {
  return hourFormat.format(new Date(2020, 0, 1, hour));
}
function timeRange(event: CalendarEvent) {
  if (event.isAllDay) return 'All day';
  const duration = eventDuration(event);
  if (!event.startAt || !duration) return event.time;
  const end = new Date(Date.parse(event.startAt) + duration * 60_000);
  return `${event.time} – ${hourFormat.format(end)}`;
}
function positionedEvents(events: CalendarEvent[]) {
  const lanes: number[] = [];
  return events.map(event => {
    const start = eventMinute(event);
    const end = Math.min(1440, start + (eventDuration(event) || 30));
    let lane = lanes.findIndex(freeAt => freeAt <= start);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = end;
    return { event, start, end, lane };
  }).map(item => ({ ...item, laneCount: lanes.length }));
}

function EventEditor({ mode, event, date, onClose, onSave }: {
  mode: 'add' | 'edit' | 'note'; event?: CalendarEvent; date: Date; onClose: () => void; onSave: (event: CalendarEvent) => void;
}) {
  const { authenticatedFetch } = useAuthFetch();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const start = event?.startAt ? new Date(event.startAt) : new Date(date.getFullYear(), date.getMonth(), date.getDate(), 9);
  const time = [start.getHours(), start.getMinutes()].map(value => String(value).padStart(2, '0')).join(':');
  const title = mode === 'add' ? 'New event' : mode === 'edit' ? 'Edit event' : 'Event note';
  return <form className="depth-event-editor" onSubmit={async submit => {
    submit.preventDefault();
    if (saving) return;
    const fields = new FormData(submit.currentTarget);
    const description = String(fields.get('description') ?? '');
    const payload: Record<string, unknown> = { description };
    if (mode !== 'note') {
      const title = String(fields.get('title') ?? '').trim();
      const allDay = fields.has('allDay');
      const day = String(fields.get('date'));
      const time = String(fields.get('time'));
      const start = new Date(allDay ? `${day}T00:00:00Z` : `${day}T${time}`);
      if (!title || !Number.isFinite(start.valueOf())) { setError('Enter an event title and a valid date.'); return; }
      const duration = Number(fields.get('duration'));
      const end = new Date(start.valueOf() + (allDay ? 1440 : duration) * 60_000);
      Object.assign(payload, { title, event_type: fields.get('type'), start_time: start.toISOString(), end_time: end.toISOString(),
        duration_minutes: allDay ? 0 : duration, is_all_day: allDay, location: fields.get('location') });
    }
    setSaving(true);
    setError('');
    try {
      const endpoint = mode === 'add' ? '/api/calendar/events' : `/api/calendar/events/${encodeURIComponent(event?.id ?? '')}`;
      const response = await authenticatedFetch(endpoint, { method: mode === 'add' ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!response.ok) throw new Error('Could not save this event. Try again.');
      const data = await response.json();
      if (!data.event?.id) throw new Error('The calendar did not confirm the change.');
      onSave(rowToCalendarEvent(data.event));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this event.');
    } finally {
      setSaving(false);
    }
  }}>
    <div className="depth-event-heading"><h3>{title}</h3><button type="button" aria-label="Close event editor" disabled={saving} onClick={onClose}><X size={17} /></button></div>
    {mode !== 'note' && <>
      <label>Title<input name="title" defaultValue={event?.title} required maxLength={500} /></label>
      <div className="depth-event-form-row">
        <label>Date<input name="date" type="date" defaultValue={event ? eventDate(event) : dateKey(date)} required /></label>
        <label>Start<input name="time" type="time" defaultValue={time} required /></label>
      </div>
      <div className="depth-event-form-row">
        <label>Type<select name="type" defaultValue={event?.type ?? 'meeting'}>
          {Object.entries(types).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></label>
        <label>Minutes<input name="duration" type="number" min={1} max={1440} defaultValue={(event && eventDuration(event)) || 30} required /></label>
      </div>
      <label className="depth-event-check"><input name="allDay" type="checkbox" defaultChecked={event?.isAllDay} /> All day</label>
      <label>Location or meeting link<input name="location" defaultValue={event?.location} /></label>
    </>}
    <label>Note<textarea name="description" rows={3} defaultValue={event?.description} /></label>
    {error && <span role="alert">{error}</span>}
    <button type="submit" className="depth-event-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
  </form>;
}

export function DepthWeekCalendar() {
  const { suiteId } = useSupabase();
  const [startsInSample] = useState(showSamplesOnOpen);
  const [sample, setSample] = useState(startsInSample);
  const { events, loading, upsertEvent } = useRealtimeCalendarEvents(!sample);
  const [selected, setSelected] = useState(() => addDays(new Date(), 0));
  const [miniMonth, setMiniMonth] = useState<Date | null>(null);
  const [view, setView] = useState<View>('week');
  const [source, setSource] = useState<Source>('all');
  const [agendaOpen, setAgendaOpen] = useState(false);
  const [details, setDetails] = useState<string | null>(null);
  const [editor, setEditor] = useState<'add' | 'edit' | 'note' | null>(null);
  const start = weekStart(selected);
  const end = addDays(start, 6);
  const browserToday = new Date();
  const today = dateKey(browserToday);
  const selectedKey = dateKey(selected);
  const weekDates = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const dates = view === 'day' ? [selected] : weekDates;

  const byDay = useMemo(() => {
    const groups = new Map<string, CalendarEvent[]>();
    const demoWeeks = new Map([selected, new Date()].map(date => [dateKey(weekStart(date)), weekStart(date)]));
    const displayed = sample ? [...demoWeeks.values()].flatMap(sampleEvents) : events;
    for (const event of displayed) {
      if (event.status === 'cancelled' || (source !== 'all' && (event.calendar ?? 'office') !== source)) continue;
      const key = eventDate(event);
      const items = groups.get(key) ?? [];
      items.push(event);
      groups.set(key, items);
    }
    for (const items of groups.values()) items.sort((a, b) => eventMinute(a) - eventMinute(b));
    return groups;
  }, [events, sample, selected, source]);
  const weekEvents = weekDates.flatMap(date => byDay.get(dateKey(date)) ?? []);
  const timed = dates.flatMap(date => byDay.get(dateKey(date)) ?? []).filter(event => !event.isAllDay);
  const firstHour = Math.min(8, ...timed.map(event => Math.floor(eventMinute(event) / 60)));
  const lastHour = Math.min(24, Math.max(18, ...timed.map(event => Math.ceil((eventMinute(event) + (eventDuration(event) || 30)) / 60))));
  const hours = Array.from({ length: lastHour - firstHour }, (_, index) => firstHour + index);
  const agenda = byDay.get(selectedKey) ?? [];
  const eventDetails = agenda.find(event => event.id === details);
  const upcoming = (byDay.get(today) ?? []).filter(event => event.isAllDay || eventMinute(event) >= browserToday.getHours() * 60 + browserToday.getMinutes());
  const allDay = dates.some(date => byDay.get(dateKey(date))?.some(event => event.isAllDay));
  const minutesInGrid = hours.length * 60;
  const breakdown = Object.entries(types).map(([type, label]) => ({
    type, label, minutes: weekEvents.filter(event => event.type === type).reduce((sum, event) => sum + eventDuration(event), 0),
  })).filter(item => item.minutes > 0).sort((a, b) => b.minutes - a.minutes);
  const totalMinutes = breakdown.reduce((sum, item) => sum + item.minutes, 0);
  const timezone = new Intl.DateTimeFormat(undefined, { timeZoneName: 'short' }).formatToParts(selected)
    .find(part => part.type === 'timeZoneName')?.value ?? '';
  const canEdit = Boolean(suiteId) && !sample;

  function chooseDay(date: Date) {
    setSelected(date);
    setMiniMonth(null);
    setDetails(null);
    setEditor(null);
    setAgendaOpen(false);
  }

  function showAgenda(date: Date) {
    chooseDay(date);
    setAgendaOpen(true);
  }

  function openEvent(date: Date, event: CalendarEvent) {
    chooseDay(date);
    setDetails(event.id);
  }

  function changePeriod(step: number) {
    chooseDay(view === 'month' ? moveMonth(selected, step) : addDays(selected, step * (view === 'week' ? 7 : 1)));
  }

  function saveEvent(event: CalendarEvent) {
    upsertEvent(event);
    const date = event.isAllDay ? new Date(event.date + 'T00:00:00') : new Date(event.startAt ?? '');
    if (Number.isFinite(date.valueOf())) chooseDay(date);
    setSource('all');
    setEditor(null);
    setDetails(event.id);
  }

  const currentMonth = miniMonth ?? selected;
  const timelineStyle = { '--calendar-days': dates.length } as React.CSSProperties;
  const eventList = (entries: CalendarEvent[], date: Date, empty: string) => entries.length === 0
    ? <p className="depth-day-muted">{loading && !sample ? 'Loading calendar…' : empty}</p>
    : entries.map(event => <button key={event.id} type="button" className="depth-day-event" data-type={event.type}
      aria-expanded={event.id === details} onClick={() => openEvent(date, event)}>
      <span>{event.isAllDay ? 'All day' : event.time}</span><strong>{event.title}</strong>
    </button>);

  return <div className="depth-calendar-layout" onKeyDown={event => {
    if (event.key !== 'Escape' || (!editor && !details && !agendaOpen)) return;
    event.stopPropagation();
    if (editor) setEditor(null);
    else if (details) setDetails(null);
    else setAgendaOpen(false);
  }}>
    <aside className="depth-calendar-rail" aria-label="Calendar sidebar">
      <h2 className="depth-calendar-title"><i><CalendarDays size={19} /></i> Calendar</h2>
      <section className="depth-calendar-box depth-mini-calendar" aria-label="Mini month calendar">
        <div className="depth-calendar-box-heading"><h3>{monthTitle.format(currentMonth)}</h3><div className="depth-calendar-arrows">
          <button type="button" aria-label="Previous mini calendar month" onClick={() => setMiniMonth(moveMonth(currentMonth,-1))}><ChevronLeft size={15} /></button>
          <button type="button" aria-label="Next mini calendar month" onClick={() => setMiniMonth(moveMonth(currentMonth,1))}><ChevronRight size={15} /></button>
        </div></div>
        <div className="depth-mini-grid">
          {weekDates.map(date => <span key={date.getDay()} aria-hidden="true">{weekday.format(date).charAt(0)}</span>)}
          {monthDays(currentMonth).map(date => {
            const key = dateKey(date);
            return <button key={key} type="button" aria-label={fullDate.format(date)} aria-pressed={key === selectedKey}
              aria-current={key === today ? 'date' : undefined} data-outside={date.getMonth() !== currentMonth.getMonth()}
              data-busy={byDay.has(key)} onClick={() => showAgenda(date)}>{date.getDate()}</button>;
          })}
        </div>
      </section>
      <section className="depth-calendar-box" aria-label="Upcoming today">
        <div className="depth-calendar-box-heading"><h3><Clock3 size={14} /> Upcoming Today</h3>
          <button className="depth-inline-link" type="button" onClick={() => { chooseDay(browserToday); setView('day'); }}>View day</button>
        </div>
        {eventList(upcoming.slice(0, 4), browserToday, 'Nothing coming up today.')}
      </section>
      <section className="depth-calendar-box" aria-label="Time breakdown">
        <div className="depth-calendar-box-heading"><h3><BarChart3 size={15} /> Time Breakdown</h3>
          {totalMinutes > 0 && <span>{Math.round(totalMinutes / 6) / 10}h</span>}
        </div>
        {breakdown.length ? breakdown.map(item => {
          const share = Math.round(item.minutes * 100 / totalMinutes);
          return <div className="depth-time-metric" data-type={item.type} key={item.type}>
            <span>{item.label}</span><i aria-hidden="true"><b style={{ width: `${share}%` }} /></i><small>{share}%</small>
          </div>;
        }) : <p className="depth-day-muted">No scheduled hours this week.</p>}
      </section>
      <label className="depth-calendar-box depth-calendar-source"><CalendarDays size={15} /><span>My Calendars</span>
        <select aria-label="My Calendars" value={source} onChange={event => { setSource(event.target.value as Source); setDetails(null); }}>
          {Object.entries(sources).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select><ChevronDown size={13} aria-hidden="true" />
      </label>
      {sample ? <div className="depth-calendar-preview-state"><span>Sample calendar</span>
        <button className="depth-inline-link" type="button" onClick={() => { setSample(false); setDetails(null); setAgendaOpen(false); }}>Back to live</button>
      </div> : (startsInSample || weekEvents.length === 0) && <button className="depth-calendar-sample-button" type="button"
        onClick={() => { setSource('all'); setSample(true); }}>View sample week</button>}
    </aside>
    <div className="depth-calendar-main">
      <h2 className="depth-calendar-mobile-title"><CalendarDays size={19} /> Calendar</h2>
      <div className="depth-week-top">
        <div className="depth-week-nav">
          <button type="button" aria-label={`Previous ${view}`} onClick={() => changePeriod(-1)}><ChevronLeft size={16} /></button>
          <span aria-live="polite">{view === 'month' ? monthTitle.format(selected) : view === 'day' ? fullDate.format(selected)
            : `${shortDate.format(start)} – ${shortDate.format(end)}, ${end.getFullYear()}`}</span>
          <button type="button" aria-label={`Next ${view}`} onClick={() => changePeriod(1)}><ChevronRight size={16} /></button>
          <button type="button" onClick={() => chooseDay(browserToday)}>Today</button>
        </div>
        <div className="depth-calendar-toolbar">
          <div className="depth-calendar-views" aria-label="Calendar view">
            {(['month','week','day'] as const).map(mode => <button type="button" key={mode} aria-pressed={view === mode}
              onClick={() => { setView(mode); setDetails(null); setEditor(null); setAgendaOpen(false); }}>{mode[0].toUpperCase() + mode.slice(1)}</button>)}
          </div>
          {canEdit && <button className="depth-calendar-add" type="button" aria-label="Add event" title="Add event"
            onClick={() => { setDetails(null); setAgendaOpen(false); setEditor('add'); }}><Plus size={17} /></button>}
        </div>
      </div>
      <div className="depth-calendar-body">
        {view === 'month' ? <div className="depth-calendar-month" aria-label="Month view">
          {weekDates.map(date => <span key={date.getDay()}>{weekday.format(date)}</span>)}
          {monthDays(selected).map(date => {
            const key = dateKey(date);
            const items = byDay.get(key) ?? [];
            return <button key={key} type="button" aria-label={`${fullDate.format(date)}, ${items.length} events`}
              aria-pressed={key === selectedKey} data-outside={date.getMonth() !== selected.getMonth()} onClick={() => showAgenda(date)}>
              <strong>{date.getDate()}</strong>
              {items.slice(0, 2).map(event => <small data-type={event.type} key={event.id}>{event.title}</small>)}
              {items.length > 2 && <em>+{items.length - 2}</em>}
            </button>;
          })}
        </div> : <div className="depth-week-grid" style={timelineStyle} data-view={view}>
          <div className="depth-week-days">
            <span className="depth-week-gutter">{timezone}</span>
            {dates.map(date => {
              const key = dateKey(date);
              return <button type="button" key={key} aria-label={fullDate.format(date)} aria-pressed={key === selectedKey}
                aria-current={key === today ? 'date' : undefined} onClick={() => showAgenda(date)}>
                <span>{weekday.format(date)}</span><strong>{date.getDate()}</strong>
              </button>;
            })}
          </div>
          <div className="depth-week-scroll" key={`${view}-${dateKey(dates[0])}`}>
            {allDay && <div className="depth-week-all-day">
              <span>All day</span>
              {dates.map(date => <div key={dateKey(date)}>{(byDay.get(dateKey(date)) ?? []).filter(event => event.isAllDay).map(event =>
                <button key={event.id} type="button" className="depth-week-event" data-type={event.type}
                  onClick={() => openEvent(date,event)}>{event.title}</button>)}</div>)}
            </div>}
            <div className="depth-week-timeline" style={{ '--week-hours': hours.length, minHeight: hours.length * 35 } as React.CSSProperties}>
              <div className="depth-week-times">{hours.map(hour => <span key={hour}>{hourLabel(hour)}</span>)}</div>
              {dates.map(date => {
                const key = dateKey(date);
                const items = positionedEvents((byDay.get(key) ?? []).filter(event => !event.isAllDay));
                return <div className="depth-week-column" key={key} data-selected={key === selectedKey}>
                  {items.map(({ event, start: minute, end: finish, lane, laneCount }) =>
                    <button className="depth-week-event" data-type={event.type} key={event.id} type="button"
                      style={{ top: `calc(${(minute - firstHour * 60) * 100 / minutesInGrid}% + 1px)`,
                        height: `max(18px, calc(${(finish - minute) * 100 / minutesInGrid}% - 2px))`,
                        left: `calc(${lane * 100 / laneCount}% + 2px)`, width: `calc(${100 / laneCount}% - 4px)` }}
                      title={`${event.title} · ${timeRange(event)}`} onClick={() => openEvent(date,event)}>
                      <strong>{event.title}</strong><span>{timeRange(event)}</span>
                      {finish - minute >= 75 && <Attendees event={event} sample={sample} />}
                    </button>)}
                </div>;
              })}
            </div>
          </div>
        </div>}
        {agendaOpen && <aside className="depth-event-popover depth-agenda-popover" aria-label="Selected day agenda">
          <div className="depth-event-heading">
            <h3><CalendarDays size={17} />{fullDate.format(selected)}</h3>
            <button type="button" aria-label="Close day agenda" onClick={() => setAgendaOpen(false)}><X size={17} /></button>
          </div>
          {eventList(agenda, selected, 'Nothing scheduled for this day.')}
        </aside>}
        {(eventDetails || editor) && <div className="depth-event-popover" role="region" aria-label={editor ? 'Calendar event editor' : 'Event details'}>
          {editor ? <EventEditor mode={editor} event={eventDetails} date={selected} onClose={() => setEditor(null)} onSave={saveEvent} />
            : eventDetails && <EventDetails event={eventDetails} date={selected} sample={sample}
              editable={canEdit && eventDetails.calendar !== 'bookings'} onClose={() => setDetails(null)} onEdit={setEditor} />}
        </div>}
      </div>
    </div>
  </div>;
}

function EventDetails({ event, date, sample, editable, onClose, onEdit }: {
  event: CalendarEvent; date: Date; sample: boolean; editable: boolean; onClose: () => void; onEdit: (mode: 'edit' | 'note') => void;
}) {
  const meeting = /^https?:\/\//i.test(event.location ?? '') ? event.location : null;
  const [start, end] = timeRange(event).split(' – ');
  return <>
    <div className="depth-event-heading">
      <h3>{event.title}</h3>
      {editable && <button type="button" aria-label="Edit event" onClick={() => onEdit('edit')}><Pencil size={15} /></button>}
      <button type="button" aria-label="Close event details" onClick={onClose}><X size={17} /></button>
    </div>
    <div className="depth-event-row"><CalendarDays size={15} /><span>{fullDate.format(date)}</span></div>
    <div className="depth-event-row depth-event-time"><Clock3 size={15} /><span>{start}</span>
      {end && <><small>to</small><span>{end}</span></>}
    </div>
    {meeting ? <a className="depth-event-row" href={meeting} target="_blank" rel="noreferrer"><Video size={15} /><span>Open meeting link</span><ArrowUpRight size={13} /></a>
      : event.location && <div className="depth-event-row"><MapPin size={15} /><span>{event.location}</span></div>}
    <div className="depth-event-tags"><span data-type={event.type}>{types[event.type]}</span><span>{sources[event.calendar ?? 'office']}</span></div>
    {!!event.participants?.length && <div className="depth-event-row depth-event-people"><Users size={15} /><Attendees event={event} sample={sample} limit={5} /><span>{event.participants.join(', ')}</span></div>}
    {event.description && <p className="depth-event-description">{event.description}</p>}
    {editable && <button type="button" className="depth-event-note" onClick={() => onEdit('note')}>{event.description ? 'Edit note' : 'Add note'}</button>}
  </>;
}
