# Round 3 — Movie transitions + a clean stage · 2026-12-02 (lab only, awaiting approval)

Founder feedback: the manual P-03 video was "the best so far" but "still feels like a slideshow… you're not really using
the transition components… movies bring surprises." Then: "make sure it looks good, no overlapping, know when to use
images and when not." (Blurred photo behind the money split: approved as-is.)

**Transitions (`money/canvas/fx.web.tsx`)** — between beats the objects on screen TURN INTO the next thing:
the contract's digits burst and fly into the money streams · the orange profit stream peels off and lands as the cushion
bar · the at-risk chunk cracks off the cushion and falls (jolt + gravity) while the crew close-up opens out of the crack
(Circular Reveal iris) · the three dates fly down and become ticks on the options timeline as the photo irises shut ·
the recommended option flies to centre stage while the others drop away and the material photo sweeps in · a question
opens its close-up through a lens. Losing job: causes drop into the waterfall one by one, the "what it pays" line drops
in and the overrun cracks red, the ways back shoot out on the ladder. The next beat's content waits for each flight to
land (`transitionSettle`, known on the first render). Reduced motion → no flights.

**When to use an image (now a rule in `compose.ts`, tested on all 7 jobs):** the job's own photo appears only when it
tells the owner something numbers can't — the job (opening title card), who/what a problem is about (crew close-up),
what a decision physically changes (the material), the subject of a question. Softened (blurred) only as the bridge into
the money split. **Never** on number relationships (profit vs minimum, drift waterfall, what you control, recovery
ladder, options timeline). Never a picture that isn't this job's. A close-up owns one half of the stage; everything Tim
says lives in the other half — the only text allowed on a picture is the opening title card and chrome (job name,
caption, Back pill).

**Overlap fixes found by a stricter audit (`canvas-audit2`: text×text per line box, text×graphic incl. guide lines,
text×photo, digits measured by cap height, off-stage):** 132 issues → 0 across 7 jobs × 3 sizes × every beat + 3
answers, and 0 while moving (all 7 jobs). Fixed: dates on the crew photo (→ right column; the problem beat is one
subject now, the cushion leaves as the crack falls) · decide headline running into the material photo (text column 40%,
panel builds up from the bottom) · answer/what's-left panels colliding with Tim's line or leaving the stage (build up
from the bottom; the repeated total and repeated "biggest part" removed) · caption stacked under the job name (→ the
photo's quiet bottom corner) + a top scrim band so the job name stays legible over sky · recovery guide lines through
labels (→ label column + bar track, guides only on the track) · overrun label jammed against "What it pays" (own row) ·
falling causes passing through Tim's headline (they now fall inside the chart) · short-stage title kissing its number ·
"Not confirmed yet" no longer hidden on short stages (sample honesty).

---

# Round 2 — Unified Money canvas + Visual Asset Intelligence · 2026-12-02 (lab only, awaiting approval)

Founder feedback on round 1: Keynote's opening was right but quality dropped after it; Money Flow was one structure;
Site and Scenario were "ugly". Directions must be **capabilities**, not templates. "Everything flows smooth, no
overlapping, not too much clutter — visuals is key." Sample data may be extended when a story needs it.

**What was built** (`components/service-hub/business/money/canvas/`, `lib/magicCanvas/assets/`, `money/labSamples.ts`,
`dev/magic-canvas-demo/money_lab_samples.json`):

- **Sample data (lab layer, never on the map/tabs/production):** cost categories with line items for every job (sum-checked
  against each budget, else hidden), estimate history with recorded drivers, a lab-only losing job **Maple Court**
  ($64,000 contract, expected +$12,000 at signing, now −$6,500 through five recorded causes) with three ways back
  (customer change order / supplier substitute / return the lift early). Inputs only — the engine computes every result.
- **Visual Asset Intelligence:** customer photo → supplier → library → stock (backend placeholder) → generated → none.
  Regions on a photo make honest **contextual close-ups** (crew, materials, equipment…) — one photo carries the story.
  Anything not the customer's own project is labelled; external queries are generic by type.
- **Creative Director composition engine (`compose.ts`):** per beat it composes capabilities — photo camera
  (hero / recede / close-up on the subject), title, money flow, **profit cushion** (how far above the minimum, with the
  threat drawn on the same line), and one focused moment (dates · options-on-a-time-axis · decide · drift waterfall ·
  locked-vs-controllable band · recovery ladder · what's left · answer). All capabilities stay mounted → the stage
  transforms instead of cutting.
- **Three experiences:** healthy Westbrook (job → flow → cushion with "+$1,500 vs signing" → what's left, crew close-up);
  at-risk Premier (job → flow → cushion with "$1,800 at risk" → crew close-up + dates → three options by arrival day →
  decision over the staged-materials close-up); losing Maple Court (Workshop Light opening, no photo → waterfall from
  signing to now → band past "What it pays" in red → ladder of ways back → change-order decision).
- **Questions:** "Why did we spend so much on materials?" opens an answer focus (materials close-up, total, paid/agreed/
  still split, biggest lines) without leaving the story; "Back to the story" returns.
- **No overlap, no clutter:** automated audits — settled text collisions at 1600×700, 1280×560, 1440×480 and text
  collisions *while moving* (sampled at 0.25/0.6/1.0/1.6 s of every transition) — all clean. One moment on stage at a
  time; words never travel across the stage; unfocused options show only name + amount; text the visual already shows
  is not repeated.

**Library components used:** Wipe Title, Rolling Title, Number Flow (Currency Counter), Workshop Light, Circular/Image
reveal technique (photo opening), Money Flow streams, the textured fills; previous directions kept under "Previous
directions" in the lab until approval.

**Verification:** `moneyCanvas.test.tsx` 18 tests (asset hierarchy + honesty labels + generic queries; samples add up;
three stories; compositions; every beat and answer rendered with traced amounts; Guided = Manual) — canvas suites
32/32, 672 tests; tsc clean. Recordings: `money-canvas-guided-P-01/P-03/P-07.mp4`, `money-canvas-manual-P-03.mp4`.

**Tim sync (Portal One Tim spec P1-TIM r1.0):** `money/timSync.ts` — the canvas follows Tim's conversation phase
(present → recommend → decision → act → advance). Tim drives it only with the EXISTING allowlisted bridge actions
(`next_beat`, `compare`, `present_evidence`, `restore_view`, `cancel`) — no new tool actions. Decisions are never canvas
commands: they arrive only as explicit owner answers (click or relayed spoken answer); silence approves nothing; approving
twice is idempotent. Status vocabulary on the canvas: "Tim is waiting for your decision" → "You've approved the check in
the demo. Gulf Materials hasn't been contacted." → the real checks (price, stock, right material, delivery date,
cancellation) on the **Progressive Flux Loader** → "Waiting for Gulf Materials to confirm. Nothing changes until they do
and you say so." — never "done". Reject / defer / change-my-answer recorded honestly. `next_beat` at the end hands back
to the briefing agenda. Dynamic facts tested (change the contract → every line follows; no hard-coded figure).
**Transition components:** Scene Rise (Cinematic Hero) brings the money story onto the stage; Circular Reveal technique
opens the job photo; Wipe Title names the job; Rolling Title rolls Tim's sentence; Glowing Shadow settles once on the
approved choice; Progressive Flux Loader shows the follow-up; Workshop Light opens a job with no photo.
Tests: `moneyCanvas.test.tsx` now 27 (Tim sync + dynamic facts added); canvas suites 32/32 green.

**Limitations:** stock/supplier imagery needs provider keys on the backend and the founder's OK for downloads; live Tim
needs the `next_beat` / question routing in his tool (billed runs); lab question understanding is keyword-based (live Tim
uses his own intent model); decisions never execute (Tim → approval + receipt in the app).

---

# Money scene — creative overhaul (Magic Canvas) · 2026-12-02

Status: **lab only, awaiting founder approval.** Nothing replaces the approved manual Money tab or Tim's live flow yet.
Lab: `/demo/creative-lab` → Scene **Money**. Code: `components/service-hub/business/money/`.

## 1. Component audit (≈60 curated components, read from their implementations)

| Capability | Built components (status) | What it can do for the money story |
|---|---|---|
| Numbers | Currency Counter #21513, Sliding Number #1667, Radial Progress #47563, Donut w/ center stats #30656, Chart Pie #30818 | Amounts roll; % slides; crew-reported progress; proportions |
| Headlines | Rolling Title (Forge), Wipe Title (Cinematic Hero), Reveal Title (RevealText), Fall Title (AnimatedFall), X-Ray Lens (lab), Liquid #43190 / Particle #38000 / Vapour #2189 (WebGL/canvas intros) | A sentence that *rolls into the next one*; cinematic name entrances |
| Job imagery | Zoom Slider #26047, Circular Reveal #35718, Image Reveal #2522, Ink Blot #36224 (lab), Image Comparison #7763 | The job opening on stage; before/after for jobs with a second image |
| Time | Product Timeline #26930 (photo-led), Visualize Booking #2687, Growth Story #28273, Service Calendar (Event Manager) | The late delivery's dates; the crew's day vs each option's arrival |
| Cause → effect | Radial Orbital #1820, How It Works #19861, Workflow Tree | Late order → crew blocked → wages → profit, three grammars |
| Decisions | Pendulum Wipe, Glass Crews #10616, Linear Card #2833 | Wait vs switch as one physical gesture |
| Records | Frosted Folder #47123, Drag Cards #4311, Journal #44662, Scroll Stacking #44928/#44650, Works Wheel #28371, Feature Carousel #10466 | Opening the quote / supplier update behind a recommendation |
| Atmosphere | Workshop Light (Forge), backgrounds #6703 #7559 #6554 #6672, dots #1537 #927, Glowing Shadow #5655, Scene Rise, Progressive Flux #14831 | Stage light; one settled accent on the chosen option |
| Not used (by design) | Liquid Metal, Particle Wave, Digit Stream, data-rain (sci-fi — brief forbids); Peak Chart (needs a dated money series — none exists); Steps (approvals arrive with Canvas Desk); patterns (Parallax, Elevator Doors, Stats Grid, Bento, Glass/Fernly dashboards, RGB Glitch — dashboard idioms); Crumpled Paper (not built); Tactile Highlight (source never supplied) |

**Gaps the library cannot fill** (built as direction-owned primitives, only these): money *streams* (no flow component), money as a *building* (stacked floors), the *time × profit* options map, the contract *splitting* into pillars.

## 2. Architecture (what changed and why)

The old Director chose a background seed and swapped one component per primitive — it could not reason about the *story*.

1. **Story engine** `money/story.ts` (pure): classifies the job (`ahead · healthy · tight · below-target · cost-pressure · at-risk · losing · finished · finished-loss`), tags every number by how sure it is (`actual · committed · estimate · projection`), builds the **problem only from a real late order that makes a priced crew wait**, **options only when priced and each one's money adds up to the contract**, a **recommendation only when an option really beats waiting**, and the **beats the data supports** (no job is forced through all six).
2. **Story visuals** `money/visuals.ts`: the library components draw *gated* blocks from the existing quality gate (cause chain, dates + job photo, wait-vs-switch pair, records, before/after) — same verified data and approved wording as every scene.
3. **Creative Director** `money/director.ts`: a capability registry (narrative, composition, motion, imagery, interaction, owner questions answered, situations fitted, photo need, min width) and a **deterministic, explained pick** from the story + the owner's question. Same story + question → same direction (no re-learning a picture at random); variety comes from different questions and situations.
4. **Story gate** (fail closed): spine beats, problem/options/decision only from data, sums equal the contract, every line a whole sentence; `untracedAmounts` flags any rendered amount not in the story or its gated blocks.
5. **One stage, both modes** `money/MoneyStage.web.tsx`: Guided (Tim sets the beat; any owner click interrupts and the host pauses Tim) and Manual (owner leads) render the *same* story and pictures. Chapter rail, inspect sheet (how sure + the source record + "Ask Tim about this"), decision dock (never executes — "Ask Tim to check with Gulf Materials"; the app routes it to Tim for approval + receipt).

## 3. The four directions

| | Keynote | Money Flow | Job Site | Scenario |
|---|---|---|---|---|
| Idea | Numbers are the actors; the sentence rolls into the next | The contract pours into what it pays for; a magnifier shows the profit | The job site is the stage; the money stands on it as a building | A dial + a map of options by *when it arrives × what you keep* |
| Library components | Image Reveal, Wipe Title, Currency Counter, Radial Progress, Rolling Title, Product Timeline, Glowing Shadow, Pendulum Wipe | Reveal Title, Currency Counter, Workflow Tree, Fine Dots | Circular Reveal, Fall Title, Radial Progress, Service Calendar, Image Comparison, Frosted Folder | Currency Counter, Radial Orbital, Glowing Shadow |
| Own primitives | split pillars | streams + magnifier | building (outline = contract, floors, roof = profit) | ring morph + options map |
| Photo | opens full-bleed, recedes, returns with the cause | identity + wide window at the open | the stage throughout | identity mark |
| Owner can | open any pillar; pick any option pillar | open any stream; switch options (streams re-route) | open any floor; step options (calendar focus moves) | open any ring piece; pick any option on the map |
| Director picks it for | "how is this job doing" (ahead / healthy / finished) | "where does my money go" (losing, below target) | "why" on an active job with a photo | "what should I do" (real options) |

Situational compositions: a losing job gets *what it pays vs what it costs* with the overrun in red (Keynote) or a red shortfall under the contract (Flow); a job with a second image opens with Image Comparison (Site); an upcoming job has no "spent" piece; a finished job speaks in the past tense.

## 4. Verification (2026-12-02)

- `__tests__/money.test.tsx` — 35 tests: every demo job's situation + gate; Premier's beats, options (28,200 / 29,770 / 26,760; each sums to 180,000), recommendation (+1,570); losing / finished-at-a-loss test cases; Director picks + reasons + width/photo guards; gate refusals; **every direction × every beat × 4 jobs renders with only traced amounts** (caught and fixed a real bug: hidden "$0" labels read by screen readers); Guided = Manual text; the decision never claims to execute.
- All canvas suites: 31 suites / 654 tests green. `tsc` clean on every touched file.
- Browser (headless Chromium, 1600×700): screenshots of every beat of every direction on P-03 and the situation variants; Manual-mode clicks (chapter jump, map pick, open record, decide) and reduced motion verified.
- Recordings: `money-<direction>-P-03.mp4`, `money-keynote-P-01.mp4`, `money-flow-losing.mp4`.

## 5. Remaining limitations (honest)

- **Tim live**: the ElevenLabs/Anam canvas tool doesn't send `next_beat` yet — needs a tool PATCH + billed benchmark (founder approval).
- **No material/supplier imagery** exists in the data; the problem beat uses the job photo only (no invented images).
- **Peak Chart** stays deferred until a dated money history exists.
- **Narrow stages** (< 900 px) get Keynote only; the other three need width.
- The decision's "Ask Tim…" is inert in the lab by design; wiring it to the orchestrator's approval + receipt flow is the next governed step.
- Recordings come from a harness page that renders the same `MoneyStage` + demo world outside the login (the lab itself needs a signed-in session).
