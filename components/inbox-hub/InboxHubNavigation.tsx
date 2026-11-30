import React from 'react';
import { topNavPillContainer, topNavPillItem } from '../ui/topNavPillStyles';

export const gmailInboxHref = '/inbox/email';
export const sampleInboxHref = '/inbox/email?source=sample';

export interface InboxHubLinks {
  homeHref?: string;
  overviewHref?: string;
  emailHref?: string;
  emailSource?: 'gmail' | 'sample';
  officeHref?: string;
  memoryHref?: string;
  setupHref?: string;
  helpHref?: string;
}

export function InboxHubNavigation({
  homeHref = '/',
  overviewHref = '/inbox/hub',
  emailHref = '/demo/email',
  emailSource,
  officeHref = '/demo/office-messages',
  memoryHref = '/inbox/memory',
  setupHref = '/inbox/setup',
  helpHref = '/more/help',
  current = 'overview',
}: InboxHubLinks & { current?: 'overview' | 'email' | 'office' | 'memory' | 'setup' }) {
  const links = [
    { id: 'home', label: 'Home', href: homeHref },
    { id: 'overview', label: 'Overview', href: overviewHref },
    { id: 'email', label: 'Email', href: emailHref },
    { id: 'office', label: 'Office messages', href: officeHref },
    { id: 'memory', label: 'Inbox Memory', href: memoryHref },
    { id: 'setup', label: 'Mailboxes & setup', href: setupHref },
    { id: 'help', label: 'Help & support', href: helpHref },
  ];

  return <header className="ih-topbar">
    <nav className="ih-nav" aria-label="Inbox Hub navigation" style={topNavPillContainer}>
      {links.map(({ id, label, href }) => id === 'email' && emailSource ? (
        <div className="ih-email-source" role="group" aria-label="Email inbox source" key={id}>
          <a href={gmailInboxHref} aria-current={emailSource === 'gmail' ? 'page' : undefined} title="Read-only Gmail inbox">Gmail</a>
          <a href={sampleInboxHref} aria-current={emailSource === 'sample' ? 'page' : undefined} title="Populated sample inbox">Sample inbox</a>
        </div>
      ) : <a key={id} href={href} aria-current={id === current ? 'page' : undefined}
        style={topNavPillItem(id === current)}>{label}</a>)}
    </nav>
  </header>;
}
