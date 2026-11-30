# Aspire construction email workspace / research and design

## Verified from this checkout
- White-label hosting provider: PolarisMail (POLARIS in code), emailarray.com administration.
- server/mail/polarisClient.ts: provisioning and DNS health APIs.
- server/mail/imapClient.ts: IMAP/SMTP mailbox access and encrypted mailbox passwords.
- server/mail/googleOAuth.ts: Google OAuth and Gmail scopes; current token lookup is suite/provider scoped.
- app/inbox/setup.tsx: Choose Provider / Configure / Verify / Enable Eli.
- server/routes.ts: account-aware Google/Polaris dispatch for threads, detail, draft and send.
- server/mailRoutes.ts: an additional Gmail-only route implementation also exists. Verify actual route precedence and account selection before connecting the new UI.
- server/mail/onboardingService.ts: account capabilities exist, but provisioning existence alone is insufficient evidence of read/send capability.
- server/mail/verificationService.ts: default checks create drafts, may create a label, and send a test email. Setup currently auto-runs checks after OAuth. Test sends should be explicit and distinguishable from read-only validation.
- docs/agents/eli/06_ELI_MAILBOX_AND_GOVERNANCE_CANON_v1.md: mailbox-agnostic behavior, live thread truth, explicit send approval, no fabricated confirmations. Eli routes finance/contracts/calendar operations to the responsible specialists through the team.
- Local .env.local contains Google and Polaris configuration keys (values were not printed). This is configuration, not proof of a valid account connection.
- On inspection, localhost:5000 was unreachable; the 4173 standalone design preview was online. The preview has no live mailbox connection. No token validity, mailbox contents or production connection was queried, and no messages were sent.

## Current design direction: four full-page canvases
This supersedes the earlier conversation-list / reading-pane / Eli-rail proposal. The user explicitly chose separate Calendar, Search, Attachments and Compose canvases. Search is its own canvas, not a bar layered over the calendar. Eli is a floating bottom-right widget, not a permanent rail.

Shared shell: existing Aspire sidebar; compact mailbox selector, folder/label drawer and honest sync state; one understated mode dock. Black glass, sharp white type, restrained amber for Eli and primary actions, Aspire blue for brand. Keep controls stable, use short transitions, respect reduced motion and keyboard navigation. Essential sender, subject, amount and deadline text never depends on hover. No autoplay slideshow or extra dashboard cards.

1. Calendar canvas. Month/week/day email correspondence views. A date tile gives a legible sender/message glimpse and count/unread state. Selecting a date reveals that day's mail in place; opening a message enters focused reading with a slim date ribbon. Receive date is the default, Sent is an explicit mode. Invoice deadlines and meeting dates remain separately labeled facts, not received-date substitutions. Preserve selected mailbox, date, timezone and folder across compatible modes.
2. Search canvas. Start with a spacious central floating input and optional voice input. Example: "Find Cedar Ridge's Oakwood Plaza bid from last week." The submitted query moves up and the canvas displays matching conversations and attachment previews with editable account/date/company/project/type filters. Natural-language interpretation is an Aspire feature that translates into supported provider queries, not a native Gmail or Polaris guarantee. Display applied scope and partial/failed search states.
3. Attachments canvas. A date-grouped gallery of real PDF pages, invoices, agreements, plans and site photos. Show filename, sender/company, source mailbox and received date; show extracted amount/project/version only when grounded. Selecting a file opens a full viewer and source-email link. Preserve the selected date with a visible All dates option. Unsupported types get a truthful file tile and download action. Load previews on demand; do not create an indefinite mirrored attachment archive.
4. Compose canvas. A calm, wide writing surface with actual From identity, To/Cc/Bcc, subject, body, attachments and saved-draft state. Eli can prepare a draft, but the final recipients, attachment versions and send action remain explicit. Reply and reply-all preserve real message threading. Never promise undo-send or scheduling until an actual delayed outbox is implemented.

Focused reading is entered from any canvas. Show sender/company first, then subject and message content, dates, recipients and source attachments. A compact contextual action area can surface a grounded invoice amount, bid deadline, contract version, signature request or meeting invitation. Keep the full original email accessible. Opening a signature request or invoice uses the responsible connected workflow; showing it is not signing or paying it.

Eli widget: small bottom-right orb/button, expandable text/voice conversation, aware of the current account/date/search/message/document. It must stay clear of Send and document controls. Actions: summarize, explain the request, draft, propose routing invoice context to Finn, scope to Tim, meetings to Nora, office coordination to Ava. Front desk can contribute customer context through shared office memory where authorized. Reuse case/thread/document IDs with Hub work and follow-through rather than duplicating progress panels here. Show real action outcomes. Changing recipients/attachments invalidates an existing send approval.

## Provider reuse and implementation gaps
| Area | Existing local foundation | Work needed for the canvases |
| --- | --- | --- |
| Gmail connection | OAuth, token refresh, thread/message reads, drafts, sends, label list/create, attachment byte retrieval | Confirm local authenticated connection; reconcile duplicate routes; propagate account/query/label filters consistently. Current token storage is suite/provider scoped, so multiple Google accounts need explicit modeling. |
| Polaris business email | Domain/mailbox provisioning and DNS setup, encrypted mailbox credentials, IMAP reads, SMTP sends, IMAP draft append | Verify real transport health; consistent account selection, folder discovery, folder/flag actions and reconnect behavior. |
| Date canvas | Gmail query support exists in gmailClient; Polaris reads recent messages | Implement message-level date queries, timezone boundaries and complete pagination. Polaris fetches at most the latest 200 messages (often fewer), then slices offset inside that window; this is not full-history pagination. Use received timestamps, not sender Date headers or only latest thread date. |
| Search | Gmail client accepts q and labelIds; Gmail-only route forwards them | Account-aware route currently omits those filters. Implement Polaris IMAP search and pagination. Make all-account search explicit and report provider failures separately. |
| Attachment gallery | Gmail metadata plus byte download route; Polaris extracts attachment metadata | Add authenticated Polaris MIME-part download/preview, reliable MIME parsing and stable IDs. Existing Polaris attachment IDs are random per parse; thread IDs omit account/folder/UIDVALIDITY. Preview PDFs/images safely and provide honest fallbacks for CAD/other types. |
| Compose | Draft/send helpers for both; Gmail builder accepts Cc/Bcc | Current common dispatch does not carry full Cc/Bcc/attachment payloads; Gmail builder is single-part. Implement multipart attachments, consistent reply headers, draft update/autosave and real special-folder mapping. Polaris draft append currently assumes Drafts. |
| Mail organization | Gmail label helpers; Polaris folder parameter and unread flags on reads | Add actual archive/read/star/trash/folder mutation adapters and reconcile results. A label is not an IMAP folder. Hide unsupported actions rather than claiming success. |
| Freshness | Interactive mailbox reads | Add Gmail watch/history incremental synchronization; implement appropriate IMAP incremental sync/polling and optionally IDLE after capability checks. Show real last successful sync and reconnect status. |

An email correspondence calendar does not require Google Calendar access. Actually listing/bookings meetings is a separate Nora/calendar integration. Current Google OAuth scopes cover Gmail, not Calendar or People. Polaris documents CalDAV/CardDAV and ActiveSync for Enhanced accounts; verify the subscribed plan and integration before promising calendar/contact synchronization. Email sender autocomplete can use verified message participants and existing authorized Aspire contacts; do not imply a Google Contacts import already exists.

## Suggested delivery order
1. Reconcile authenticated account-aware routes, connection health, stable IDs and provider capability reporting. Replace automatic setup mutations with explicit tests.
2. Implement date/search pagination, attachment retrieval and complete draft/reply/send payloads. Verify against isolated test mailboxes without unsolicited sends.
3. Build the shared shell and Calendar canvas with focused reading and real loading/empty/error states.
4. Add Search and Attachments canvases on the same query/context model, then Compose with provider-backed autosave.
5. Connect the contextual Eli widget and shared team case handoffs, then validate accessibility, mobile behavior, account isolation and action outcomes.

## Setup
1. Connect Gmail/Google Workspace through Google consent, or create/connect Aspire Business Email hosted through PolarisMail.
2. Show the actual connected identity and verified capabilities. Polaris provisioning includes domain ownership, provider-supplied MX/SPF/DKIM and delivery checks. Never change Gmail MX simply to connect via OAuth; domain migration is a separate explicit flow.
3. Non-mutating connection checks first. Test drafts, labels, and test sends must be explicit actions. Provisioned is not equivalent to receiving and sending successfully.
4. Configure Eli per mailbox: summaries, drafting, proposed case sharing and memory. External sending follows Aspire's explicit approval contract. Disconnect, revoke access, retention/deletion controls and reconnect states remain visible in settings.

## Provider sources checked 2026-11-14
- https://developers.google.com/workspace/workspace-api-user-data-developer-policy
- https://developers.google.com/workspace/gmail/api/auth/scopes
- https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance
- https://developers.google.com/workspace/gmail/api/guides/sync
- https://developers.google.com/workspace/gmail/api/guides/filtering
- https://developers.google.com/workspace/gmail/api/guides/labels
- https://developers.google.com/workspace/gmail/api/guides/push
- https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages.attachments/get
- https://www.polarismail.com/white-label-email-hosting-for-resellers/
- https://www.polarismail.com/quick-setup-guide/
- https://www.polarismail.com/quick-setup-guide/create-email-address-using-your-own-domain/
- https://www.polarismail.com/terms-of-service/
- https://www.polarismail.com/aup/

Gmail permits email clients and appropriate productivity features including AI summaries. Request only necessary scopes; restricted-scope production verification/security requirements must be assessed for Aspire's actual data processing. Clearly disclose AI/third-party processing and honor revocation/deletion. Do not use Workspace data to train or improve general models. Memory must not become an indefinite full-mailbox copy; retain only permitted and necessary user-specific context with deletion controls, under applicable provider terms.
Polaris branding can be white-label. Use its actual supported mailbox capabilities and domain configuration; honor anti-spam rules and rate limits. Sending mailbox acceptance is not proof of recipient delivery. Do not claim policy compliance from UI design or credential presence alone.
