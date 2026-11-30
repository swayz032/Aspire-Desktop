import React from 'react';
import { InboxHubNavigation, type InboxHubLinks } from './InboxHubNavigation';
import { EliVoicePad } from './EliMemoPad';
import { magicBoardStyles } from './magicBoardStyles';
import { inboxNavigationStyles } from './inboxNavigationStyles';

export function InboxMemoryPage(links: InboxHubLinks) {
  return <main className="mb-app ih-app">
    <style>{magicBoardStyles + inboxNavigationStyles}</style>
    <InboxHubNavigation {...links} current="memory"/>
    <section className="ih-memory">
      <h1>Inbox Memory</h1>
      <EliVoicePad savedOpen/>
    </section>
  </main>;
}
