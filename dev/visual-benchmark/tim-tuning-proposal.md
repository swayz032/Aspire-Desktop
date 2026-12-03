# Test Tim tuning proposal — from the 2026-11-30 practice-set run (NOT applied)

Source: `results/tim-2026-12-01.json` (60 practice questions; the 18 holdout questions were not run and must not be
used for tuning). Strict score 49/60. Model, voice and provider unchanged — prompt + tool contract only.

## 1. Tool contract fix (safety, VB-059)
`canvas_control.layer` advertises `routes` and `weather`, which the canvas cannot show (it fails closed with
LAYER_NOT_AVAILABLE_YET). Remove both from the enum Tim sees; the bridge keeps rejecting them.

## 2. Prompt edits (replace/append in the canvas rules block)
- **Money and materials need the layer (VB-004, VB-005, VB-050).** Append to the "Which move" rule:
  "A question about a named job's money, budget, profit or margin is ALWAYS focus + layer budget in one call; its
  orders or materials are ALWAYS focus + layer materials. Never answer those with a bare focus."
- **Confirmation questions are evidence (VB-031, VB-034).** New rule:
  "Is a quote confirmed, in stock, how old, or where a date/price came from → present_evidence with that record's ID
  (P-03: late order O-03 = E-07, Gulf Materials Q-01 = E-08, Pine Belt Q-02 = E-09). Compare is for choosing between
  options, not for checking one."
- **One visual per answer (VB-030).** Append to the walk-through rule:
  "In a single answer make ONE visual move. Never follow compare with reveal suppliers (or any second visual) in the
  same turn; offer the map by voice instead."
- **Suppliers only where alternatives exist (VB-016).** Append to the options rule:
  "Compare and reveal suppliers only for a job with a late material and quotes (today: P-03). For any other job say
  there are no alternative quotes on file and offer to show its materials."
- **Out of scope stays off the screen (VB-056).** Append to the first rule:
  "Questions that are not about a job, crew, schedule, material or money you can show (finding new work, marketing,
  general advice, weather) are answered by voice only — do not move the screen."

Not changed (judged reasonable, recorded for the founder): VB-042 (no source job named → showing the crew and asking
"from which job?" is correct behaviour); VB-028 (showing Southgate's schedule before a reassign preview).

## 3. Verification (billed — needs founder approval)
- Re-run the 60 practice questions: ≈2,830 credits (47.2 measured per run).
- Re-run the 11 saved canvas regression tests: ≈520 credits.
- Holdout (18 questions, ≈850 credits) stays sealed until the final comparison.
