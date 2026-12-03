# Aspire Money Trail founder review

## Entry and layout

Select the **Money Trail** card in the Books carousel in the desktop web review build. The route is `/finance-hub/books?view=money-trail`. Set `EXPO_PUBLIC_MAGIC_CANVAS_REVIEW=true` before starting Expo web in development mode. The latest layout instruction was interpreted as canvas-only, with Finance Hub navigation and in-canvas controls. The persistent stage uses Service Hub's shared MagicStage and Tim's GlassSegmented component with Money Trail gold. The Finance Hub navigation sits above the canvas. The liquid-glass view tabs sit at the bottom of the centered, 1,180-pixel-wide desktop canvas. Contextual controls sit at the top when needed. Desktop scenes stay within a fixed canvas and reflow to fit. On narrow screens, longer scenes continue in the page flow. The shared Magic Canvas frame uses a gold outline and soft inset light. The sample record explanation appears within Transaction X-Ray. This leaves the existing Finance Hub Finn experience available on its own screens.

`reduceTrail` validates each change and stores the previous selection. A single frame combines the selected sample period, category, project, transaction and evidence with the environment. History retains only sample IDs and scope. Motion layout IDs link a category to its scene title, a project thumbnail to its hero photo, and a transaction row to its X-Ray heading. The Business view centers the received amount and ribbons above ending cash and a shared, interactive June through November Product Timeline. Historical controls use the same period selection as the canvas. The existing review flag remains the rollout and rollback control.

## Component provenance

| Component | Source and status | Money Trail use |
| --- | --- | --- |
| Money River | CodeAndChill, 21st.dev demo #47637, component #27602. The listing declares MIT. Source retrieved with `21st get 47637 --json` and provided in the brief. | `components/ui/money-river.tsx` keeps the source layout, cubic ribbons, hover/focus tracing, entrance pour and period morph. Aspire supplies controlled periods, palettes, labels and navigation. |
| Sankey Chart | Bklit, MIT. Original chart, node, link, context and required helpers copied from the publisher registry into `components/finance/money-trail/bklit/`. | Selecting a Money River stream reveals the transactions and jobs associated with that category, with Bklit Sankey showing their recorded shares. Added `d3-sankey` and its TypeScript types. |
| Currency Counter #21513 / Sliding Number #1667 | Actual 21st sources retrieved via CLI. Existing `components/ui/CurrencyCounter.web.tsx` uses the installed Number Flow package. `SlidingNumber.web.tsx` is available in the shared library. | Currency Counter renders signed cash and financial amounts. Money River keeps its own source value interpolation. |
| Product Timeline #26930 / Growth Story #28273 | Actual 21st sources retrieved via CLI. Local presentation adaptations in `components/service-hub/business/presentations/`. | The Product Timeline selects the review month in every view. Growth Story presents the known bank posting date in the payment-date view. |
| Image Reveal #2522 / Zoom Slider #26047 / Circular Reveal #35718 | CLI source retrieved and existing adaptations inspected in `components/service-hub/business/entrances/`. | The local Image Reveal is used for standalone project entry. Shared-layout motion expands the thumbnail in the Materials drilldown. The standalone Zoom and Circular Reveal entrances are available in the existing library. |
| MoneyStage Streams / Profit Cushion | Local Aspire implementations in `components/service-hub/business/money/canvas/stage.web.tsx`. | Reused for the project's actual, committed and estimated costs and expected gross profit. The shared Streams prop defaults to its existing label behavior for Service Hub. |
| 3D Journal #44662 / Frosted Folder #47123 | CLI source retrieved from the selected 21st components. Existing attributed adaptations in `components/service-hub/business/presentations/`. | Transaction evidence opens in the journal or folder. The 2D version uses the same record IDs and content. |
| Animated Card Diagram / Glowing Shadow #5655 | Existing Badtz Visual2 adaptation and MIT notice. Glowing Shadow is the existing attributed Aspire adaptation. | The diagram connects recorded evidence in X-Ray. Selected evidence gets a restrained gold glow. |
| Wipe Title / Rolling Title | Shared Aspire title effects in `components/ui/titles/`. | Wipe Title introduces scenes. Rolling Title is available and the manual experience uses one title per scene. |
| Radial Orbital #1820 / Image Comparison #7763 / Progressive Flux #14831 | Actual 21st sources retrieved. Existing local versions are in the presentation or UI library. | Radial Orbital opens on request for a recorded bank-to-QuickBooks match. Image Comparison and Progressive Flux are available for authentic paired imagery and actual pending work. |

The registry and Creative Lab inventory is in [COMPONENT_INVENTORY.md](./COMPONENT_INVENTORY.md). The CLI responses for the selected numbered components supplied source and demo metadata. They did not supply a license field. Existing local adaptations retain their own attribution. The review does not certify that every external component in the wider library is cleared for redistribution.

Primary upstream sources:

- [CodeAndChill Money River](https://dev.21st.dev/@codeandchill/components/money-river)
- [Bklit Sankey registry](https://ui.bklit.com/r/sankey-chart.json) and [Bklit MIT license](https://github.com/bklit/bklit-ui/blob/main/LICENSE)

## Generated asset manifest

Built-in image generation produced a **1774 × 887** six-plate master and a separate **1536 × 1024** Westbrook photograph. No image was upscaled to 4K. Runtime files are optimized WebP.

| Runtime file | Dimensions | Composition |
| --- | --- | --- |
| `public/money-trail/business.webp` | 886 × 294 | Graphite architectural studio, warm light at upper left and dark space across the flow. This master included two alternatives. |
| `public/money-trail/williams.webp` | 886 × 294 | Oblique residential asphalt-shingle installation. The reveal expands the same illustrative image used in the project picker. |
| `public/money-trail/oakwood.webp` | 886 × 294 | Residential timber-framed addition, cropped around the structure and equipment. |
| `public/money-trail/westbrook.webp` | 1536 × 1024 | Distinct light-colored residential roof installation, photographed from street level. |
| `public/money-trail/transaction.webp` | 886 × 294 | Matte graphite studio with upper-left light, ground plane and no objects in the center. This master included two alternatives. |

The image brief reserved the middle of Business for ribbons, used a full-width project photo above financial controls, and left the Transaction studio clear for evidence. The project artwork is explicitly labeled illustrative. Receipts and accounting records are represented by fictional text references and missing-record states.

## Fixture reconciliation

November sample receipts total $125,000. Outflows total $100,000 across materials ($48,000), labor and subcontractors ($30,000), operating payments ($15,000), and debt principal ($7,000). Net external movement is +$25,000. Opening cash of $20,000 produces $45,000 closing cash under full fixture coverage. The paired $5,000 transfers are excluded from external flows. June through September contain complete fictional monthly records with reconciled opening and ending cash. October has partial coverage and an unknown closing balance. It is marked partial on the timeline.

Williams Roofing, Oakwood and Westbrook materials total $12,800, $21,200 and $14,000. The first includes the $4,800 shingle purchase. Williams has a $50,000 contract with $30,000 received, $15,000 billed unpaid and $5,000 billed retainage. Expected direct costs total $35,000 ($27,800 actual, $5,200 committed and $2,000 estimated), yielding $15,000 expected gross profit before overhead and tax. All records are local fixtures. QuickBooks remains the bookkeeping source and Stripe Financial Connections is the intended authorized bank source for a separate live integration.

## TypeScript, component paths and optional Tailwind demo

Aspire is an Expo Router TypeScript project with `@/*` mapped to the repository root. The default shared component directory already exists at `components/ui/`, so `@/components/ui/money-river` resolves consistently. Money Trail's scoped styles live in `components/finance/money-trail/styles.ts`; shared web components can export or embed scoped CSS. There is no root shadcn `components.json`, Tailwind config or global Tailwind stylesheet.

Money River uses React, DOM/SVG, `ResizeObserver`, `matchMedia` and the existing `motion` package for shared elements. It requires no new provider, icons or image dependency. The Aspire integration uses scoped CSS. For a standalone Tailwind/shadcn demo, use a TypeScript web target such as Vite, install `tailwindcss` and `@tailwindcss/vite`, add the Tailwind Vite plugin, and import `@import "tailwindcss";` from its web stylesheet. Configure `@/` to point at that web source root and run `npx shadcn@latest init` so it writes aliases for `@/components/ui` and the chosen CSS entry. Install `motion` in that target, copy `money-river.tsx` to its aliased UI directory, and mount `<SaffraMoneyRiver />` to see the source demo data. The scoped CSS in the Expo app avoids requiring any framework migration.

### Circular Gallery

The supplied component lives at `components/ui/circular-gallery.tsx`, under the existing `@/components/ui` alias. Its standalone API takes `GalleryItem[]` and supports the supplied scroll and automatic rotation. The Project canvas passes a controlled index so wheel, trackpad, dragging and keyboard input rotate the photo ring inside the fixed stage. It uses the same illustrative construction photos and financial context as the project picker. Narrow screens show the current project with the same controls. The gallery uses React and scoped CSS in Aspire and requires no additional dependency, provider, icon set, or stock imagery.

The optional shadcn/Tailwind setup above applies to a standalone demo using the supplied utility classes. Set the shadcn UI alias to `@/components/ui` and set its CSS entry to your Tailwind stylesheet. TypeScript is already configured in Aspire.

## Verification

- The focused Money Trail, shared Magic Canvas, component registry and Service Hub checks passed all 139 tests in six suites. The broader Jest run reported 134 passing and 77 failing suites, including Playwright specs collected by Jest and existing app and widget suites. TypeScript reported 158 diagnostics outside the files touched for this integration.
- The browser verifier in `scripts/verify-money-trail.mjs` drives the implemented canvas at 1920 × 1080, 1600 × 900, 1366 × 768 and 390 × 844. It captures Business, Materials, Project, Transaction and Receipt plus a full walkthrough. The narrow pass uses reduced motion and keyboard entry. It checks history, period sync and missing receipts.
- Artifacts are under `output/money-trail-review/`. Set `ASPIRE_MONEY_TRAIL_APP_URL` to target an Expo web review server through the Books portal. An authenticated app instance or Playwright storage state is needed for a full portal run. The Expo route initially loaded the sample canvas in an unsigned browser, then the app redirected to login. The isolated browser harness imports the production Money Trail canvas and provides an isolated route shell for deterministic sample verification.
- Native rendering, production data, sustained FPS on target hardware and every wider-library component render were outside the verified browser pass. Guided intelligence is deferred.

## Files

- `components/ui/money-river.tsx` and `components/ui/money-river.LICENSE.md`.
- `components/finance/money-trail/` for the sample model, scenes, styling, upstream Sankey adaptation and app integration.
- `components/service-hub/business/money/canvas/stage.web.tsx` for the optional Streams label toggle.
- `public/money-trail/*.webp`, `lib/magicCanvas/__tests__/manualMoneyTrail.test.ts`, and `scripts/verify-money-trail.mjs`.
- `package.json` and `pnpm-lock.yaml` for the Sankey engine and types.

