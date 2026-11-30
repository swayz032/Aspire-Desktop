# Inbox Hub: business work arriving through communications

Research and product recommendation, November 10, 2026. This is not an implementation audit or an approved implementation specification. The current layout is a sample-data prototype; the workflows below are proposed behavior.

## Product objective

Help an owner understand what requires their judgment, review prepared work, and move business forward without manually transferring context between email, Office messages, Finance, Service, Front Desk, and conferences. Eli owns the communications experience; Ava coordinates across domains. The runtime orchestrator remains the execution authority.

The overview should answer four questions: What needs me? What has the team prepared? What are we waiting on? What actually completed?

## Research findings

1. **Email work includes tasks beyond reading and replying.** Microsoft's 2019 email triage study describes task management as a major part of triage and reports that 75% of deferred emails in its study required a task. This is knowledge-worker research, not a representative survey of all business owners. Product implication: extract the required work and its dependencies instead of prioritizing unread counts. [Study](https://www.microsoft.com/en-us/research/wp-content/uploads/2019/02/Email_Triage_CHIIR19.pdf)

2. **Unpaid invoices represent a concrete business problem.** Intuit's 2025 US survey reports 56% of surveyed small businesses had outstanding invoices, with an average outstanding amount of about $17,500 among affected businesses. This does not mean every invoice is overdue or every business has this exposure. Product implication: distinguish incoming bills from outgoing receivables, and distinguish overdue, disputed, awaiting approval, and paid. [Report](https://quickbooks.intuit.com/r/small-business-data/small-business-late-payments-report-2025/)

3. **Embedded actions and email scheduling already exist.** Outlook supports actionable approvals, and Gmail supports turning messages into calendar events and negotiating meeting times, subject to account availability. Therefore buttons and scheduling alone are not unique differentiation. Aspire's opportunity is continuity across the whole business case, its specialists, and verified outcomes. [Outlook](https://learn.microsoft.com/en-us/outlook/actionable-messages/) · [Gmail scheduling](https://support.google.com/calendar/answer/16865706?hl=en)

4. **Document state can be driven by provider events.** Docusign distinguishes sent, viewed, completed, declined, and voided events. Product implication: show the verified agreement state; an email saying “signed” is not sufficient evidence of provider completion. Inbound agreements also require the appropriate account visibility and integration permissions. [Event definitions](https://developers.docusign.com/platform/webhooks/connect/event-triggers)

These findings support a work-and-decisions hypothesis. They do not prove Aspire retention, customer preference, automation reliability, or current integration availability.

## Local Aspire grounding

Reviewed:

- `docs/agents/eli/03_ELI_TASK_WORKFLOWS_v1.md`: live inbox triage, draft/reply/follow-up workflows, explicit confirmation and governed sends; outside-domain work returns to Ava.
- `docs/agents/eli/08_BACKEND_ALIGNMENT_FINDINGS_v1.md`: documented mailbox tools and gaps. This document describes an earlier scan; its findings require verification against current code and runtime.
- `docs/agents/coordination-spine/01_ARCHITECTURE_AND_RULES.md`: domain truth ownership and shared execution surfaces.
- `docs/agents/coordination-spine/03_THREAD_REGISTRY_AND_MEMORY_MODEL.md`: canonical invoice, quote, contract, project, meeting, and task threads; approval/receipt references and freshness timestamps.
- `docs/agents/coordination-spine/04_AGENT_ADAPTER_CONTRACTS.md`: Ava routing, Eli communications, Sarah intake, Finn financial interpretation, Tim service/estimate continuity, and Nora meeting preparation and recap.
- `docs/agents/nora/08_NORA_TEAM_ROUTING_POLICY_v1.md`: specialist task routing, including Quinn for invoice/quote drafting and Clara for contract/signature packets.
- `docs/agents/finn/03_FINN_TASK_WORKFLOWS_v1.md`: financial truth, freshness, review workflows; Finn never moves money or silently changes books.

User-facing Front Desk naming includes Tiffany/Sarah. The reviewed local adapter documents specifically name Sarah. Keep the requested product naming while verifying actual runtime identities before integration.

## Proposed business workflows

| Incoming work | Preparation | Owner's decision | Verified continuation |
| --- | --- | --- | --- |
| Supplier invoice | Eli links the message/PDF to the supplier and job; Finance checks matching state, potential duplicates, amount, and due date | Review discrepancy or approve the specified supported bookkeeping step | Finance owns invoice/bookkeeping truth; Eli prepares the appropriate response. This is not payment authorization. |
| Unpaid customer invoice | Finance verifies receivable state; Eli prepares a reminder using customer and project context | Review and approve the specific reminder | Sending is recorded; a later provider-confirmed payment updates linked views and cancels obsolete reminders. |
| Meeting request | Eli extracts intent, attendees, duration, time-zone uncertainty; Ava coordinates the calendar path; Nora prepares the conference context | Confirm a specific time and recipient list | Calendar confirmation, conference details, and permitted follow-up share the same case links. A proposed time is not a booked meeting. |
| Important Office message | Eli identifies a decision or deadline; Tim or the appropriate specialist supplies project facts | Choose an option or request more information | Decision and approved communication update the same project thread; unresolved blockers remain visible. |
| Signature request | Link the exact document version, signer, due date, and provider status; appropriate contract specialist supplies review context | Open and personally review/sign through the authorized signing flow | Verified provider completion updates the contract and its downstream task dependencies. Eli does not impersonate a signer. |
| Proposal request | Tim prepares scope/estimate context; finance specialists contribute applicable constraints; document specialist prepares the packet; Eli drafts the covering message | Review scope, pricing, exclusions, recipients, and attachments | Approved proposal version is sent through the governed path, then tracked for response and follow-up. |
| Bid invitation or amendment | Extract deadline/time zone, eligibility, required documents, scope changes, and missing information; Tim assesses readiness | Make bid/no-bid and submission decisions | Track the latest bid version and evidence of submission. An extension or amendment invalidates stale summaries and approvals as appropriate. |
| Front Desk intake related to email | Front Desk captures the lead, identity, urgency, and requested next step | Review only the unresolved choice, if one exists | Ava coordinates the appropriate job/meeting/email path; Inbox shows the linked work outcome, not a duplicate phone/SMS inbox. |

## Example: one opportunity across the team

A prospective client emails a bid invitation. Eli recognizes the opportunity and links the files. Ava coordinates the case. Tim prepares scope and identifies missing information. Front Desk can contribute verified intake from an earlier conversation. Nora prepares a requested scope meeting. Meeting decisions update the estimate assumptions. Applicable finance specialists prepare financial context and draft artifacts. Eli prepares the reviewed proposal email. The owner approves the defined send action. Acceptance or a completed signature advances the same case; Finance handles the applicable invoice workflow through its supported specialists and tools.

At every step the interface distinguishes requested, prepared, approved, executing, waiting, blocked, and confirmed complete. No stage implies the next stage succeeded automatically.

## Revised overview layout

Preserve the thin black glass finish and sidebar, but give the page's space to operational value:

1. **Compact outcome briefing:** a live, evidence-linked summary of deadlines, pending decisions, and prepared work. No generic slogan taking the primary area.
2. **Needs your decision:** the principal area, with a small ranked set of business cases. Each shows the consequence, deadline, next decision, and prepared evidence. These are work summaries, not email rows or a reading pane.
3. **Ready for review:** prepared replies, proposal packets, meeting options, and documents. Review occurs in a contextual sheet with exact recipients, versions, amounts, and approvals where applicable.
4. **In motion / waiting:** work delegated to the team, external replies, pending signatures, outstanding information, and blockers. Each has an owner and next checkpoint.
5. **Confirmed outcomes:** completed sends, confirmed meetings, finished document flows, and other provider-backed outcomes. Avoid fabricated “hours saved.”
6. **Eli's right panel:** animated identity plus a concise explanation of what is ready, why it matters, and a contextual next action. Voice/chat use the same underlying case context when integrated.
7. **Small secondary visual:** work due/completed or blocked/ready, using well-defined state transitions. Raw communication volume is optional and secondary.

Move the large Email/Office/Contacts shortcut cards into a smaller shortcut strip because the sidebar already provides those destinations. Counts act as filters; they should not create duplicate tasks.

## Shared work record and synchronization requirements

Link each work item to its canonical business object and workflow instance. One project can have several distinct invoices, bids, agreements, and meetings; matching the same customer is not enough to merge them.

Keep source messages, attachment versions, entity IDs, specialist owner, deadlines with time zone, dependencies, draft artifacts, approval scope/version, execution receipts, source freshness, and unresolved uncertainties.

- Domain systems retain authority: Finance for invoice/payment truth, Service for job/estimate truth, Calendar/conference systems for meeting truth, signature provider for signature truth.
- Use the governed coordination/execution path, not direct autonomous actions from UI cards or peer-to-peer agent instructions.
- Handle retries and duplicate events without repeating sends or creating duplicate meetings/invoices.
- Reconcile missed events. Mark stale/disconnected data explicitly, rather than presenting a synchronized state that is not known.
- Cancel outdated reminders when work completes. Reopen review when an amendment changes a deadline, recipient, document, or approved action materially.
- Owner approvals must be specific to action, recipients, artifact versions, and material terms. A generic “handle everything” control is not a substitute for required authority.
- Preserve tenant access boundaries and visibility restrictions across agents, attachments, and shared views.

## Validation and delivery order

Start with a revised visual prototype of three realistic cases: invoice follow-up, proposal/bid review, and a meeting request, plus one blocked signature case. Use clearly labeled sample states. Review the overview before changing live execution.

Then audit the live event, matching, drafting, approval, provider, and receipt paths for those workflows. A documented adapter does not establish that a live integration is functioning.

Measure: time to identify the highest-priority decision; time from intake to a reviewable artifact; approved task completion; duplicate and correction rates; missed deadlines; pending-work age; weekly repeat use. Compare to the owner's current process. Faster safe completion matters more than time spent on the hub.

Open design decision: the first business scenario to optimize. Proposed starting point: a client opportunity from inbound request to reviewed proposal, alongside the invoice and meeting cases, because it demonstrates shared context across the team.
