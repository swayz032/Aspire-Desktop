# Finance Hub Overview implementation ? 2026-11-16

## Result

The actual `/finance-hub` Overview uses the existing FinanceHubShell, background and navigation. Three cinematic stages select nine stories (3/4/2). The top row gives approximately 75% to the stage and 25% to Finn. Child cards are slim, photographic horizontal entries; the fourth attention story is accessible by carousel controls, keyboard focus and native horizontal touch scrolling. The two future cards share the region. No lower analytics panel is rendered.

Typography, descriptions, stage pills, arrows and buttons are real React UI. Source photographs remain independent. No completed UI screenshot, screenshot crop, artificial photographic blur or bottom gradient is used. Local text shadows preserve readability. The existing Finn orb video remains intact; stage colors affect accents and controls.

## Files and responsibilities

- `app/finance-hub/index.tsx`: existing route, authenticated snapshot lifecycle, stage/story state and existing Finn communications.
- `components/finance/storytelling/financeStoryData.ts`: typed three-stage/nine-story definitions, existing workspace routes, source-aware facts, freshness and unavailable states, Finn context.
- `components/finance/storytelling/FinanceStoryExperience.web.tsx`: reusable stage hero/navigation, Finn panel, story collection/card, Understand ? Choose ? Review detail.
- `components/finance/storytelling/FinanceStoryStyles.ts`: scoped visual, responsive and reduced-motion styles.
- `components/finance/storytelling/FinanceStoryExperience.tsx`: native fallback; web is the inspected and fully exercised target.
- `components/finance/FinanceTopNav.tsx`: same labels/dropdowns/routes; narrow-width wrapping, readable labels and visible keyboard focus. Added a string-route type guard.
- `components/finance/FinnChatModal.tsx`: optional prepared draft and screen context, retaining explicit Send.
- `hooks/useAgentVoice.ts`, `hooks/useVoice.ts`, `lib/agentScreenContext.ts`: optional supplemental screen context through existing voice/orchestrator paths. Existing callers without context keep the same request text. Alternative ElevenLabs adapter receives deduplicated contextual updates while active.
- `scripts/prepare-finance-story-assets.mjs`: reproducible source copy and non-upscaled WebP derivation.
- `scripts/verify-finance-story.mjs`, `__tests__/browser/financeStory.entry.tsx`: actual production components exercised with explicit test doubles at auth/router/communication boundaries.
- `__tests__/lib/financeStoryData.test.ts`, `__tests__/lib/agentScreenContext.test.ts`: financial-data and supplemental-context regressions.

## Verified functionality

- Focused Jest run: 20 tests passed across the new story/context tests and the existing construction-finance team contract.
- Browser: all 18 story-option paths, stages grouped 3/4/2, fourth attention card, preserved payroll dropdown route, source/no-data states, demo labeling, cents formatting, separate Stripe funds, voice/video/chat callback boundaries, review-before-handoff and no financial writes.
- Widths: 1536, 1024, 768, 390 and 320px; no horizontal page overflow. Story regions intentionally scroll horizontally.
- Keyboard: stage arrow/Home/End navigation; carousel card focus; detail heading focus after each review step; focus restoration to the originating card.
- Reduced motion: movement/transitions disabled and Finn video paused. Normal motion: scene crossfade waits for incoming photograph readiness; tested with an intentionally delayed photo.
- Independent image loading verified. Desktop stage and mobile screenshots inspected in `output/finance-story-verification/`.
- Production build: `npm run build` completed with exit 0. The local `/finance-hub` route returned HTTP 200 after the final build; unauthenticated snapshot requests return HTTP 401 as expected. Log: `output/finance-story-verification/build-final.log`.
- Authenticated full-app/provider execution was not exercised. No payment, payroll, accounting change or external message was executed by verification.

## Image assets and actual resolutions

Originals are in `assets/finance-story/originals/`. Production WebP derivatives are in `public/finance-story/`, with width ceilings 640/1280/1920 and no upscaling. Responsive source descriptors use actual dimensions. The source manifest records every derivative's dimensions and bytes.

| Scene | Original resolution | Native 4K |
|---|---|---|
| my-money | 1916 ? 821 | No |
| needs-attention | 1672 ? 941 | No |
| my-future | 1672 ? 941 | No |
| money-today | 1672 ? 941 | No |
| week-ahead | 1672 ? 941 | No |
| keeping | 1672 ? 941 | No |
| get-paid | 1672 ? 941 | No |
| pay-team | 1672 ? 941 | No |
| books-ready | 1672 ? 941 | No |
| taxes | 1672 ? 941 | No |
| cushion | 1672 ? 941 | No |
| next-move | 1672 ? 941 | No |

All source scenes were supplied by the owner except `taxes`, generated using the built-in image tool. None is native 4K. The target request did not produce 3840 ? 2160; no enlargement was substituted. Replace with higher-resolution originals later if native 4K is required. `optional-roadway.png` is retained separately and does not increase the canonical count.

Generated tax prompt: Create an independent photographic background for Aspire Finance Hub story card ?Stay Ahead of Taxes?. Landscape 16:9, target native 3840x2160 if supported. Photorealistic premium planning workspace: tax preparation papers with only small generic illegible print, elegant calendar without readable dates, dark calculator, refined black-and-gold pen on a wooden worktable. Vibrant warm coral/apricot sunset illuminating the room, soft violet reflected sky, construction-site architecture subtly visible through window behind. Crisp realistic paper and wood; natural photographic depth of field only. Match a cohesive cinematic commercial photography series with saturated warm sunset light, beautiful bright inviting backgrounds. Focal objects right half, calmer but naturally lit left space for real UI typography later. No story titles, labels, UI, buttons, panels, arrows, watermark or logos. No artificial dark overlays, no artificial blur, no collage. Avoid actual tax advice or financial data. Photography should stay vivid, bright and dominant.

## Remaining verification and configuration limits

- Full repository TypeScript checking reports 159 errors outside the touched implementation files. No diagnostics appeared for the changed story, route, navigation, Finn-chat or context-hook files in the final typecheck log.
- Five existing tests in the untouched Canvas `FinanceHubWidget` suite fail (subscription/demo-value expectations); full suite success is not claimed. The Overview no longer depends on that widget.
- The configured local database endpoint `127.0.0.1:54322` refused connection during server startup. Database/provider connectivity and normal user authentication are needed for live financial checks.
- Actual microphone, video-provider and orchestrator sessions were not started during tests. Existing providers and auth remain; selected chapter/story context is passed through voice/chat request paths. Video retains its existing provider behavior; chapter-specific runtime context inside the external video provider is not newly implemented or certified.
- Payroll funding/deadline data, tax liabilities/strategies, reserve targets and opportunities are not inferred from this snapshot. Their story flows explicitly route to existing workspaces or owner-reviewed Finn requests.
- No deployment, provider activation, schema migration, commit or unrelated Inbox changes were performed.

## Review fixes

Independent review found missing freshness warnings, lost focus during review-step replacement, and old prepared chat drafts persisting. All were corrected; failing regression checks were observed for freshness and step focus before fixes, and subsequent focused/browser runs pass. A delayed-image regression also proves the hero stays photographic during stage loads.

Local review URL: http://localhost:5000/finance-hub (normal authentication required). The existing app server is running from this checkout. An attempt to open the browser automatically was rejected by local execution policy; the link remains available for manual navigation.

## Follow-up correction: layout, Finn orb and local login

The owner reported an over-wide Overview, a small framed orb, repeated sign-out and login network errors.

- Contained the Overview to a centered 1440px maximum width while retaining the shell, background and navigation.
- Expanded Finn's upper panel area and removed the 113px circular frame. The existing video floats above his identity and controls. A soft alpha mask removes the source video's black surroundings; the original asset is unchanged. Reduced motion remains supported.
- Restarted the existing WSL Supabase stack with the documented Aspire Local launcher, retaining its local users and data. No environment values were changed.
- Restarted the web server with `scripts/local/start-desktop.mjs` so local environment values load before database initialization.
- Corrected the once-mounted auth subscription's stale session reference. A valid unexpired session survives a transient null event. Explicit sign-out and expired-session handling still clear state.

Verified: local Auth, orchestrator and Desktop/database health return HTTP 200. A browser request from the actual login origin to local Auth settings returns 200 with no network error or failed Auth requests. Owner credentials were not used in testing.

The production build passed. Focused tests now total 23/23, including three session regression tests independently rerun by a reviewer. Browser tests pass the 18 review paths and responsive checks, plus the 1920px contained-width and uncaged-orb regression. Updated visual evidence: `output/finance-story-verification/wide-contained-orb.png`. No critical or important findings remained in focused review.

The prior database-offline limitation is resolved for the running local stack. Use the normal Aspire Local launcher after restarting the machine. The repository-wide TypeScript and unchanged Canvas widget test limitations remain as recorded above.

## Finn panel simplification

Per the owner's latest correction, the existing charcoal panel gradient is retained. The video surround is composited with screen blending at its wrapper, removing the visible black rectangle without replacing the original orb video. Previous masks, scaling and offsets are removed. A bounded aspect ratio keeps the entire orb inside the panel at desktop, tablet and phone widths.

The default panel contains only Finn, Finance Assistant, Voice with Finn and Video with Finn. The Chat button and contextual summary are removed; story-specific prepared chat requests still use the existing workflow. Operational voice errors can still appear when needed.

Verified the absent Chat/summary, identity text and video containment across the browser test viewports. All 18 story review paths pass; 12 focused source/context/session tests pass. The web export passed and was merged into the local build with the HTML entry replaced last, preserving prior assets for existing tabs. Login and app health remained HTTP 200 after the update.

## Finn proactive review prototype

### Run locally

1. Sign in to [Finance Hub](http://localhost:5000/finance-hub) as the suite owner and choose **Preview example tasks** in Finn Workspace. The [sample workspace](http://localhost:5000/finance-hub?workspacePreview=1) also selects the sample explicitly.
2. Finn Workspace shows a compact review status for 30 seconds. Keep the local Finance Hub tab focused to receive Finn’s incoming call. Local test mode ignores the time cutoff. Elsewhere, open Finn’s saved briefing in the Aspire notification bell.
3. **Accept** keeps the phone open and starts Finn’s configured voice session. Finn uses the browser’s default microphone, and the input meter shows its signal after connecting. **Decline** and unanswered calls preserve the written briefing in Notifications, with links to Finance stories or Connections.
4. On the signed-in local build, open Finn’s **Financial context** dropdown and select **Test incoming call**. Accepting this call connects live Finn voice without a custom test briefing prompt. The separate [Proactive Agent Lab](http://localhost:5000/_dev/proactive-lab) defaults to mock voice and lets you test quiet hours, change workspace or owner availability, and replay the workflow.

### Architecture and changed files

- **Readiness and analysis.** `FinanceStoryExperience.web.tsx` publishes a workspace-ready event when its existing sample activity and the five story boards validate. An ordinary live workspace mount does not emit an event. `lib/proactive/financeAnalysis.ts` evaluates the same sample cash, forecast, payroll, collections and margin sources that feed the existing boards. The briefing distinguishes simulated figures and projections from missing records such as job-level costs, retainage and integration data. Sample cash covers the displayed commitments, so the default briefing identifies pay-run readiness and overdue collections without inventing a payroll shortfall.
- **Task, briefing, call and notice.** `lib/proactive/review.ts` defines transitions and validates caller and workspace eligibility. `components/proactive/useReviewWorkflow.ts` persists the task result, call record, notice and transition log under the suite and owner. A browser can recover deadlines after navigation or reload. A Web Lock serializes browser tabs where available. The prototype holds one initial review per suite owner, checks configured quiet hours in the tenant timezone, considers foreground availability and existing Aspire call surfaces, and records explicit reminders separately. The 30-second analysis delay is a simulation.
- **Presentation.** `ProactiveProvider.tsx` coordinates the normal workflow across web routes. The existing Finn Workspace presents status, Finance Hub shows the reusable `IncomingCall.tsx` and `ReviewPresentation.tsx` overlays, and `DesktopHeader.tsx` includes the durable notice in its existing bell. The homepage’s original Island keeps its resting dimensions throughout its preview states. The call overlay uses Finn’s existing portrait and its own original, locally served chime with a visual fallback when audio autoplay is blocked.
- **Voice.** The shared ElevenLabs hook keeps the microphone session across SDK rerenders, scopes its lifecycle to the active owner, and drains contextual updates before a queued first prompt. The normal Finance call includes the sample briefing and evidence labels. The quick test uses Finn’s existing configuration. Automated browser tests mock the transport, and the Lab defaults to mock voice.
- **Reference component.** The [Lightswind iPhone 16 Pro](https://lightswind.com/components/iphone16-pro) manual source was downloaded before implementation. It is a React/TypeScript SVG with a titanium finish, configurable frame, screen size and image/video, interactive React children through an SVG foreign object, and optional status UI and CSS hover/rotation effects. Aspire adapts its chassis geometry, layers semantic HTML controls over it and uses responsive aspect-ratio CSS. Existing React and Lucide dependencies were enough. [Lightswind license](https://www.lightswind.com/license)

### Audit and production path

The audit covered the desktop shell and homepage Island, Finance stories and Finn’s workspace, Inbox and Office message canvases, Service Hub and Tim’s rail, the Front Desk incoming-call store, the shared specialist assets, desktop bell, authority queue and the voice stack. The existing backend has a Supabase outbox worker, orchestrator task and worker queues, and a Temporal worker. Those are candidates for persisting approved production triggers, tasks and audit records. Front Desk transfers, live integration events, other calling agents, Ava escalation and telephony remain outside the Finn prototype.

Grok Bots use a persistent shared cloud computer. Aspire’s immediate need is durable event handling and scheduled checks. The production migration can connect integration webhooks and scheduled checks to the existing queue, store tenant-scoped findings and communication state server-side, and add explicit approval and outbox delivery. Inngest and Trigger.dev provide durable execution and scheduling if the existing worker cannot cover deployment and recovery needs. Phase 1 installs none of them. [Grok cloud computer](https://docs.x.ai/grok-bot/computer-and-apps) · [Inngest durable execution](https://www.inngest.com/docs/durable-execution) · [Trigger.dev](https://trigger.dev/)

This prototype only analyzes the fictional Finance sample. It resumes due work when the browser returns. Server-side recovery while the owner’s computer is off, real-world financial monitoring, broader communication policy and the remaining cross-agent lab scenarios require later phases. The prototype cannot approve finance actions or place telephone calls.

### Verification commands

- `node --test scripts/local/__tests__/proactive-prototype.test.mjs` exercises readiness, permissions, workspace scope, duplicate delivery, timeouts and reminder transitions.
- `node scripts/verify-finance-workspace.mjs` exercises the Finance cards, sample-ready event and responsive workspace.
- With the compiled local app running, `node scripts/verify-proactive-prototype.mjs` exercises the actual app routes in an isolated Chromium context with mocked authentication and API responses.
- The focused ElevenLabs and fullscreen voice tests cover lifecycle and microphone regressions. A local mock WebSocket test exercises the installed SDK with Chromium’s synthetic microphone. Physical microphone and hosted provider verification require an owner session.
