import React from 'react';

export function InboxScopeFilters({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return <details className="ih-mail-scope" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
  }} onKeyDown={event => {
    if (event.key !== 'Escape' || !event.currentTarget.open) return;
    event.currentTarget.open = false;
    event.currentTarget.querySelector('summary')?.focus();
  }}>
    <summary>{label}</summary>
    <div className="ih-mail-scope-options">{children}</div>
  </details>;
}
