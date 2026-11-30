# Inbox Hub overview layout

The hub is the overview and navigation layer for communications. Email threads,
Office conversations, contact lists, and reply composers belong in destination
workspaces, not on this page.

The makeover centers on one large Magic Board, two supporting cards, and Eli's
animated right panel. Surfaces follow Front Desk's thin black glass treatment,
with neutral high-contrast text, Aspire blue branding, and Eli amber accents.

The board offers two opening concepts using the comparison controls:

- **01 · Sculptural artwork:** a custom generated black-glass/graphite/amber
  briefing artwork with real headings and controls layered alongside it.
- **02 · Office board:** the default opening is a single borderless black popup
  stage inside the Magic Board. No inner bezel, dashboard, metrics grid, or feed.
  Motion independently brings in a company arrival, document, animated figure,
  deadline, and colleague context at staggered intervals. One business event stays
  on screen for 13 seconds before the next event enters; the task navigation does
  not advance. The only button inside the screen pauses/resumes updates.
  Reduced-motion preferences show a static event and disable automatic updates.

Separate, manually selected slides cover reply, invoice, signature, proposal,
and Office-decision review. All tasks stay visible in the board navigation.
Review dialogs demonstrate explicitly simulated completion and update the same
session completion count and Follow-through card. No live side effects occur.
Company names and document artwork open readable contextual previews for Cedar Ridge
Construction, Summit Building Supply, Harbor Point Properties, and Northstar Roofing. These include an invoice with
line items, a bid invitation, an agreement specimen, an email thread, and an Office
request. The larger lower cards show four current tasks, three prepopulated example
completions, and four follow-ups, with filters and links to the documents. Session
completions enter the same completed list; simulated invoice payment clears its
due reminder.

## Review locally

From `Aspire-desktop`, run `node scripts/preview-inbox-hub.mjs`, then open
<http://127.0.0.1:4173>. Restart the command after source changes.

The Expo layout preview is also available at `/demo/inbox-hub`.

All figures, mailbox identities, activity, and Eli briefings are sample data.
The preview does not send messages, initialize AI sessions, or change accounts.
Navigation shows destination dialogs in the standalone preview. The optional
`onNavigate(destination)` callback is the integration point for the real app.

## Verification

Checked both opening concepts, automatic office-screen rotation and pause,
absence of task buttons within that screen, all five simulated review flows,
review guards, completion count/list synchronization, workspace search and its
empty state, keyboard dialog dismissal, and horizontal overflow at 390, 768,
1024, 1280, 1440, and 1920 pixels. Reduced-motion checks verify rotation is
disabled and Eli's video is paused. Scoped lint passes. Repository-wide type
checking still reports errors outside these files.

Source files: `InboxHubPreview.tsx` owns the overview/session/dialogs;
`MagicBoard.tsx` owns task slides and clickable document visuals;
`OfficeMonitor.tsx` owns the passive popup stage; `popupScreenStyles.ts` styles
its black canvas and floating objects; `DocumentPreview.tsx`
owns contextual document views; `BusinessActivity.tsx` owns populated work and
follow-up lists; `magicBoardData.ts` holds sample tasks and sender context;
`magicBoardStyles.ts` and `businessPreviewStyles.ts` hold scoped styles.
Artwork is in `public/inbox-hub`.


The overview now uses EliWorkspace.tsx and workspaceStyles.ts for visual task
stations, named specialist portraits, meaningful progress stages, owner review
tabs, and a Done today tray. Only three active stations show initially; filters
and expansion expose the rest. Sample history is distinct from simulated session
completions. Magic Board attention headlines, amount, and primary handoff belong
to the featured document; supporting notifications retain independent timing.
Scoped lint and desktop/mobile browser checks passed, including filter counts,
preview opening, and active-to-completed synchronization. Repository type checking
still reports unrelated errors; none matched inbox-hub files.

The passive screen now shows one request at a time. screenRequests.ts defines
structured sample email details; ScreenRequestVisual.tsx renders seven distinct
artifact templates. Sender, request, amount, deadline, and teammate context share
one record. Two invoices exercise differing amounts and line items. The canvas
and reflection persist, while the request details reveal and leave together.
No live mailbox parsing or execution has been added.

The board title is now Inbox Hub. The separate voice pad accepts audio only
(new written memos are removed; older saved notes are retained). Capture, stop,
playback-source persistence and deletion use browser MediaRecorder and local
storage; live Inbox Memory remains disconnected. The record/save/reload flow
was checked with a synthetic audio stream. Both operational panels use equal
800px desktop / 760px mobile heights with keyboard-accessible hidden scrollbars.
The main page scrollbar is also hidden without disabling page scrolling.

Sidebar: Overview, Email, Office messages, Contacts, and Inbox Memory. Duplicate
work shortcuts, the mailbox list, workspace dropdown, and team footer are removed.
Return to Aspire home uses homeHref (defaults to / in the Expo route). The
standalone preview serves the existing dist build at http://127.0.0.1:4174/ so
home navigation cannot loop back to the preview. ASPIRE_HOME_URL can target an
already running app instead. This does not rebuild dist or bypass authentication.

FollowThrough.tsx now renders company identities, document miniatures, LED status
and waiting stages, next checks, and linked-case previews. Its views separate
Waiting, Your move, and Received. Simulated completions update follow-through
for the same task ID; explicit sample-response controls reopen that case in
Workspace / Need you. Finished session history is retained independently from
the current case state, so reopening does not erase earlier completed work.
No live mail, reminders, payment receipts, or signing outcomes are connected.

Construction review categories now sit directly beneath Inbox Hub. Overview
retains the passive screen; other categories use a fixed request-list/document
desk with a persistent action footer. Artwork comparison controls, task slideshow
layouts, and bottom slide tabs are removed. DocumentSheet is reused by the desk
and the expanded preview. The added meeting task requires an attendance choice
and review checkbox; its simulated completion updates pending counts and
follow-through using the same meeting case ID. Keyboard tab navigation, document
scrolling, previews, completion guards, and widths down to 390px were checked.

Readability pass: dark-surface descriptions and labels now use brighter neutral
text, with larger helper text across the workspace, follow-through, voice pad,
and review desk. Review dialogs use 12px labels, 15px body text (14px mobile),
and a wider 700px layout. Disabled controls retain a distinct state at 70% opacity.
Dialog sizing and horizontal overflow were checked at desktop/tablet/mobile widths.

Eli presence card: the quote and explanatory panels are replaced with a single
orb card and prominent Talk to Eli control. Voice pad stays separate below.
The existing sample talk dialog and context-specific review shortcut remain;
this change does not connect a live voice agent.
