# Test Adam lab — DEV ONLY, offline by default

Benchmark harness for evaluating Test Adam (Addendum V1.1 §3–§6, Gates 2–3). **No network, no spend,
no production path.** Live model calls are refused (`LIVE_DISABLED`) until the founder approves a pilot.
Test Tim is unaffected (ElevenLabs, `gpt-5.4-mini`).

```
npm test          # 14 node tests — policy, cost, cache, budget, network denial, harness
npm run bench     # offline run → reports/offline-report.json (gitignored)
```
No dependencies. Optional: Python on PATH + `../../../backend` checkout lets the baseline consult Adam's
real `verify_records` read-only (`adam_verifier_bridge.py`, `python -I`).

## What it does
| Piece | File | Notes |
|---|---|---|
| Frozen corpus | `corpus/cases.json` | 12 fictional cases: spec match, wrong-spec bargain, unconfirmed stock, stale quote, price conflict, deadline, wages, sub qualification, territory, missing cost, duplicate commitment, injected instruction |
| Gold | `gold/gold.json` | Written separately from every candidate; **founder review pending** before it counts as independent |
| Deterministic baseline | `baseline.mjs` | Rules from evidence only; never reads gold |
| Scorer | `score.mjs` | Mandatory-field exactness, abstention, citations, fabricated IDs, flags, critical errors, schema; suggested release gates |
| Budget guard + ledger | `budget.mjs` | Live OFF; caps $1 / $0.25 run / $0.25 day / 30 requests / 12 searches / 1 concurrent / 2 retries; worst case reserved first; lock file; unknown rate or unapproved tier → stop; Standard fallback OFF; paid search OFF |
| Cost | `cost.mjs`, `rates.mjs` | Integer pico-USD; ordinary input = total − cache read − cache write; Decisions no output charge; GPT-5.4 / Sol rates **unknown** |
| Flex retry | `retry.mjs` | Full-jitter backoff, 2 retries max, wall-time cap, never changes tier |
| Prompt prefix | `prompt.mjs` | Adam's real role prompt (read in place, hashed) + safety rules + tool schema + rubric; scenario data only in the suffix |
| Providers | `providers/fake.mjs`, `providers/openai.mjs` | Fake: cache + Flex-unavailable simulation, replays only. OpenAI: request builders (schema **unverified**), `send()` refuses |
| Network guard | `net.mjs` | fetch + http/https (incl. ESM named imports) throw `NETWORK_DENIED` |

## Findings so far (offline)
- Baseline: 12/12 cases exact, 0 critical errors, 100% schema validity. Flawed replay: 11 critical errors caught.
- **Adam production verifier**: on A05 (same SKU, $4,480 vs $4,620) it reports `conflict_count 0`, status `verified` — numeric fields use a 10% agreement tolerance, which hides a $140 (3%) price conflict. Backend not modified; flagged for review.
- Simulated (fake provider, approximate tokens): Flex + 30m cache ≈ 75% below Standard uncached for the same 12 requests. Not a benchmark.

## Proposed live pilot (Gate 4) — NOT RUN, needs founder approval
Prerequisites: verify exact model IDs, endpoint support and entitlement (GPT-5.4 baseline is not configured for Adam today); verify the rate table against official pricing; confirm the request field names in `providers/openai.mjs`; isolated dev credential entered without echo.

Proposed commands once approved (they currently exit with `LIVE_DISABLED`):
```
node harness.mjs --mode live --model gpt-6-luna --tier flex --cases all --repeats 3   # offline benchmark
node harness.mjs --mode live --model gpt-6-luna --endpoint decisions --cases all      # triage only
node harness.mjs --mode live --model gpt-6-luna --tier standard --cases A02,A05,A10   # capped interactive latency
node harness.mjs --mode live --model <verified gpt-5.4 id> --tier standard --cases all # only after its rate is verified
```
Estimated spend at the addendum's (unverified) Luna rates: ≈ $0.0054 expected for 15 Flex + 12 Decisions + 3 Standard requests (worst-case Flex reservation ≈ $0.004). GPT-5.4 and Sol costs: **unknown** until priced.
