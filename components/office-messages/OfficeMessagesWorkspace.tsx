import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, CalendarDays, CalendarPlus, Check, ClipboardList, Clock, Images, MessageSquare, Paperclip, PenLine, Search, Send, Users } from 'lucide-react';
import { emailCanvasStyles } from '../email-canvas/emailCanvasStyles';
import { emailClarityStyles } from '../email-canvas/emailClarityStyles';
import { EliFloatingWidget } from '../email-canvas/EliFloatingWidget';
import { CanvasModal, DocumentViewer } from '../email-canvas/DocumentViewer';
import { MailCalendarCanvas } from '../email-canvas/MailCalendarCanvas';
import { AttachmentGalleryCanvas } from '../email-canvas/AttachmentGalleryCanvas';
import type { CalendarView, CanvasAttachment, CanvasMail } from '../email-canvas/mailModel';
import { ConversationSearchBar } from '../email-canvas/SearchCanvas';
import { ContactsCanvas } from '../email-canvas/ContactsCanvas';
import { contactsStyles } from '../email-canvas/contactsStyles';
import { officeMessagesStyles } from './officeMessagesStyles';
import { gateOptions, officeCanvasRow, officeEntries, officeSampleToday, people, yourSuite, type OfficeEntry, type OfficePerson } from './officeMessagesData';

import { InboxHubNavigation, type InboxHubLinks } from '../inbox-hub/InboxHubNavigation';
import { CollapsibleInboxViewRemote } from '../inbox-hub/InboxViewRemote';
import { InboxScopeFilters } from '../inbox-hub/InboxScopeFilters';
import { inboxNavigationStyles } from '../inbox-hub/inboxNavigationStyles';

const views = [
  { label:'Messages', icon:MessageSquare }, { label:'Invitations', icon:CalendarPlus },
  { label:'Requests', icon:ClipboardList }, { label:'Calendar', icon:CalendarDays },
  { label:'Search', icon:Search }, { label:'Attachments', icon:Images },
  { label:'Contacts', icon:Users }, { label:'Compose', icon:PenLine },
] as const;
type Tab = typeof views[number]['label'];
const tabs = views.map(({ label, icon: Icon }) => ({ id: label, label, Icon }));
const layoutByTab: Record<Tab, string> = {
  Messages: 'ih-list-layout', Invitations: 'ih-list-layout', Requests: 'ih-list-layout',
  Calendar: 'ih-centered-layout', Search: 'ih-search-layout', Attachments: '',
  Contacts: 'ih-centered-layout', Compose: 'ih-centered-layout',
};
type Rsvp = 'Accepted' | 'Maybe' | 'Declined';
type SentEntry = OfficeEntry & { sent?: boolean };
const filters = ['All messages', 'Unread', 'With attachments'] as const;
const companyScopes = ['All companies', 'Your company', 'Other companies'] as const;
const kindLabels = { message:'Message', invitation:'Invitation', request:'Request', update:'Office update' };
const officeAddress = (person: OfficePerson) => `Suite ${person.suite} · Office ${person.office}`;

function Avatar({ person }: { person: OfficePerson }) {
  return <span className="om-avatar" style={{ '--person-color':person.color } as React.CSSProperties} aria-hidden="true">
    {person.photo ? <img src={person.photo} alt=""/> : person.name.split(' ').slice(0,2).map(part => part[0]).join('')}
  </span>;
}

export default function OfficeMessagesWorkspace({ homeHref, hubHref='/inbox/hub', emailHref, officeHref, setupHref, helpHref, memoryHref }: InboxHubLinks & { hubHref?: string }) {
  const [tab, setTab] = useState<Tab>('Messages');
  const [filter, setFilter] = useState<(typeof filters)[number]>('All messages');
  const [companyScope, setCompanyScope] = useState<(typeof companyScopes)[number]>('All companies');
  const [selected, setSelected] = useState<string | null>(null);
  const [selectedContact, setSelectedContact] = useState<string | null>(null);
  const [entries, setEntries] = useState<SentEntry[]>(officeEntries);
  const [responses, setResponses] = useState<Record<string, Rsvp>>({});
  const [decision, setDecision] = useState<string | null>(null);
  const [choice, setChoice] = useState('');
  const [reviewDecision, setReviewDecision] = useState(false);
  const [query, setQuery] = useState('');
  const [searchWithAttachments, setSearchWithAttachments] = useState(false);
  const [calendarDate, setCalendarDate] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(officeSampleToday);
  const [calendarView, setCalendarView] = useState<CalendarView>('Month');
  const [document, setDocument] = useState<{ mail: CanvasMail; attachment: CanvasAttachment; original?: boolean } | null>(null);
  const [recipient, setRecipient] = useState<OfficePerson | null>(null);
  const [recipientScope, setRecipientScope] = useState<'team' | 'other'>('team');
  const [suite, setSuite] = useState('');
  const [office, setOffice] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [showSend, setShowSend] = useState(false);
  const [notice, setNotice] = useState('');
  const [eliOpen, setEliOpen] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  const peopleByMessage = useMemo(() => new Map(entries.map(entry => [entry.id, entry.person])), [entries]);
  const contactRows = useMemo(() => entries.map(entry => officeCanvasRow(entry)), [entries]);
  const item = entries.find(entry => entry.id === selected);
  const selectedOption = gateOptions.find(option => option.id === choice);
  const confirmedOption = gateOptions.find(option => option.id === decision);
  const needsReview = entries.filter(entry => entry.kind === 'request' && !decision).length;
  const needsRsvp = entries.filter(entry => entry.kind === 'invitation' && !responses[entry.id]).length;
  const searchTerms = query.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const visible = entries.filter(entry => {
    if (tab === 'Invitations') return entry.kind === 'invitation';
    if (tab === 'Requests') return entry.kind === 'request';
    if (tab === 'Search') {
      const filenames = entry.attachments?.map(file => file.name).join(' ') ?? '';
      const text = `${entry.subject} ${entry.body} ${entry.project} ${entry.person.name} ${entry.person.company} suite STE-${entry.person.suite} office OFF-${entry.person.office} ${filenames}`.toLowerCase();
      return searchTerms.length > 0 && searchTerms.every(term => text.includes(term)) && (!searchWithAttachments || !!entry.attachments?.length);
    }
    if (companyScope === 'Your company' && entry.person.suite !== yourSuite) return false;
    if (companyScope === 'Other companies' && entry.person.suite === yourSuite) return false;
    if (filter === 'Unread') return entry.unread;
    if (filter === 'With attachments') return !!entry.attachments?.length;
    return true;
  });

  useLayoutEffect(() => { canvas.current?.scrollTo({ top:0 }); }, [tab, selected]);

  function openEntry(entry: OfficeEntry) {
    setSelected(entry.id);
    setChoice(entry.kind === 'request' ? decision ?? '' : '');
    setEntries(previous => previous.map(row => row.id === entry.id ? { ...row, unread:false } : row));
  }

  function openCanvasEntry(mail: CanvasMail) {
    const entry = entries.find(row => row.id === mail.id);
    if (entry) openEntry(entry);
  }

  function lookupRecipient() {
    const match = people.find(person => person.suite !== yourSuite && person.suite === suite.trim().replace(/^STE-?/i, '') && person.office === office.trim().replace(/^OFF-?/i, '').toUpperCase());
    setRecipient(match ?? null);
    setLookupError(match ? '' : 'No sample recipient matches that Suite and Office. Try Suite 247, Office A02.');
  }

  function sendPreview() {
    if (!recipient || !subject.trim() || !body.trim()) return;
    const sentAt = new Date();
    sentAt.setFullYear(officeSampleToday.getFullYear(), officeSampleToday.getMonth(), officeSampleToday.getDate());
    setEntries(previous => [{ id:crypto.randomUUID(), kind:'message', person:recipient, subject:subject.trim(), body:body.trim(), project:'', receivedAt:sentAt.toISOString(), time:'Just now', sent:true }, ...previous]);
    setShowSend(false);
    setRecipient(null);
    setSubject('');
    setBody('');
    setFilter('All messages');
    setCompanyScope('All companies');
    setTab('Messages');
    setNotice('Sample message added to the preview.');
  }

  function composeTo(person: OfficePerson, draftSubject = '') {
    if (subject.trim() || body.trim()) {
      setNotice('You have a draft in Compose. Finish or clear it before starting another message.');
      return;
    }
    setRecipient(person);
    setRecipientScope(person.suite === yourSuite ? 'team' : 'other');
    setSuite(person.suite);
    setOffice(person.office);
    setLookupError('');
    setSubject(draftSubject);
    setSelected(null);
    setTab('Compose');
  }

  function entryStatus(entry: SentEntry) {
    if (entry.sent) return 'Sample sent';
    if (entry.kind === 'request') return decision ? 'Confirmed' : 'Needs review';
    if (entry.kind === 'invitation') return responses[entry.id] ?? 'RSVP';
    return kindLabels[entry.kind];
  }

  return <main className="ec-app om-app ih-app"><style>{emailCanvasStyles + emailClarityStyles + contactsStyles + officeMessagesStyles + inboxNavigationStyles}</style>
    <InboxHubNavigation current="office" overviewHref={hubHref} homeHref={homeHref} emailHref={emailHref}
      officeHref={officeHref} setupHref={setupHref} helpHref={helpHref} memoryHref={memoryHref}/>
    <div className={`ih-canvas-layout ih-docked-layout ${layoutByTab[tab]}`}>
      <div className="ih-canvas-remote">
        <CollapsibleInboxViewRemote views={tabs} active={tab} label="Office message tabs" prefix="ih-office"
          panelId={() => 'ih-office-panel'} onChange={next => { setSelected(null); setTab(next); }}/>
      </div>
      <div className="ec-workspace" id="ih-office-panel" role="tabpanel" aria-labelledby={`ih-office-${tab}`}>
      <div className="ec-canvas-scroll" ref={canvas}>
        <div className="ec-canvas-inner" key={item?.id ?? tab}>
        {item ? <article className="om-panel" aria-label="Office message detail">
          <button className="ec-text-button om-back" onClick={() => setSelected(null)}><ArrowLeft size={16}/>Back to {tab.toLowerCase()}</button>
          <div className="om-detail-heading"><div><span className="om-type">{kindLabels[item.kind]}</span><h1>{item.subject}</h1></div><span className="om-status" data-action={!decision && item.kind === 'request' || item.kind === 'invitation' && !responses[item.id]}>{entryStatus(item)}</span></div>
          <div className="om-person"><Avatar person={item.person}/><div><strong>{item.sent ? 'To ' : ''}{item.person.name}</strong><small>{item.person.company} · Suite {item.person.suite} · Office {item.person.office}</small></div></div>
          <p className="om-message-body">{item.body}</p>
          {!!item.attachments?.length && <div className="om-detail-files" aria-label="Message attachments">
            {item.attachments.map(attachment => <button key={attachment.id} className="ec-button ec-secondary" onClick={() => setDocument({ mail:officeCanvasRow(item), attachment })}>
              <Paperclip size={16}/><span>{attachment.name}</span>
            </button>)}
          </div>}
          {item.meeting && <div className="om-meeting-detail"><CalendarDays size={23}/><div><strong>{item.meeting.date}</strong><span>{item.meeting.time}</span></div><div className="om-rsvp" aria-label="Meeting response">{(['Accepted','Maybe','Declined'] as const).map(status => <button className="ec-button ec-secondary" aria-pressed={responses[item.id] === status} key={status} onClick={() => setResponses(previous => ({ ...previous, [item.id]:status }))}>{status === 'Accepted' ? 'Accept' : status === 'Declined' ? 'Decline' : status}</button>)}</div></div>}
          {item.kind === 'request' && <div className="om-request-detail">
            <div><h2>Choose a delivery gate</h2><p>Due Thursday, 3:00 PM Eastern. Maya and your site lead are waiting.</p>
              <fieldset className="om-options"><legend>Access window</legend>{gateOptions.map(option => <label key={option.id}><input type="radio" name="gate-option" checked={choice === option.id} disabled={!!decision} onChange={() => setChoice(option.id)}/><span><strong>{option.label} · {option.time}</strong><small>{option.note}</small></span></label>)}</fieldset>
              {confirmedOption ? <p className="om-confirmed"><Check size={17}/>{confirmedOption.label} confirmed · Friday, {confirmedOption.time} Eastern</p> : <button className="ec-button ec-primary" disabled={!selectedOption} onClick={() => setReviewDecision(true)}>Review confirmation</button>}
            </div>
            <div className="om-site-plan" aria-label="Friday delivery access summary"><span>Oakwood Plaza</span><strong>Friday delivery access</strong>{gateOptions.map(option => <div key={option.id}><span>{option.label}</span><b>{option.time}</b></div>)}<small>Access windows from Maya’s message</small></div>
          </div>}
          {item.kind !== 'request' && !item.sent && <button className="ec-button ec-secondary" onClick={() => composeTo(item.person, `Re: ${item.subject}`)}>Reply</button>}
        </article> : tab === 'Calendar' ? <MailCalendarCanvas
          source="office" rows={entries.map(entry => officeCanvasRow(entry, entryStatus(entry)))} date={calendarDate}
          onDate={setCalendarDate} onOpen={openCanvasEntry} today={officeSampleToday}
          month={calendarMonth} setMonth={setCalendarMonth} view={calendarView} setView={setCalendarView}
        /> : tab === 'Attachments' ? <AttachmentGalleryCanvas
          source="office" rows={contactRows} date={calendarDate} onClearDate={() => setCalendarDate(null)}
          onOpen={(mail, attachment) => setDocument({ mail, attachment, original: true })}
        /> : tab === 'Contacts' ? <ContactsCanvas source="office" rows={contactRows} account="all"
          selected={selectedContact} onSelect={setSelectedContact} onOpen={openCanvasEntry}
          addressFor={mail => {
            const person = peopleByMessage.get(mail.id);
            return person ? officeAddress(person) : '';
          }} onCompose={address => {
            const person = people.find(contact => officeAddress(contact) === address);
            if (person) composeTo(person);
          }}/>
        : tab === 'Compose' ? <section className="ec-compose-stage om-compose" aria-label="Compose Office message">
          <div className="ec-compose-paper">
            <header className="ec-compose-header"><h1>Compose</h1></header>
            <div className="ec-compose-field"><span className="om-compose-label">From</span><span>Northline Build · Suite {yourSuite} · Office A01</span></div>
            <div className="ec-compose-field om-address-mode">
              <span className="om-compose-label">To</span>
              <div className="ec-segmented" role="group" aria-label="Recipient company">
                <button aria-pressed={recipientScope === 'team'} onClick={() => { setRecipientScope('team'); setRecipient(null); setLookupError(''); }}>Your company</button>
                <button aria-pressed={recipientScope === 'other'} onClick={() => { setRecipientScope('other'); setRecipient(null); setLookupError(''); }}>Another Aspire company</button>
              </div>
            </div>
            {recipientScope === 'team' ? <div className="ec-compose-field">
              <label htmlFor="om-coworker">Coworker</label>
              <select id="om-coworker" value={recipient?.office ?? ''} onChange={event => setRecipient(people.find(person => person.suite === yourSuite && person.office === event.target.value) ?? null)}>
                <option value="">Choose an office in Suite {yourSuite}</option>
                {people.filter(person => person.suite === yourSuite).map(person => <option key={person.office} value={person.office}>{person.name} · Office {person.office}</option>)}
              </select>
            </div> : <form className="om-lookup" onSubmit={event => { event.preventDefault(); lookupRecipient(); }}>
              <label className="om-field">Suite<input value={suite} placeholder="247" required onChange={event => { setSuite(event.target.value); setRecipient(null); setLookupError(''); }}/></label>
              <label className="om-field">Office<input value={office} placeholder="A02" required onChange={event => { setOffice(event.target.value); setRecipient(null); setLookupError(''); }}/></label>
              <button className="ec-button ec-secondary" type="submit">Find recipient</button>
            </form>}
            {lookupError && <p role="status" className="om-error">{lookupError}</p>}
            {recipient && <div className="om-person om-recipient"><Avatar person={recipient}/><div><strong>{recipient.name}</strong><small>{recipient.company} · Suite {recipient.suite} · Office {recipient.office}</small></div><Check size={18}/></div>}
            <form className="om-compose-message" onSubmit={event => { event.preventDefault(); if (recipient && subject.trim() && body.trim()) setShowSend(true); }}>
              <div className="ec-compose-field ec-subject-field"><label htmlFor="om-subject">Subject</label><input id="om-subject" required placeholder="What is this about?" value={subject} onChange={event => setSubject(event.target.value)}/></div>
              <textarea aria-label="Message body" className="ec-body-editor" required placeholder="Start your message…" value={body} onChange={event => setBody(event.target.value)}/>
              <div className="ec-compose-bottom">
                <button className="ec-button ec-secondary" type="button" onClick={() => { setSubject(''); setBody(''); }}>Clear draft</button>
                <span>Sample workspace · sending is simulated</span>
                <button className="ec-button ec-primary" type="submit" disabled={!recipient || !subject.trim() || !body.trim()}><Send size={16}/>Review message</button>
              </div>
            </form>
          </div>
        </section> : <section className={tab === 'Search' ? `ec-search-canvas${query ? ' has-query' : ''}` : 'ec-list-canvas'} aria-label={tab === 'Messages' ? 'Office messages' : tab === 'Search' ? 'Search Office messages' : tab}>
          {tab === 'Search' ? <ConversationSearchBar query={query} onQuery={setQuery} inputLabel="Search Office messages" placeholder="Search people, projects, Suite or Office…" submitLabel="Search messages"/> : <div className="ec-list-tools">
            <div className="ec-list-title"><h1>{tab === 'Messages' ? 'Office messages' : tab}</h1>
              {tab === 'Messages' && <span className="ec-list-count" role="status">{visible.length} {visible.length === 1 ? 'message' : 'messages'}</span>}
            </div>
            {tab === 'Messages' && <div className="ec-list-filters"><div className="ec-segmented" role="group" aria-label="Filter Office messages">
              {filters.map(value => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value}</button>)}
              <InboxScopeFilters label="Company filters"><label>Company
                <select value={companyScope} onChange={event => setCompanyScope(event.target.value as typeof companyScope)}>
                  {companyScopes.map(scope => <option key={scope}>{scope}</option>)}
                </select>
              </label></InboxScopeFilters>
            </div></div>}
            {tab === 'Invitations' && <span className="om-count">{needsRsvp} awaiting a response</span>}
            {tab === 'Requests' && <span className="om-count">{needsReview} awaiting review</span>}
          </div>}
          {(tab !== 'Search' || query) && <div className={tab === 'Search' ? 'ec-search-results' : 'ec-list-messages'}
            role={tab === 'Search' ? undefined : 'region'} aria-label={tab === 'Search' ? undefined : tab} tabIndex={tab === 'Search' ? undefined : 0}>
          {tab === 'Search' && <div className="ec-list-heading"><h2>{visible.length} {visible.length === 1 ? 'result' : 'results'}</h2>
            <div className="ec-segmented" role="group" aria-label="Filter search results">
              <button aria-pressed={!searchWithAttachments} onClick={() => setSearchWithAttachments(false)}>All messages</button>
              <button aria-pressed={searchWithAttachments} onClick={() => setSearchWithAttachments(true)}>With attachments</button>
            </div>
          </div>}
          {visible.length ? <div className="om-rows">{visible.map(entry => (
            <button key={entry.id} className="om-row" onClick={() => openEntry(entry)}>
              {tab === 'Invitations' && entry.meeting ? <span className="om-date" aria-hidden="true"><b>{entry.meeting.day}</b><small>{entry.meeting.month}</small></span> : <Avatar person={entry.person}/>}
              <span className="om-row-text">
                <span className="om-row-from">
                  {entry.unread && <i aria-label="Unread"/>}{entry.sent ? 'To ' : ''}{entry.person.name}
                  <span>{entry.person.company}</span><small>{entry.time}</small>
                </span>
                <strong>{entry.subject}</strong>
                {entry.meeting && <span className="om-row-fact"><CalendarDays size={15}/><span>{entry.meeting.date} · {entry.meeting.time}</span></span>}
                {entry.request && <span className="om-row-fact om-row-due"><Clock size={15}/><span>Due {entry.request.due}</span></span>}
                <span className="om-row-description">{entry.request?.decision ?? entry.body}</span>
              </span>
              <span className="om-row-meta"><span className="om-status" data-action={entry.kind === 'request' && !decision || entry.kind === 'invitation' && !responses[entry.id]}>{entryStatus(entry)}</span></span>
              <ArrowUpRight className="om-row-open" size={16}/>
            </button>
          ))}</div> : <p className="om-empty" role="status">No matching Office messages.</p>}
          {tab !== 'Search' && <p className="om-preview-note">Sample office workspace</p>}
          </div>}
        </section>}
        {item && <p className="om-preview-note">Sample office workspace</p>}
        </div>
      </div>
      </div>
    </div>
    <EliFloatingWidget mail={null} open={eliOpen} onOpen={setEliOpen} onDraft={() => setTab('Compose')} demo/>
    {document && <DocumentViewer key={`${document.mail.id}-${document.attachment.id}`} mail={document.mail}
      attachment={document.attachment} demo sourceLabel="Source message" originalByDefault={document.original} onClose={() => setDocument(null)}
      onSource={() => { openCanvasEntry(document.mail); setDocument(null); }}
    />}
    {notice && <div className="ec-toast" role="status"><span>{notice}</span><button className="ec-text-button" onClick={() => setNotice('')}>Dismiss</button></div>}
    {showSend && recipient && <CanvasModal title="Review Office message" onClose={() => setShowSend(false)}><div className="om-dialog-body"><div className="om-person"><Avatar person={recipient}/><div><strong>{recipient.name}</strong><small>{recipient.company} · Suite {recipient.suite} · Office {recipient.office}</small></div></div><h3>{subject}</h3><p>{body}</p><button className="ec-button ec-primary" onClick={sendPreview}>Simulate send</button></div></CanvasModal>}
    {reviewDecision && selectedOption && item && <CanvasModal title="Review site access confirmation" onClose={() => setReviewDecision(false)}><div className="om-dialog-body"><p>To {item.person.name} · {item.person.company} · Suite {item.person.suite} · Office {item.person.office}</p><p>{selectedOption.label} is confirmed for Friday at {selectedOption.time} Eastern. Please have the driver check in with our site lead on arrival.</p><button className="ec-button ec-primary" onClick={() => { setDecision(selectedOption.id); setReviewDecision(false); }}>Confirm in preview</button></div></CanvasModal>}
  </main>;
}
