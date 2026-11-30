# Finance Hub rotating workspace ? implementation report

## Implemented

- Installed Motion reused for a genuine 700ms CSS-perspective cube rotation of the entire left workspace. Perpendicular front/destination faces, vertical-axis rotation, reduced-motion support, inert/aria-hidden inactive faces, keyboard focus after settling, and reverse rotation.
- Cinematic front stays mounted: same three stages, nine approved stories (3/4/2), source photography and stage pills. Needs Attention's fourth card remains reachable; carousel and parent scroll positions restore on return.
- Nine intelligence destinations with distinct metric definitions, source details, cash comparisons, recorded-transaction chart, source-backed breakdown ring (overlapping balance totals are not combined), seven-day source-dated timeline, collection/payroll event history, reconciliation flow, tax preparation path, reserve and investment scenarios.
- Large white financial figures (28?42px), readable body text, black thin-border cards. Front Desk's actual card/glass constants extracted and shared without changing Front Desk appearance.
- Finn stays outside the rotating surface. His original floating video orb, voice/video/chat entry points and conversation infrastructure remain. Stage/story context is supplied through the existing voice/chat screen context.
- Persistent Finn Workspace tabs: Completed Today, In Progress, Needs Attention, All Activity. Receipt/approval records drive statuses, timestamps, explicit agents/collaborators, summaries and HTTPS output links. Missing assignments are labeled; PENDING never becomes running. Receipt success is labeled as receipt success, not proof of an unrecorded customer outcome.
- Read-only authenticated `/api/finance/activity`: both queries bind the middleware-authenticated suite, ignore client suite IDs, and report history/approval availability independently. Snapshot, event history and activity failures remain independent. Retry Sources / Review Connections appear inside intelligence, not over the cinematic front.
- Existing Understand / Choose / Review action flow retained; no financial writes, messages or payroll execution added.

## Changed files for this upgrade

- `app/finance-hub/index.tsx`: load independent workspace sources and pass them into the existing Overview.
- `components/finance/storytelling/FinanceStoryExperience.web.tsx`: persistent two-column composition, context and focus restoration.
- `components/finance/storytelling/RotatingFinanceWorkspace.web.tsx`: reusable two-face cube.
- `components/finance/storytelling/FinanceIntelligence.web.tsx`: story-specific metrics, visualizations, preparation and explicit owner-entered scenarios.
- `components/finance/storytelling/FinnWorkspace.web.tsx`: persistent activity/task record interface.
- `components/finance/storytelling/financeWorkspaceData.ts`: strict event/activity normalization, status/date filtering and relevance.
- `components/finance/storytelling/useFinanceWorkspaceSources.ts`: independently recoverable authenticated reads.
- `components/finance/storytelling/FinanceWorkspaceStyles.ts`, `types.ts`: responsive presentation and source contract.
- `components/front-desk/frontDeskCardStyles.ts`, `FrontDeskHubSkeleton.tsx`: shared existing surfaces; minimal constant extraction only.
- `server/financeRoutes.ts`: suite-scoped read-only activity route.
- `__tests__/lib/financeActivityRoute.test.ts`, `financeWorkspaceData.test.ts`, browser fixture and verification scripts: coverage for this upgrade. The prior verification command delegates to the current suite.
- Planning record: `docs/superpowers/plans/2026-11-16-finance-rotating-workspace.md`.

## Verification

- 21 tests pass across five suites: activity API authentication/suite binding/partial failure; receipt state interpretation and unsafe-link handling; financial provenance/cents; agent context; session continuity.
- Actual production components in Playwright: all nine forward/reverse story transitions, real intermediate matrix3d transform, stationary Finn column, retained video element and active voice UI state, all activity views, owner planning calculations, fourth-card carousel restoration, keyboard focus restoration, reduced motion, and no horizontal overflow at 320/390/768/1024/1536/1920px. Zero page errors.
- Browser communication/router boundaries are explicit test doubles. This verifies UI continuity, not a live provider voice/video call or real financial transaction.
- Expo web production export succeeds. Published staged assets to local `dist` while preserving existing HTML bootstrap and older hashed bundles for open tabs.
- Local web, Supabase auth and orchestrator health endpoints return 200. Anonymous activity access returns 401. Anonymous browser reaches the normal login page without page errors. No sign-in bypass or credentials changed.
- Repo-wide TypeScript check reports 159 existing errors outside this change; no diagnostics in the modified Finance workspace files.

## Assets

No new generated imagery or screenshot crops. Existing independent masters reused: My Money hero 1916x821; the other 11 canonical hero/story scenes 1672x941. Optimized WebP variants are capped at native dimensions, recorded in `assets/finance-story/manifest.json`. These are not native 4K assets. Finn's existing 1536x864 video and existing poster are reused.

## Limits / external configuration

- The snapshot does not currently expose verified committed cash, retained cash, complete account breakdowns, current invoice aging, ADP funding/deadlines, tax liabilities or reserve balances. Unknowns display an unavailable mark, not zero. Event history is explicitly not an invoice ledger or account balance forecast.
- Tax content is a preparation guide; it does not calculate personalized liabilities, eligibility, filing deadlines or optimized tax advice. Review with a qualified professional is required.
- Reserve/investment calculators use clearly labeled, unsaved owner-entered scenarios. They do not move money or establish affordability.
- Activity is the latest 100 matching receipts plus 100 pending approvals, not a complete workflow-engine task census. Running work requires explicit RUNNING/IN_PROGRESS records; progress percentages are not invented. Only recorded collaborators and output URLs appear. Refresh is manual; complete live task streams require a verified orchestration feed.
- Receipt history opens the real `/receipts` workspace; approval review opens the existing `/session/authority` queue. Exact-item deep linking is not implemented by those existing pages. An item without an attached output shows its actual available summary, not an invented artifact.
- The new experience targets the local web application, including responsive mobile browsers. Native iOS/Android retain their existing fallback.
- Live connected-account, ADP and provider-session end-to-end checks require an authenticated owner session and configured services; they were not claimed as tested.

Final review correction: transaction charts allow only explicitly posted transaction event types. Balance snapshots, invoice creation, payroll calculations and proposals are excluded. A regression test protects this distinction. Individual events can overlap across providers and are not summed into a cash position.

## Follow-up: premium presentation correction

The owner's screenshot exposed a host-font regression and an activity-domain filter error. Overview now explicitly declares its sans-serif UI font stack rather than inheriting browser serif text. The approved serif story headings are preserved. The overview resets its enclosing scrollers on entry to reveal the hero and Finn; story-return scroll restoration remains intact.

The shared activity-domain pattern uses word boundaries, preventing `book` from matching `playbook` and bringing unrelated material-price operations into the finance feed. Receipt-derived titles are presented in plain owner language without inventing completed business outcomes. Exact technical names, IDs, source status and full timestamps remain available only in expanded details. Unassigned-agent warnings are also confined to details.

Finn Workspace now presents truthful review/running counts, readable status icons, concise business summaries, three recent items and Show More. It has no nested log scrollbar. Unavailable counts use a dash rather than a fabricated zero. No history was deleted or rewritten.

Verification: 23 focused tests pass; actual component browser suite passes all nine transitions, carousel restoration, reduced motion and six viewport widths. Added regression checks for host-serif typography, visible hero at entry, and absence of a nested activity scroll box. Image `output/finance-story-verification/premium-workspace-front-desktop.png` is a verification screenshot of production components with explicitly labeled test data.

## Follow-up: compact visual fintech rail

Replaced the remaining tall activity stack with an icon-led segmented tab bar, a source-backed status ring and count legend, and exactly two compact activity rows per page. Previous/Next controls retain access to the full loaded history without expanding the panel. Status counts are actual loaded records; no health score, progress percentage or invented work was added.

Finn's uncaged original orb remains in the upper panel, with Voice/Video/Chat arranged in one compact icon row. The financial-context explanation is available in a disclosure. Voice/video/chat hooks and providers remain unchanged.

Task details now use a native accessible dialog outside the rail, with Escape, focus trapping, explicit close and original review/output actions. Technical details stay in a closed disclosure. Opening an activity no longer increases the sidebar height.

Browser verification now asserts a combined desktop rail height <=900px, two visible work rows, a single-line segmented tab container, a visible status SVG, pagination and dialog Escape behavior, in addition to all nine story transitions and responsive checks. The 23 focused tests pass. The production Expo web export is staged before local publication.

## Follow-up: generated task artwork and matching surfaces

Removed the Workspace status chart entirely. The primary controls are now clear Active / Needs Attention / Completed task-state tabs with original generated transparent icon artwork: sapphire optical-glass workflow arrow, amber glass notification bell, emerald glass checkmark with titanium surfaces. All Tasks remains available; counts and filters still derive exclusively from real loaded activity.

Finn and Workspace share the exact same CSS background token, `--finn-panel-background` (linear gradient from #101113 to #0b0c0e). Workspace shows three readable tasks per page, retaining the separate accessible detail dialog and previous/next pagination. Its useful task length is intentionally greater than the previous two-row compact version without becoming a continuous log.

Three masters saved in `assets/finance-workspace/originals/`: active-v1.png and attention-v1.png are 1254x1254; completed-v1.png is 1312x1199. All have a real alpha channel with transparent pixels. 128x128 and 256x256 WebP variants preserve alpha for production. Provenance, exact dimensions and variant sizes are recorded in `assets/finance-workspace/manifest.json`. This artwork is generated bitmap imagery, not stock outline icons or native vector artwork. No dashboard screenshots or baked-in task labels are used.

Verification: 23 tests pass. Browser checks assert exact matching panel backgrounds, no Workspace ring/chart, three generated icons loading, three visible tasks, pagination, task filters/dialog, nine story transitions and responsive/reduced-motion behavior. Existing asset and live-provider limitations elsewhere in this report remain applicable.

## Follow-up: real task feed, deduplication and professional tabs

The owner rejected the generated glass icons and illustrated status cards. They are no longer rendered. The current interface uses three compact professional SVG icon tabs: Active, Attention, Completed. The All Tasks control, manual refresh, history label, page count and paging arrows are removed. A bounded task list scrolls through older matching work with progressive rendering. The panel retains Finn's background.

The activity API now reads the actual orchestrator receipt format: generic receipt_type plus nested action.action_type / tool_used, redacted input/output business references, result summaries and recorded output URLs. Explicit Finn actor UUIDs follow the receipt store's documented uuid5 mapping. The API also reads suite-scoped public.a2a_tasks and pending approvals. Each source reports availability independently. Passive notifications (including cash_received), snapshot reads, ingest/sync plumbing and policy/auth infrastructure are excluded from the visible task feed.

Completed includes earlier completed work, rather than only today's receipts. Durable done/in_progress/created/claimed statuses are mapped without presenting queued or claimed work as running. Specific customer/invoice/document references are attached when present. No missing customer names, successful outcomes or artifacts are invented.

Rows group by business resource or workflow correlation plus action. Repeated receipts collapse to one latest work item while supporting receipt IDs remain in technical details. When a completed task and completed execution receipt describe the same identified action, the available actual summary/output is retained. Distinct business resources and separate actions remain separate. Deduplication relies on recorded identifiers, never title similarity alone.

Activity refreshes automatically every 30 seconds while visible, without clearing the list on each poll. Open task details remain available during same-suite polling. Suite changes immediately hide old source data and remount only Finn Workspace, closing its prior cached details without interrupting the stationary Finn component.

Verification: 29 focused tests pass, including generic receipt metadata, three-query tenant binding, task statuses, previous-month completed work, passive event exclusion, duplicate grouping and retained execution output. All three SQL statements were validated against the local database using EXPLAIN only, without reading business rows. Actual production component browser checks pass nine transitions, three tabs, removed controls, matching backgrounds, task dialog/keyboard and six responsive widths. Owner-specific completed records were not independently inspected through an authenticated browser session; their displayed contents remain entirely service-derived.

## Follow-up: task evidence, participant portraits and aligned counts

Identified the reported non-task entry at its source: quickbooksRoutes emits a successful `quickbooks.disconnect` receipt. A shared `isFinanceWorkItem` gate now applies on the API and in client normalization. Provider connection/OAuth/health/refresh notifications are excluded for every source. Receipt-only rows require a business operation plus an identifiable resource, subject or attached result. Actual assigned tasks and approval requests remain valid, while passive cash/payment events and generic finance checks are excluded. A real invoice-send failure caused by a disconnected provider remains a valid blocked business task; the standalone disconnect alert does not.

Actual recorded task collaborators are projected from payload.from_agent, requested_by and explicit collaborators; no names are inferred from domain or displayed as pretend teamwork. Existing approved project portraits for Finn, Eli, Ava, Clara, Nora, Quinn, Sarah and Cole are reused as optimized 96px WebP files in `public/finance-workspace/team/`. Unknown/unrecorded participants do not acquire an invented photo or assignment. Recorded task participants appear as portrait stacks with names; details retain those same participants. Finn's actual approved portrait is beside the Finn Workspace title independently of task attribution.

The flat tabs now keep icon, label and count on one line, with horizontal overflow contained within the tab strip on narrow screens. Both panels share their stage-colored top edge and subtle ambient glow. Backgrounds remain the same shared token.

Verification: 33 tests pass, including QuickBooks-disconnect rejection at the API, generic-receipt evidence requirements and preservation of a real assigned team task. Browser checks verify only the fixture's actual Finn/Eli participant portraits appear, no Clara participant is invented, Finn's header portrait loads, ambient styling exists and counts sit beside labels at all six tested widths. This remains a production-component test fixture, not fabricated activity in the application.

## Explicit task-only preview requested by the owner

The owner asked to see how a populated Finn Workspace would look. Added `/finance-hub?workspacePreview=1` as an explicit task-only preview, with a persistent Preview badge and 'Fictional examples. No work has run.' label. The default `/finance-hub` route remains live. An empty live workspace can open the example preview; the preview can return to Live tasks.

The preview has twelve distinct examples: five Completed, three Active and four Attention. Each has a specific business item, declared example collaborators using approved product avatars, a description and read-only process steps. These illustrative records are created only in client memory. They are not written to receipts, approvals, task queues, invoices or accounting data. No external artifact links are invented. Preview details do not offer live approval or receipt-history actions. The existing live left financial workspace is unchanged; the preview supplies no fake cash balances or financial events.

The Workspace key includes the preview/live mode, so cached example details cannot leak into live mode. Finn's voice/chat screen context explicitly labels the task examples as fictional and not authorization. Existing authentication and communications providers remain unchanged.

Verification: 35 tests pass across six focused suites. Browser checks verify 5/3/4 example counts, distinct task rendering, both active and attention tab contents, read-only details, absence of live execution controls, mobile overflow behavior, and removal of preview examples when returning to the live route. Production component screenshots are in `output/finance-story-verification/task-preview-completed-desktop.png` and `task-preview-active-desktop.png`. The fixture eagerly decodes offscreen lazy avatar images only for verification screenshots; production retains lazy loading.

Changed for this preview: `financeWorkspacePreview.ts`, `financeWorkspaceData.ts`, `FinnWorkspace.web.tsx`, `FinanceStoryExperience.web.tsx`, `FinanceWorkspaceStyles.ts`, `types.ts`, `app/finance-hub/index.tsx`, the browser fixture/verifier, and `__tests__/lib/financeWorkspacePreview.test.ts`.

## Preview panel space and hidden scrollbar (2026-11-17)

At the owner's request, removed the visible Preview badge, fictional-example notice and Live tasks link from the Workspace header. A Sample task preview tooltip and screen-reader description remain; sample detail dialogs remain read-only. The live/preview URL separation is unchanged.

Task-list scrollbar chrome is hidden while scrolling and focus navigation remain enabled. The preview task region reclaims the banner area (320px rather than 285px). Browser checks verify banner/link absence, hidden scrollbar styling, actual scrollTop movement, task tabs, read-only details and nine story transitions.

Portrait correction: replaced the automatic attention crop for Finn with a face-centered 848px square crop starting at x=252 of the original 1264x848 approved portrait, optimized to `public/finance-workspace/team/finn-centered-96.webp`. Header and task participant photos use the new URL so cached old crops are avoided. The source portrait remains unchanged.


## November 17: populated glass financial intelligence

Replaced the text-heavy rotating destination with a reusable story-specific metrics board. All nine stories now have explicit sample datasets through `/finance-hub?workspacePreview=1`, four readable metrics, an interactive chart, a dimensional breakdown, and concise financial rows. The board shows a small Sample figures label; examples remain client-side and never become provider facts, task records or authorization. Live mode retains source provenance and unknown values. Partial income/expense and incoming/outgoing coverage is mapped by meaning, not array position. Upcoming items are limited to pending due dates within the next seven calendar days and ordered by due date.

The presentation uses translucent graphite glass, subtle surface reflections, fine borders and bright typography. Blue, violet, emerald and warm coral accents coordinate professional icons, raised SVG bars, layered donut depth and interactive line/scenario charts. Generated artwork is supporting decoration only; every number, chart and control is live HTML/SVG. Removed the extra Finn explanation card from metrics; Finn remains in the stationary right column. Existing action review flows remain behind a compact disclosure; sample mode cannot hand off an external financial action.

The complete left cube still rotates as one surface. The metrics face measures its content and expands to 1000-1440px, with an invisible internal scrollbar where needed. Returning restores the cinematic face height and state. The right Finn session and task panel remain mounted. Reduced motion and inactive-face accessibility are preserved.

Main changed files: `FinanceIntelligence.web.tsx`, `FinanceMetricsBoard.web.tsx`, `FinanceMetricsStyles.ts`, `FinanceBoardCharts.web.tsx`, `FinancePlanningControls.web.tsx`, `financeIntelligenceModel.ts`, `FinanceStoryDetail.web.tsx`, `FinanceStoryExperience.web.tsx`, `RotatingFinanceWorkspace.web.tsx`, `FinanceWorkspaceStyles.ts`, and the Finance Hub preview screen context. Interaction verification and model tests cover the new presentation.

Generated assets: original graphite surface 1672x941 PNG; account cards, receipt and calendar each 1536x1024 transparent PNG. Web derivatives are surface-1280.webp plus three 256px artwork derivatives. Exact provenance and dimensions are in `assets/finance-metrics/manifest.json`. These are original generated assets, not native 4K and not dashboard screenshot crops. Existing cinematic stage/card photographs are unchanged.

Verification: 49 focused tests across seven suites pass, including all nine preview inventories, missing live data, partial source coverage, upcoming-date filtering and cash arithmetic. Production-component browser checks pass nine forward/reverse cube transitions, stationary Finn/session continuity, six viewport widths (320-1920px), reduced motion, preview tab counts and read-only behavior, populated metrics, single chart mounting, generated asset decoding and invisible scrollbars. Browser verification uses isolated router/communication fixtures; authenticated financial providers and live voice/video are not end-to-end verified. Repository-wide type checking has existing unrelated errors; changed metrics files are checked separately in the recorded diagnostics. Build and local-publication results are recorded after the export completes.

Final local verification: Expo web export succeeds. Staged assets were merged before atomic entry publication, preserving the existing HTML/auth bootstrap and previous bundles. Published entry: `entry-2dbce4a7b6ab7dc2a63914a4fb111b0e.js`. The local preview page, new bundle and four generated image derivatives all return HTTP 200. Full repository tsc remains failing on pre-existing unrelated files; no diagnostics name the changed metrics/model/cube components. Focused tests and production-component browser checks pass.


## November 17: compact story switcher and return control

Reused the existing large chart surface for icon tabs: Overview, Details, Plan (where supported), and Next steps. The former lower detail, scenario and action cards now occupy this same surface, with no added panel or vertical stack. Tab panels remain mounted to preserve chart/owner-input state; inactive content is hidden from focus and accessibility interaction. Arrow keys and Home/End support tab navigation. The adjacent breakdown and persistent Finn column remain in place. Cube content bounds are now 820-1100px instead of 1000-1440px, retaining invisible overflow for smaller viewports or expanded review content.

Removed the standalone Back to Stories row and the Sample figures/Sources heading pills. A text-only return button now occupies the heading's upper-right position, using the selected child's own accent color, a restrained translucent fill, fine highlight and static ambient glow. It has no arrow and uses resolution-independent CSS rather than a bitmap. A small Demo data caption keeps the explicit preview truthful without the former pill. Live metric hints and connection recovery remain intact.

Changed: FinanceMetricsBoard.web.tsx, FinanceMetricsStyles.ts, FinanceStoryExperience.web.tsx, RotatingFinanceWorkspace.web.tsx and scripts/verify-finance-workspace.mjs. Browser verification adds tab switching, hidden inactive chart, conditional planning access, keyboard navigation, compact geometry, text-only heading return and absence of old heading pills.


## November 17: matched Finn material and per-story accent palettes

Metrics card surfaces now use the same `--finn-panel-background` gradient as Finn and Finn Workspace, including the restrained top ambient lighting. Removed the separate lighter graphite texture treatment from these surfaces. White typography remains legible. Every child story uses its own exact approved primary accent with coordinated companion shades for chart series, donut segments, raised bar faces, metric icons, selected tabs, periods, planning controls and the text-only return button. Next-step controls inherit the child accent rather than the parent-stage default. Numeric values, financial meanings and integrations are unchanged.

Changed: new `financeStoryTheme.ts` palette helper, FinanceBoardCharts.web.tsx, FinanceMetricsBoard.web.tsx, FinanceMetricsStyles.ts and browser verifier. All nine production-component browser flows pass, including computed-style equality between metrics/Finn backgrounds, matching story/return accents, matching donut primary accents and consistent metric icon colors. Responsive, reduced-motion and rotation/session-continuity checks remain passing. Expo web export succeeds. Live financial provider end-to-end behavior was not exercised by this presentation-only change.


## November 17: full-strength warm story colors

Preserved each original child-story primary HEX. Removed 75% opacity on unselected chart bars and replaced pale companion shades with richer shades in the same hue family. Bar fronts now use opaque solid fills; dimensional side/top faces use opaque shaded colors. Return buttons, selected tabs and chart periods use the solid story accent instead of a low-percentage dark mix. Controls retain contrasting text, including white text on the darker Week Ahead teal. Graphite card material and readable white financial values remain unchanged. Full nine-story production-component browser verification and Expo export pass; no financial logic changed.


Final palette clarification: metrics inherit the general parent chapter, rather than individual child photography accents. All three My Money metrics views share #F5AD28 and the same rich gold companion shades; all four Needs Attention views share #FF776D/coral; both My Future views share #21DDB2/emerald teal. Charts, rings, metrics icons, tabs, action controls and return buttons use this single parent palette. Cinematic photographic artwork is unchanged. Browser checks assert parent color identity on every child overview.


## November 17: consistent cinematic story spacing

Story carousels now hide their native scrollbar while retaining horizontal touch, keyboard and previous/next navigation. All three front-face stages reserve the same 47px navigation row, including stages that do not need carousel arrows. This matches Needs Attention's existing approximately 72px hero-to-card gap across My Money and My Future, without showing unnecessary controls. Changed FinanceStoryExperience.web.tsx and FinanceStoryStyles.ts; browser verification checks invisible carousel scrollbars and equal, comfortable hero-to-card spacing on all three stages alongside existing nine transitions and responsive checks. No imagery, financial logic or persistent panels changed.
