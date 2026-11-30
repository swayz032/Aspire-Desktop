# Finance Story Overview Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. User authorized direct implementation in the existing local Aspire checkout.

**Goal:** Replace only the Finance Overview presentation with three cinematic stages and nine financial stories, retaining the current navigation, background, services and Finn communications.

**Architecture:** A typed story configuration and conservative snapshot adapter feed reusable stage, collection, Finn-panel and detail components. The existing route owns authenticated reads and communication callbacks; story review navigates to existing specialist workspaces or explicitly opens Finn chat. No new financial execution endpoint.

**Tech Stack:** Expo Router, React 19, React Native Web, TypeScript, existing CSS transitions, Jest, Playwright, Sharp for image derivatives.

**Spec:** User's CODEX MASTER IMPLEMENTATION PROMPT and supplied November 16 images, with subsequent confirmation to preserve the same page/background/nav and slim existing Finn panel.

## Global Constraints
- Exactly three stages, nine stories, stage counts 3/4/2. Roadway is optional, outside the canonical collection.
- Same FinanceHubShell, background, top navigation and routes; no extra analytics below the collection.
- Photography is independent of UI. No screenshot crops, generated financial claims, artificial blur or heavy bottom gradients.
- Source imagery retains actual resolution; derivatives never upscale.
- Auth, tenant scope, orchestration and provider services stay in place. Missing, stale or unsupported data never becomes zero or an invented recommendation.
- User explicitly requests work in their active checkout. Preserve all pre-existing Inbox and other dirty files. No commit/deploy requested.

## Review Focus
- Partial source coverage: Stripe-only availability cannot be labeled bank cash.
- Missing and malformed API responses: fail to unavailable, preserve errors/retry.
- Unknown tax, payroll and reserve targets: no inferred amounts or deadlines.
- Four attention stories: keyboard/swipe reveal the fourth; stage switches reset the collection.
- Narrow viewports/reduced motion: readable controls and no lost focus or hidden actions.

### Task 1: Story model, conservative financial facts, and source assets
- [x] Add failing Jest tests for counts, routing, source coverage, cents, stale/missing/demo data, no invented payroll/tax/reserve amounts.
- [x] Implement `components/finance/storytelling/financeStoryData.ts` with typed definitions, snapshot normalization, facts and Finn context.
- [x] Preserve supplied originals in `assets/finance-story/originals`, create responsive WebP derivatives under `public/finance-story`, record dimensions and provenance in manifest. Generate missing tax scene using authorized image tool.
- [x] Run focused Jest tests and asset validation.

### Task 2: Cinematic Overview and review interaction
- [x] Implement reusable web experience, scoped styles and native fallback in `components/finance/storytelling/`.
- [x] Three-stage hero carousel, three/two-card groups and swipeable four-card attention group, slim Finn panel with existing orb and callbacks.
- [x] Accessible Understand/Choose/Review detail with current facts, provenance, dates, data limitations and explicit workspace/Finn handoffs.
- [x] Add scoped interaction tests for switching, fourth-card access, detail choices and review-only navigation.

### Task 3: Integrate, verify and review
- [x] Update only `app/finance-hub/index.tsx` presentation and safe snapshot read lifecycle; retain existing communications. Add optional contextual props to Finn chat/desk using existing message paths, no automatic sends.
- [x] Verify focused/adjacent Jest tests, TypeScript changed-file diagnostics, production build and local browser desktop/tablet/mobile.
- [x] Inspect screenshots, keyboard navigation, reduced motion, images and missing/error/partial source states. Record exact limitations and test evidence.
- [x] Review final diff and retain implementation report with changed files, assets and configuration boundaries.

## Progress
- Inspection: existing snapshot returns cents and metric provenance; current Overview shows synthetic charts, removed from new Overview only. Existing Finn communication providers retained.
- Asset inventory: supplied scenes mostly 1672x941; My Money hero 1916x821. Native 4K unavailable from supplied set. Tax scene pending generation.
- Tool fallback: Serena/KG absent from available tool metadata; PowerShell/rg used. Work in place per user, no commits or active Inbox changes.

- Review/verification: 20 focused Jest tests and 18 browser review flows passed. Full-repository TypeScript and unchanged Canvas widget failures, native-4K shortfall, authenticated provider/video-context limits are recorded in `docs/finance-story-implementation-2026-11-16.md`.
