# Aspire Construction Office — Finance Hub / Finn + Inbox / Eli + full team

**Status (November 15, 2026):** Implementation contract and verified code inventory, not a claim of completed production integrations.

## Launch boundary

Aspire's FIRST office is for SMB construction-company owners. The owner should understand, within seconds, the financial situation of their company and projects, the biggest issue requiring action, and their next step.

Keep three stage selectors visible; one cinematic hero stage may be selected at a time; its related story cards appear below. Retain Finn in the Finance Hub right panel. The nine cards and visual charts must use evidence-backed construction data, not fictional production metrics. Never rely on autoplay to reveal urgent problems. Charts are labeled directly and support "show me why" drilldowns. The interface should convey the same facts with motion reduced/off.

## Specialist ownership

| Role | Owns | Finance / Inbox collaboration |
| --- | --- | --- |
| Ava | Chief of Staff, coordination, escalation, owner's approvals and office follow-through | Coordinates multi-agent cases; does not invent finance/job truth |
| Finn | Finance Hub, provider-grounded cash, books, payroll/tax context and finance story | Interprets company finances; requests specialist work, shows receipts and current states |
| Eli | Inbox, business email, correspondence, attachment context | Links real message/thread to job and finance case; drafts owner-reviewed follow-ups |
| Nora | Meeting schedules, meetings, prep/recaps | Schedules kickoff, customer, subcontractor and review meetings after appropriate approval |
| Tiffany / Sarah | Front desk calls, customer texts/intake, urgency and callbacks | Attach caller notes to existing customer/job case; propose authorized responses, not collections promises |
| Clara | Contracts and versions | Validates approved terms, retainage clauses, change orders and execution state |
| Tim | Service Hub jobs, job-cost plans, project budgets, estimates | Validates job facts against actual project work; does not override Finance Hub financial records |
| Quinn | Quotes, estimates issued to customer, invoices and progress billing | Prepares or verifies document versions and payment milestones; no autonomous issue/send |
| Russ (under Tim) | Marketing and sales, leads and opportunities | Serves construction growth/bid stories via Tim, with Ava coordinating office-wide work |

The current agent/session config explicitly lists Ava, Sarah, Eli, Finn, Nora. Back-end skillpacks for Clara and Quinn were located. The inspected coordination adapter canon covers Ava, Sarah, Eli, Nora, Finn, Tim, but not yet Tiffany, Clara, Quinn, or Russ as dedicated adapter contracts. Do not infer those four are automatically wired end-to-end.

## Nine construction-first financial stories

| Stage | Owner-facing story | Construction truth it must explain | Lead and collaborators |
| --- | --- | --- | --- |
| Where do I stand? | Your money today | Available cash and verified near-term project obligations | Finn; Tim, Ava |
| Where do I stand? | Your week ahead | Incoming progress payments vs crew payroll, material bills, supplier and subcontractor commitments | Finn; Tim, Quinn, Nora, Ava |
| Where do I stand? | What you're keeping | Job profitability: approved value, realized revenue, actual labor/material/sub costs | Finn; Tim, Quinn |
| What needs attention? | Get paid | Overdue invoices, progress billing, owner-approved follow-up, retainage where verified | Finn; Quinn, Eli, Tiffany/Sarah, Ava |
| What needs attention? | Pay your team | Payroll due, cash required, verified ADP/payroll status, subcontractor obligations tracked separately | Finn; Tim, Ava |
| What needs attention? | Keep your books ready | Supplier receipts, purchase-to-job matches, contract and invoice exceptions | Finn; Eli, Tim, Clara |
| What needs attention? | Stay ahead of taxes | Supported tax estimates, readiness, missing data and appropriate licensed-professional boundaries | Finn; Ava, Tim |
| How do I move forward? | Build your cushion | Reserves after cost-to-complete and known commitments; uncertainty made visible | Finn; Tim, Ava |
| How do I move forward? | Your next big move | Affordability of bidding, capacity, signed work and projected cash; options not guarantees | Finn; Ava, Tim > Russ, Quinn, Clara, Nora, Eli |

The maintained typed map is in `lib/constructionFinanceTeam.ts`.

## One case, multiple surfaces, one source of truth

Canonical key: tenant + suite + office + case + optional project/job/customer/thread/document identifiers, with source provenance, freshness, version and correlation ID. A case starts from a verified email, call, invoice, meeting, signed contract, project record, or provider event. A handoff references that original evidence rather than copying it into independent agent memories.

- Inbox Hub / Eli owns email provenance, thread and drafts. The **new Inbox Hub presentation is not the backend**: its sample tasks/review interactions must not be ingested as verified events.
- Service Hub / Tim owns job scope, budget and cost-to-complete assumptions, with relevant estimate and evidence references.
- Quinn owns quotes and customer-issued invoice artifacts. Preserve exact version, sent/draft/paid state and provider receipts.
- Clara owns contract terms, signed version, retainage and change-order context.
- Finance Hub / Finn owns actual company financial interpretation, connected financial provider freshness, and reconciled state.
- Ava owns cross-team coordination and escalation, not a second ledger.
- Nora owns meeting artifacts; Tiffany/Sarah own caller intake and callbacks; Russ owns sales/marketing under Tim.

## How the owner experiences it

Example A: **Customer hasn't paid a progress invoice.**
1. Finn displays the actual invoice amount, aging and customer/project context, with evidence and last sync. If insufficient data, say so rather than display green.
2. Quinn verifies the correct progress invoice and any retainage terms; Clara resolves applicable contract uncertainty.
3. Eli reads the linked inbox thread and prepares a reminder. Finn can show a preview inside "Get paid"; it must NOT say "sent" until the owner approves and the mail provider confirms acceptance.
4. After the receipt/status propagates, the Finance Hub story, new Inbox Hub follow-through, and Ava's overview show the same case status. A payment appears as paid only after the authoritative payment/invoice source confirms it.

Example B: **Supplier sends an unexpected materials invoice.**
1. Eli links message and attachment, retaining original sender/document/version.
2. Tim identifies the job, estimate allowance and cost code. Clara checks scope/contract when necessary.
3. Finn explains the projected impact on job margin and the week's cash and labels uncertain amounts.
4. Owner reviews any proposed bookkeeping correction or payment. Completed provider actions require receipts, not merely task completion flags.

Example C: **New bid request arrives by phone or email.**
1. Tiffany/Sarah or Eli record original request and project case.
2. Ava routes it to Tim; Tim assigns Russ the lead/sales follow-through and uses estimate scope with Quinn.
3. Finn verifies cash capacity without approving the bid or inventing profit. Clara reviews terms; Nora arranges a meeting where approved.
4. One owner decision is presented, with source links and reviewed terms. Issuing a quote/contract/email requires explicit owner authorization and later receipt.

## Proposed handoff contract

The new pure contract in `lib/constructionFinanceTeam.ts` verifies base scope, evidence, thread linkage, agent ownership and potentially consequential action types. It only produces a **proposed, not-started** handoff; no HTTP endpoint, email, payroll, invoice, contract, or provider mutation occurs from this helper.

A live server implementation must authenticate the caller, authorize tenant/suite/office/case scope, confirm source-version ownership and capability, deduplicate by idempotency key, route through the existing A2A/approval bus, persist case/workflow state, invoke the appropriate specialist, and materialize receipt-linked status for both hubs. All agent claims must derive from these server and provider outcomes.

## Verified local foundation vs outstanding work

**Found in source:** Finance Hub has an existing right-side Finn rail and voice/chat, finance snapshot API usage and an older seven-mode carousel. The new Inbox Hub is a distinct design preview with simulated review/completion, while real mail providers and routes live elsewhere. The backend includes skill routing, A2A task tracking, workflow tracking, finance/invoice ingestion and agent-specific packs. Existing coordination documents demand a shared event envelope, tenant isolation, server-only writes and receipts.

**Not verified:** Nine cinematic story cards live in Finance Hub; live case aggregation from Inbox to Finance; reliable cross-agent routing for Tiffany, Russ or the full team; inbox-to-finance document extraction; provider-confirmed completion updates across every surface; multi-mailbox source isolation; end-to-end provider tests and deployment. The finance story config also contains fallback example figures when snapshots are absent: replace with honest unavailable/partial-data states before construction launch.

## Build acceptance gates

1. Stabilize a canonical construction case ID with project, customer, email thread, invoice, contract, estimate and meeting source references, all tenant scoped.
2. Make new Inbox Hub use real provider-backed task projections instead of sample counts and local "complete" flags.
3. Surface Finance Hub nine stories from verified finance/project read models; display data freshness, evidence and unknown states. Keep Finn on the right.
4. Route Finn-to-Eli/Quinn/Tim/Clara/Nora/Ava/Sarah/Tiffany (and Tim-to-Russ) through server-authorized A2A tasks. Unavailable specialists produce a visible "can't route" state, not a fabricated success.
5. Require owner review for external sending, meeting booking, invoice/contract issuance, payroll/payment and writebacks. Changed documents or recipients invalidate approvals.
6. Propagate confirmed outcomes into Finance Hub, Inbox Hub, Office Memory and Ava's work queue with original case/source identifiers and receipts.
7. Test duplicates, stale/provider-disconnected state, wrong tenant, source revision, partial completion, access denied, failed send, and races between mail and invoice updates.
8. Run one full construction workflow with real test accounts and authorized controlled sends before calling cross-team collaboration production-ready.
