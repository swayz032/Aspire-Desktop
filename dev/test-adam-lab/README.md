# Test Adam lab — DEV ONLY, offline by default

Benchmark harness for evaluating Test Adam (Addendum V1.1 §3–§6, Gates 2–4). **Offline by default, no
production path.** The only live path is `live.mjs`, gated by the founder approval record (`pilot.approval.json`)
and a dedicated DPAPI-stored key; it can reach `api.openai.com` and nothing else.
Test Tim is unaffected (ElevenLabs, `gpt-5.4-mini`).

```
npm test          # 23 node tests — policy, cost, cache, budget, network guard, harness, live path (mocked)
npm run bench     # offline run → reports/offline-report.json (gitignored)
```
No dependencies. Optional: Python on PATH + `../../../backend` checkout lets the baseline consult Adam's
real `verify_records` read-only (`adam_verifier_bridge.py`, `python -I`).

## What it does
| Piece | File | Notes |
|---|---|---|
| Frozen corpus | `corpus/cases.json` | 12 fictional cases: spec match, wrong-spec bargain, unconfirmed stock, stale quote, price conflict, deadline, wages, sub qualification, territory, missing cost, duplicate commitment, injected instruction |
| Gold | `gold/gold.json` | Written separately from every candidate; **founder-approved 2026-11-30** |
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
- **Adam production verifier** (fixed 2026-11-30, founder-approved): A05 (same SKU, $4,480 vs $4,620) used to come
  back `verified` because every number had a 10% tolerance. Money facts now must agree to the cent; estimates keep 10%.
  Through the read-only bridge A05 now reports 1 conflict, `partially_verified` (agrees with gold).
- Simulated (fake provider, approximate tokens): Flex + 30m cache ≈ 74% below Standard uncached for the same requests. Not a benchmark.

## Live pilot (Gate 4) — APPROVED 2026-11-30
Approval record: `pilot.approval.json` (caps $1 aggregate / $0.25 per run / $0.25 per day, 30 requests, 1 at a time,
2 retries, no paid search, no Standard fallback; GPT-6 Luna Flex + Standard, GPT-5.4 Flex). Rates and request shapes
were checked against the official OpenAI pages on 2026-11-30 (`rates.mjs`, `providers/openai.mjs`).

1. **Credential:** DPAPI-encrypted for the current Windows user at `%LOCALAPPDATA%\Aspire\TestAdam\openai.dpapi`
   (founder-supplied key stored 2026-11-30). To replace it, run in your own PowerShell window:
   `powershell -ExecutionPolicy Bypass -File dev\test-adam-lab\Set-TestAdamCredential.ps1`.
   Free access check (model lookups, no tokens): `node entitlement.mjs`.
2. Dry run (no network): `node live.mjs --step all --dry-run`
3. Live: `node live.mjs --step all` (or one step: `luna-flex`, `gpt54-flex`, `decisions`, `luna-standard`).
   Ledger: `ledger/pilot-ledger.json` (gitignored); report: `reports/live-*.json`.

| Step | Model / tier | Cases | Purpose |
|---|---|---|---|
| luna-flex | gpt-6-luna Flex, explicit 30m prefix cache | 12 | quality benchmark |
| gpt54-flex | gpt-5.4 Flex, legacy cache key | 12 | matched baseline |
| decisions | gpt-6-luna `/v1/decisions` | A05, A12 | triage only |
| luna-standard | gpt-6-luna Standard | A02, A05 | interactive latency sample |

Expected spend at verified rates ≈ $0.10 (GPT-5.4 is most of it); every request reserves its worst case first and any
cap, unknown rate, missing usage or server error stops the run. Not run in this pilot: repeat-variance runs, GPT-6.1 Sol,
prefix-changed/different-key live cache tests (covered offline), paid search.
