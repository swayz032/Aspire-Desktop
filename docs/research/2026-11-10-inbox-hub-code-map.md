# Inbox Hub implementation map

Source inspection on November 10, 2026. Read alongside `2026-11-10-inbox-hub-workflow-research.md`.

## Scope and evidence standard

Inspected the desktop app (`Aspire-desktop`), backend (`backend/orchestrator`), and original mobile inbox (`Aspire/Aspire`). Also reviewed Aspire's local agent and coordination documents. Source searches excluded dependencies and focused on current source rather than archived/copied backend worktrees.

“Implemented” below means code was inspected. It does not mean the feature passed a live provider test, is deployed, has connected credentials, or completes the proposed cross-hub business workflow. No messages were sent, payments made, contracts issued, accounts changed, or provider calls executed during this inspection. Existing tests were located but not run for this research pass.

## Implementation inventory

| Area | Inspected evidence | What it establishes | Remaining verification |
| --- | --- | --- | --- |
| Desktop email | `server/mailRoutes.ts`; mounted in `server/index.ts:833`; `app/(tabs)/inbox.tsx` | Thread/message reads, send and draft handlers, attachment download, mailbox selection, current reading/composition UI | Connected account behavior, approval/receipt consistency across the direct desktop and orchestrator paths, attachment-to-business-work processing |
| Mailbox setup | `app/inbox/setup.tsx`; `server/mail/onboardingService.ts`, Google OAuth and Gmail/IMAP/Polaris modules | Setup/provider components exist beyond the layout prototype | Configured provider readiness and end-to-end onboarding |
| Eli | `backend/orchestrator/src/aspire_orchestrator/skillpacks/eli_inbox.py` | Read, keyword-based triage, draft/send methods and receipt-oriented results | Rich deadline/document/action extraction and authoritative specialist-backed business proposals |
| Invoice view | `app/finance-hub/invoices.tsx:100` onward | UI calls Stripe summary/list/create/action APIs | Actual provider state, supported invoice types and upstream source linking |
| Invoice synchronization | `backend/orchestrator/src/aspire_orchestrator/services/ingestion/invoice_ingestion.py`; `routes/ingestion.py:276` | Stripe created/paid/voided ingestion into invoice memory objects; scoped provider matching | Email/PDF supplier bill extraction is a separate capability; Stripe ingestion is not evidence of that path |
| Contracts / signatures | `app/finance-hub/documents/index.tsx:122`; backend PandaDoc client/webhook and contract/quote ingestion adapters | Finance documents fetch contracts; PandaDoc lifecycle processing exists; ingestion route selects contract versus quote by tags | Provider configuration, signing permissions, document/version linking, and completion propagated into each relevant UI |
| Meetings | `app/calendar.tsx`; `server/routes/zoom.ts`; backend calendar client and ingestion adapters; `routes/ingestion.py:458` onward | Calendar/conference code and Google/internal calendar ingestion exist | Email request to confirmed calendar event, conference prep, recap and downstream task completion as one verified flow |
| Office messages | Backend `providers/office_message_client.py`; desktop `lib/api.ts`, inbox page and `hooks/useRealtimeInbox.ts` | Office read/create/draft/send tools; database-backed inbox integration; realtime inbox subscription with polling fallback | Reliable business task extraction and shared status updates for each cross-hub case |
| Nora specialist handoffs | Backend `services/skillpacks/nora_orchestration_tools.py` | Dispatch functions for Adam, Quinn, Clara and Tec; Office message and memory functions | Current runtime registration and full task-result surfacing in the proposed owner overview |
| Shared execution | Backend `services/a2a_service.py`, `services/skill_router.py`, `services/workflow_tracker.py`, `temporal/workflows/*` | Agent task states, idempotency keys, compound routing, tracking and durable-workflow code | Which runtime path is active, provider health, synchronization convergence, and user-facing case projections |
| Service Hub | `app/service-hub/contracts.tsx`, `documents.tsx` | Both inspected routes render `ComingSoonStub` | Their destination surfaces need real implementation even though contract functionality exists elsewhere |
| Original mobile inbox | `Aspire/Aspire/app/(tabs)/inbox.tsx:9` | Reads `getOfficeItems`, `getMailThreads`, calls and contacts from `mockDb` | Must not treat mobile mock data as live desktop/business truth |
| New hub preview | `components/inbox-hub/InboxHubPreview.tsx` | Overview/sidebar/glass cards/chart/Eli layout and local interactions | All counts, activity, mailbox identity and briefings are samples; destination dialogs are not live workspaces |

## Material findings before calling the experience automated

### 1. There are multiple action paths

The desktop Gmail route directly builds and sends a message and then writes a receipt. The orchestrator has its own governed Eli tools. `server/agentToolRoutes.ts` also has a generic draft handler: around line 1246, its email/invoice/Office-note fallback returns a timestamp-based draft identifier and `pending_review`, without creating a persistent draft in that branch.

This is not proof that all drafting is a stub; the dedicated mail and backend paths have other implementations. It means the selected UI/agent route must be traced explicitly. A success-shaped response alone is not sufficient evidence that the desired artifact exists.

### 2. A proposal generation branch supplies unverified business terms

`backend/orchestrator/src/aspire_orchestrator/services/eli_agentic_rag.py:113` defines an advanced proposal body with fixed roofing scope, payment milestones of 30%/40%/30%, a seven-day acceptance deadline, and optional schedule claims. The advanced-proposal branch replaces `body_text` with that function's output around line 262. `nodes/param_extract.py` imports and calls the Eli RAG service.

These are source observations, not proof a particular live user request took the branch. Before emphasizing fast proposal completion, Eli should compose from Tim's verified estimate and the owner's approved terms, expose missing facts, and preserve the exact approved document version. Copy quality scoring cannot validate business truth.

### 3. Synchronization has foundations but is not established end to end

Provider ingestion, task tracking, canonical thread documentation and realtime hooks are useful building blocks. Their existence does not establish that an email attachment automatically produces a correct finance item, an accepted quote produces the intended next artifact, or a completed signature clears every waiting card.

The new hub needs an owner-facing aggregation of actual work state with source links, freshness, task ownership, blockers, approvals, and receipts. It should not calculate operational truth from sample UI counts or use workflow visibility tracking as the sole domain authority.

## Recommended hub composition based on this code

Use the existing black glass design, sidebar and Eli panel, and replace the main content emphasis with:

1. **Needs your decision:** verified invoice exceptions, bid/no-bid decisions, signature tasks and important Office blockers.
2. **Prepared for your review:** persistent reply drafts, Tim-backed proposal packets and calendar options, only after their artifacts exist.
3. **Team at work:** real A2A/workflow state, specialist responsibility and next checkpoint.
4. **Waiting on others:** replies, signatures, documents or confirmations; distinguish external waiting from internal failure.
5. **Confirmed complete:** provider-verified outcomes with their receipt and business-case links.

Keep full messages, contact management, contract documents, accounting and meeting controls in their destination workspaces. Reviewing a specific action can open a contextual panel without turning the overview into another email list.

## First integration proof to build after design agreement

Trace one intake message into one canonical opportunity or project case. Link an actual estimate/proposal draft, one owner review, a specifically approved email send, a later provider event, and the resulting status in Inbox Hub and the owning destination. Then repeat for invoice follow-up, meeting coordination and signature waiting.

Acceptance must cover duplicate delivery/retries, disconnected providers, amended deadlines, changed attachments, stale approvals, failed sends, and partial completion. Never imply that an entire chain completed because the first step returned success.

This map supports the product direction; a separate implementation plan and runtime checks are needed before shipping these workflows.
