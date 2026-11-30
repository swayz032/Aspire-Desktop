import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Building2, Mail, Search, Users } from 'lucide-react';
import { EmptyState, MailRow } from './MailPrimitives';
import type { CanvasMail } from './mailModel';

interface Contact {
  address: string;
  name: string;
  company: string;
  color: string;
  messages: CanvasMail[];
}

interface Props {
  rows: CanvasMail[];
  account: string;
  selected: string | null;
  onSelect: (address: string | null) => void;
  onOpen: (mail: CanvasMail) => void;
  onCompose: (address: string, account: string) => void;
  source?: 'email' | 'office';
  addressFor?: (mail: CanvasMail) => string;
}

const emailAddress = (mail: CanvasMail) => mail.email;

function ContactAvatar({ contact }: { contact: Contact }) {
  const initials = contact.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  return <span className="ec-contact-avatar" style={{ '--contact-color': contact.color } as React.CSSProperties} aria-hidden="true">{initials}</span>;
}

export function ContactsCanvas({ rows, account, selected, onSelect, onOpen, onCompose, source = 'email', addressFor = emailAddress }: Props) {
  const [query, setQuery] = useState('');
  const section = useRef<HTMLElement>(null);
  const contacts = useMemo(() => {
    const byAddress = new Map<string, Contact>();
    const incoming = rows
      .filter(mail => mail.folder === 'Inbox' && (account === 'all' || mail.account === account))
      .sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt));

    for (const mail of incoming) {
      const address = addressFor(mail).trim();
      const key = source === 'office' ? address : address.toLowerCase();
      if (!key) continue;
      const current = byAddress.get(key);
      if (current) current.messages.push(mail);
      else byAddress.set(key, { address: key, name: mail.sender || key, company: mail.company, color: mail.color, messages: [mail] });
    }
    return [...byAddress.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, account, addressFor, source]);
  const contact = contacts.find(person => person.address === selected);
  const term = query.trim().toLowerCase();
  const results = contacts.filter(person => `${person.name} ${person.company} ${person.address}`.toLowerCase().includes(term));
  const office = source === 'office';
  const AddressIcon = office ? Building2 : Mail;

  useLayoutEffect(() => {
    section.current?.closest('.ec-canvas-scroll')?.scrollTo({ top: 0 });
  }, [selected]);

  if (contact) return <section ref={section} className="ec-contacts" aria-label="Contact profile">
    <button className="ec-text-button ec-contact-back" onClick={() => onSelect(null)}><ArrowLeft size={16}/>Back to contacts</button>
    <div className="ec-contact-profile">
      <ContactAvatar contact={contact}/>
      <div className="ec-contact-identity">
        <h1>{contact.name}</h1>
        {contact.company && <p><Building2 size={16}/>{contact.company}</p>}
        <p><AddressIcon size={16}/>{contact.address}</p>
      </div>
      <button className="ec-button ec-primary" onClick={() => onCompose(contact.address, contact.messages[0].account)}><Mail size={16}/>{office ? 'Write an Office message' : 'Write an email'}</button>
    </div>
    <div className="ec-contact-history">
      <div className="ec-list-heading"><h2>{office ? 'Messages' : 'Emails'} from {contact.name.split(' ')[0]}</h2><span>{contact.messages.length} {contact.messages.length === 1 ? 'message' : 'messages'}</span></div>
      {contact.messages.map(mail => <MailRow key={mail.id} mail={mail} onOpen={onOpen}/>)}
    </div>
  </section>;

  return <section ref={section} className="ec-contacts" aria-label={office ? 'Office contacts' : 'Email contacts'}>
    <div className="ec-contacts-header">
      <div className="ec-list-title"><h1>Contacts</h1><span className="ec-list-count" role="status">{results.length} {results.length === 1 ? 'contact' : 'contacts'}</span></div>
      <label className="ec-contacts-search"><Search size={17}/><input aria-label="Search contacts" placeholder={office ? 'Name, company, Suite or Office' : 'Name, company or email'} value={query} onChange={event => setQuery(event.target.value)}/></label>
    </div>
    {results.length ? <div className="ec-contacts-grid">
      {results.map(person => <button className="ec-contact-card" key={person.address} onClick={() => onSelect(person.address)}>
        <ContactAvatar contact={person}/>
        <ArrowUpRight className="ec-contact-arrow" size={17}/>
        <strong>{person.name}</strong>
        {person.company && <span className="ec-contact-company">{person.company}</span>}
        <span className="ec-contact-email"><AddressIcon size={15}/>{person.address}</span>
      </button>)}
    </div> : <EmptyState title={term ? 'No matching contacts' : office ? 'No Office contacts yet' : 'No contacts in this mailbox'}>{term ? (office ? 'Try another name, company, Suite or Office.' : 'Try another name, company or email address.') : (office ? 'Contacts appear here when you receive Office messages.' : 'Contacts appear here when senders email this mailbox.')}</EmptyState>}
    <p className="ec-contacts-source"><Users size={14}/>{office ? 'From Office messages' : 'From emails in this mailbox'}</p>
  </section>;
}
