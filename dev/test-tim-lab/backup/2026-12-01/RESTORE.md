# Rebuild Test Tim on another ElevenLabs account

Snapshot taken 2026-12-01 from the live agent (read-only export; no API key or secret is stored here).

## What is in this folder
| File | What it is |
|---|---|
| `agent.live.json` | Full live agent config: prompt (tuning v7), LLM `gpt-5.4-mini`, temperature 0, TTS, voice, turn/conversation settings, tool + knowledge-base links |
| `tools/*.json` | The 8 client tools exactly as configured (get_operations_snapshot, get_project_detail, get_demo_research, preview_delay, preview_crew_move, preview_schedule_change, get_canvas_context, canvas_control) |
| `tests/*.json` | The 11 saved regression tests (conversation + expected tool call) |
| `knowledge-base.json` | The 6 knowledge documents attached (their source text is `../../rag/*.md`) |
| `voice.json` | Voice: **Mark – Natural Conversations** (`UgBBYS2sOqTuMpoF3BR0`), a Voice Library voice copied into the old account |

The source of truth for rebuilding is still the lab itself: `../../prompt.md`, `../../agent.draft.json` (prompt + tools +
settings), `../../rag/`, `../../demo_world.json`, `../../provision.mjs`. This snapshot is the cross-check of what was live.

## Steps (new account)
1. **Voice:** in the new account, open Voice Library → add "Mark – Natural Conversations". If its voice ID differs from
   `UgBBYS2sOqTuMpoF3BR0`, put the new ID in `agent.draft.json` (`conversation_config.tts.voice_id`).
2. **Key:** store the new account's key for the app (`Set-TestTimCredential.ps1`, DPAPI) and for the lab scripts
   (`dev/test-tim-lab/.env` → `ELEVENLABS_API_KEY=`). Never commit either.
3. **Fresh state:** rename `dev/test-tim-lab/provider-state.json` (it holds the OLD account's agent and document IDs) to
   `provider-state.old-account.json`.
4. **Provision:** `cd dev/test-tim-lab && node provision.mjs` → uploads the 6 knowledge docs, creates the 8 tools and the
   agent, and writes the new `provider-state.json`. The desktop app reads the agent ID from that file — no code change.
5. **Tests (optional, billed to run):** recreate the 11 tests from `tests/*.json` (POST `/v1/convai/agent-testing/create`,
   with `tool_call_parameters.referenced_tool.id` set to the new `canvas_control`/engine tool IDs) and write their new IDs
   to `canvas-tests.json`. The visual benchmark runner (`dev/visual-benchmark/run-tim.ts`) reads the agent ID from
   `provider-state.json` and needs no change.
6. Restart the local server and open Service Hub → Voice with Tim to confirm a session starts.
