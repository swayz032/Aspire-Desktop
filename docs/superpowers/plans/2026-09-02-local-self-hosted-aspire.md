# Local Self-Hosted Aspire Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore Aspire's hosted data into a permanent local runtime with a working landing page, login, backend, and Windows desktop shortcut.

**Architecture:** Run Supabase locally in the existing Ubuntu 22.04 WSL2 distribution using Docker Engine, restore the hosted PostgreSQL database through the still-working direct connection, and reconstruct Storage from verified local assets. Run the orchestrator and Aspire Desktop on Windows, with a PowerShell launcher coordinating WSL services and condition-based health checks.

**Tech Stack:** Windows PowerShell 5.1, WSL2 Ubuntu 22.04, systemd, Docker Engine, Supabase CLI, PostgreSQL 17, Node.js 24, pnpm 10, Python/FastAPI, Expo static web, Jest/Node test runner

**Spec:** `docs/superpowers/specs/2026-09-02-local-self-hosted-aspire-design.md`

## Global Constraints

- Do not modify or delete the hosted Supabase project.
- Treat the source PostgreSQL connection as read-only during export and verification.
- Preserve all unrelated working-tree changes in `Aspire-desktop` and `backend`.
- Never print, commit, or place secrets in tracked files.
- Local Auth, database, and tenant failures must fail closed; never silently fall back to hosted Supabase.
- The launcher must not claim full Storage parity while `wave27-validation.pdf` is unavailable.
- Local endpoints are Supabase API/Auth `127.0.0.1:54321`, Studio `127.0.0.1:54323`, Postgres `127.0.0.1:54322`, orchestrator `127.0.0.1:8000`, and Aspire `localhost:5000`.
- The existing eight Auth users must be preserved, but hosted JWT sessions are not reusable after migration.

---

### Task 1: Local recovery inventory and manifest generator

**Files:**
- Create: `scripts/local/recovery-manifest.mjs`
- Create: `scripts/local/__tests__/recovery-manifest.test.mjs`

**Interfaces:**
- Consumes: source `DATABASE_URL`, workspace file roots, and Storage metadata rows.
- Produces: `buildRecoveryManifest(objects, localFiles)` returning `{ mappings, missing, ambiguous }`; CLI output at `%LOCALAPPDATA%\AspireLocal\recovery-manifest.json` with no credentials.

- [ ] **Step 1: Write the failing unit tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRecoveryManifest } from '../recovery-manifest.mjs';

test('maps an object only when file size identifies one unique payload', () => {
  const result = buildRecoveryManifest(
    [{ bucket: 'raw', path: 'suite/job/raw.pdf', size: 42, etag: null }],
    [{ path: 'C:/files/a.pdf', size: 42, sha256: 'abc' }],
  );
  assert.equal(result.mappings.length, 1);
  assert.equal(result.missing.length, 0);
});

test('refuses ambiguous same-size payloads', () => {
  const result = buildRecoveryManifest(
    [{ bucket: 'raw', path: 'suite/job/raw.pdf', size: 42, etag: null }],
    [
      { path: 'C:/files/a.pdf', size: 42, sha256: 'abc' },
      { path: 'C:/files/b.pdf', size: 42, sha256: 'def' },
    ],
  );
  assert.equal(result.mappings.length, 0);
  assert.equal(result.ambiguous.length, 1);
});
```

- [ ] **Step 2: Run the tests and verify failure**

Run: `node --test scripts/local/__tests__/recovery-manifest.test.mjs`

Expected: FAIL because `recovery-manifest.mjs` does not exist.

- [ ] **Step 3: Implement deterministic mapping and secret-free CLI output**

The implementation must hash candidate files, prefer exact Storage ETag or project SHA-256 evidence, accept file-size matching only when one unique payload exists for that size, and record `wave27-validation.pdf` as missing rather than inventing a mapping.

- [ ] **Step 4: Run the tests and source inventory**

Run: `node --test scripts/local/__tests__/recovery-manifest.test.mjs`

Run: `node scripts/local/recovery-manifest.mjs --env .env.local --output "$env:LOCALAPPDATA\AspireLocal\recovery-manifest.json"`

Expected: tests PASS; manifest reports 62 source PDF objects, 61 deterministic mappings, one missing source, 899 thumbnail objects, and 503 byte-identical thumbnail mappings.

- [ ] **Step 5: Commit**

```powershell
git add scripts/local/recovery-manifest.mjs scripts/local/__tests__/recovery-manifest.test.mjs
git commit -m "feat(local): inventory recoverable Aspire storage"
```

### Task 2: Bootstrap Docker Engine and Supabase CLI in WSL2

**Files:**
- Create: `scripts/local/wsl/bootstrap-runtime.sh`
- Create: `scripts/local/__tests__/wsl-scripts.test.mjs`

**Interfaces:**
- Consumes: Ubuntu 22.04 with systemd and root execution through `wsl.exe -u root`.
- Produces: running `docker.service`, Docker Compose plugin, PostgreSQL client, and `/usr/local/bin/supabase` in WSL.

- [ ] **Step 1: Write contract tests for the bootstrap script**

```js
test('bootstrap pins the distro and installs only through signed repositories', () => {
  const source = readFileSync(new URL('../wsl/bootstrap-runtime.sh', import.meta.url), 'utf8');
  assert.match(source, /download\.docker\.com\/linux\/ubuntu/);
  assert.match(source, /systemctl enable --now docker/);
  assert.match(source, /supabase_linux_amd64\.deb/);
});
```

- [ ] **Step 2: Run tests and verify failure**

Run: `node --test scripts/local/__tests__/wsl-scripts.test.mjs`

Expected: FAIL because `bootstrap-runtime.sh` does not exist.

- [ ] **Step 3: Implement an idempotent bootstrap script**

The script must:

1. verify Ubuntu 22.04 and systemd;
2. install Docker's signed apt repository and `docker-ce`, `docker-ce-cli`, `containerd.io`, `docker-buildx-plugin`, and `docker-compose-plugin`;
3. enable and start `docker.service`;
4. install PostgreSQL client tools;
5. resolve the current Supabase CLI release through the official GitHub API and install `supabase_linux_amd64.deb`;
6. print versions only, never environment contents.

- [ ] **Step 4: Validate syntax and run bootstrap**

Run: `wsl.exe -d Ubuntu-22.04 -u root -e bash -n /mnt/c/Users/tonio/Projects/myapp/Aspire-desktop/scripts/local/wsl/bootstrap-runtime.sh`

Run: `wsl.exe -d Ubuntu-22.04 -u root -e bash /mnt/c/Users/tonio/Projects/myapp/Aspire-desktop/scripts/local/wsl/bootstrap-runtime.sh`

Expected: Docker daemon active; `docker version`, `docker compose version`, `psql --version`, and `supabase --version` succeed in WSL.

- [ ] **Step 5: Commit**

```powershell
git add scripts/local/wsl/bootstrap-runtime.sh scripts/local/__tests__/wsl-scripts.test.mjs
git commit -m "feat(local): bootstrap free WSL runtime"
```

### Task 3: Create and start the isolated local Supabase project

**Files:**
- Create: `scripts/local/wsl/configure-supabase.sh`
- Modify: `scripts/local/__tests__/wsl-scripts.test.mjs`

**Interfaces:**
- Consumes: canonical `backend/supabase/config.toml` and installed Supabase CLI.
- Produces: untracked WSL project at `/home/swayz032/aspire-local/supabase`, persistent Docker volumes, and secret output file `/mnt/c/Users/tonio/AppData/Local/AspireLocal/runtime/supabase.env`.

- [ ] **Step 1: Add failing contract tests**

Assert that the script creates a distinct `project_id`, disables migration and seed replay for the restore project, starts Supabase, writes status with mode `env`, and restricts the generated secret file to the current Windows user.

- [ ] **Step 2: Run tests and verify failure**

Run: `node --test scripts/local/__tests__/wsl-scripts.test.mjs`

Expected: FAIL because `configure-supabase.sh` does not exist.

- [ ] **Step 3: Implement local project creation and startup**

Copy the canonical config, set `project_id = "aspire-local"`, set `[db.migrations] enabled = false`, set `[db.seed] enabled = false`, ensure localhost redirect URLs are present, start the stack, and write `supabase status -o env` to the runtime secret file without echoing it.

- [ ] **Step 4: Start and verify local services**

Run: `wsl.exe -d Ubuntu-22.04 -e bash /mnt/c/Users/tonio/Projects/myapp/Aspire-desktop/scripts/local/wsl/configure-supabase.sh`

Run: `curl.exe -fsS http://127.0.0.1:54321/auth/v1/health`

Expected: HTTP success from local Auth and Studio reachable on port 54323.

- [ ] **Step 5: Commit**

```powershell
git add scripts/local/wsl/configure-supabase.sh scripts/local/__tests__/wsl-scripts.test.mjs
git commit -m "feat(local): configure isolated Supabase stack"
```

### Task 4: Export and restore the hosted database

**Files:**
- Create: `scripts/local/wsl/migrate-database.sh`
- Modify: `scripts/local/__tests__/wsl-scripts.test.mjs`

**Interfaces:**
- Consumes: `Aspire-desktop/.env.local` source connection, local Supabase status file, and source database in read-only mode.
- Produces: dated role/schema/data dumps under `%LOCALAPPDATA%\AspireLocal\backups`, restored local database, and `database-verification.json`.

- [ ] **Step 1: Add failing safety tests**

Assert that the script begins the source session with `SET default_transaction_read_only = on`, uses separate role/schema/data dumps, restores with `ON_ERROR_STOP=1`, and writes source/destination counts without credentials.

- [ ] **Step 2: Run tests and verify failure**

Run: `node --test scripts/local/__tests__/wsl-scripts.test.mjs`

Expected: FAIL because `migrate-database.sh` does not exist.

- [ ] **Step 3: Implement dump, restore, and verification**

Use Supabase-aware dump commands for roles, schema, and data. Restore into local Postgres in one transaction where supported, set `session_replication_role = replica` during data load, then compare database inventories and critical row counts. Never remove a prior dated backup.

- [ ] **Step 4: Execute migration**

Run: `wsl.exe -d Ubuntu-22.04 -e bash /mnt/c/Users/tonio/Projects/myapp/Aspire-desktop/scripts/local/wsl/migrate-database.sh`

Expected: local database contains 148 public tables, 8 Auth users, 62 raw PDF metadata rows, 899 thumbnail metadata rows, and source/destination verification output.

- [ ] **Step 5: Commit**

```powershell
git add scripts/local/wsl/migrate-database.sh scripts/local/__tests__/wsl-scripts.test.mjs
git commit -m "feat(local): migrate hosted Aspire database"
```

### Task 5: Configure Desktop and orchestrator for local services

**Files:**
- Create: `scripts/local/configure-runtime.mjs`
- Create: `scripts/local/__tests__/configure-runtime.test.mjs`
- Create at runtime only: `.env.local.aspire-cloud-backup`
- Create at runtime only: `backend/orchestrator/.env`

**Interfaces:**
- Consumes: existing Desktop `.env.local`, local Supabase status file, and local endpoint constants.
- Produces: updated gitignored Desktop `.env.local` and backend `.env` with local service endpoints and preserved provider credentials.

- [ ] **Step 1: Write failing tests using temporary fixture files**

Test that configuration preserves unrelated secrets, creates a backup only once, replaces every Supabase/Railway endpoint, maps `SUPABASE_SERVICE_ROLE_KEY` to `ASPIRE_SUPABASE_SERVICE_ROLE_KEY`, maps `ASPIRE_OPENAI_KEY` to `ASPIRE_OPENAI_API_KEY`, and never returns secret values in its summary.

- [ ] **Step 2: Run tests and verify failure**

Run: `node --test scripts/local/__tests__/configure-runtime.test.mjs`

Expected: FAIL because `configure-runtime.mjs` does not exist.

- [ ] **Step 3: Implement local environment generation**

Use atomic temporary-file replacement. Set Desktop endpoints to local Supabase, local orchestrator, and `http://localhost:5000`; set production serving on port 5000. Set backend endpoints to local Supabase and preserve compatible external-provider keys under the `ASPIRE_` names consumed by `Settings`.

- [ ] **Step 4: Generate and validate runtime files**

Run: `node scripts/local/configure-runtime.mjs --supabase-status "$env:LOCALAPPDATA\AspireLocal\runtime\supabase.env" --backend ..\backend\orchestrator`

Run a secret-free validation that prints only required key names with `SET` or `MISSING`.

Expected: Supabase, database, orchestrator, base URL, port, signing key, and provider keys are present; no hosted Supabase or Railway runtime URL remains active.

- [ ] **Step 5: Commit**

```powershell
git add scripts/local/configure-runtime.mjs scripts/local/__tests__/configure-runtime.test.mjs
git commit -m "feat(local): generate local Aspire runtime config"
```

### Task 6: Restore Storage objects and regenerate thumbnails

**Files:**
- Create: `../backend/orchestrator/scripts/recover_local_storage.py`
- Create: `../backend/orchestrator/tests/blueprint/test_recover_local_storage.py`

**Interfaces:**
- Consumes: `recovery-manifest.json`, local Supabase URL/service key, restored Storage metadata, and canonical PDF rendering dependencies.
- Produces: restored objects under original bucket paths, regenerated 200-DPI PNG thumbnails, and `storage-verification.json`.

- [ ] **Step 1: Write failing Python tests**

Tests must prove that object paths remain unchanged, hash-verified assets are uploaded byte-for-byte, file-size mappings are rejected when ambiguous, thumbnail rendering uses 200 DPI, and the missing `wave27-validation.pdf` remains explicitly incomplete.

- [ ] **Step 2: Run tests and verify failure**

Run: `python -m pytest orchestrator/tests/blueprint/test_recover_local_storage.py -q`

Expected: FAIL because `recover_local_storage.py` does not exist.

- [ ] **Step 3: Implement recovery**

Create missing buckets through the local Storage API, upload mapped source PDFs and exact thumbnails at original object paths, render absent page thumbnails from the mapped PDF associated with each `blueprint_projects` and `blueprint_sheets` record, and write counts plus hashes to the verification file. Do not synthesize the unavailable 39-page project.

- [ ] **Step 4: Run tests and recovery**

Run: `python -m pytest orchestrator/tests/blueprint/test_recover_local_storage.py -q`

Run: `python orchestrator/scripts/recover_local_storage.py --manifest "$env:LOCALAPPDATA\AspireLocal\recovery-manifest.json" --verification "$env:LOCALAPPDATA\AspireLocal\storage-verification.json"`

Expected: tests PASS; 61 raw PDFs are restored; all thumbnails derivable from those PDFs are restored; exactly one source PDF and its unavailable derivatives remain flagged.

- [ ] **Step 5: Commit in the backend repository**

```powershell
git add orchestrator/scripts/recover_local_storage.py orchestrator/tests/blueprint/test_recover_local_storage.py
git commit -m "feat(storage): recover Aspire assets locally"
```

### Task 7: Add the idempotent Windows launcher and shortcut installer

**Files:**
- Create: `scripts/local/Start-AspireLocal.ps1`
- Create: `scripts/local/Stop-AspireLocal.ps1`
- Create: `scripts/local/Install-AspireShortcut.ps1`
- Create: `scripts/local/__tests__/powershell-scripts.test.mjs`

**Interfaces:**
- Consumes: healthy local Supabase configuration, backend environment, built Desktop app, and Windows Desktop path.
- Produces: hidden backend/Desktop processes, logs in `%LOCALAPPDATA%\AspireLocal\logs`, and `%USERPROFILE%\Desktop\Aspire Local.lnk`.

- [ ] **Step 1: Write failing launcher contract tests**

Tests must assert condition-based health waits, duplicate-process protection through PID files, hidden `Start-Process` windows, secret-free log handling, `http://localhost:5000/` as the shortcut destination, and no fixed sleeps.

- [ ] **Step 2: Run tests and verify failure**

Run: `node --test scripts/local/__tests__/powershell-scripts.test.mjs`

Expected: FAIL because the PowerShell scripts do not exist.

- [ ] **Step 3: Implement launcher, stop command, and shortcut**

The launcher starts Docker/Supabase through WSL, activates the existing backend virtual environment or creates it if absent, launches Uvicorn on port 8000, builds Desktop only when source inputs are newer than `dist/index.html`, starts the Desktop server on port 5000, probes component health with bounded retries, and opens the landing page only after success.

The stop script terminates only PIDs recorded under `%LOCALAPPDATA%\AspireLocal\run`; it must not terminate unrelated Node or Python processes. The shortcut installer uses `WScript.Shell` and targets PowerShell with `-ExecutionPolicy Bypass -File` pointing to the launcher.

- [ ] **Step 4: Parse and contract-test scripts**

Run PowerShell's parser against all three scripts and run `node --test scripts/local/__tests__/powershell-scripts.test.mjs`.

Expected: no parse errors; all contract tests PASS.

- [ ] **Step 5: Install the shortcut**

Run: `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/local/Install-AspireShortcut.ps1`

Expected: `%USERPROFILE%\Desktop\Aspire Local.lnk` exists and resolves to `Start-AspireLocal.ps1`.

- [ ] **Step 6: Commit**

```powershell
git add scripts/local/Start-AspireLocal.ps1 scripts/local/Stop-AspireLocal.ps1 scripts/local/Install-AspireShortcut.ps1 scripts/local/__tests__/powershell-scripts.test.mjs
git commit -m "feat(local): add Aspire desktop launcher"
```

### Task 8: End-to-end verification and recovery handoff

**Files:**
- Create: `scripts/local/verify-local-aspire.mjs`
- Create: `scripts/local/__tests__/verify-local-aspire.test.mjs`
- Create: `docs/operations/local-aspire-runbook.md`

**Interfaces:**
- Consumes: all local services and recovery verification artifacts.
- Produces: redacted health report, tested desktop shortcut, and operator runbook.

- [ ] **Step 1: Write failing verification tests**

Test that verification rejects hosted Supabase URLs, checks landing and login HTML independently, validates Auth health, compares the eight-user count, checks backend health, checks representative authenticated data, and reports the missing PDF without treating it as restored.

- [ ] **Step 2: Run tests and verify failure**

Run: `node --test scripts/local/__tests__/verify-local-aspire.test.mjs`

Expected: FAIL because `verify-local-aspire.mjs` does not exist.

- [ ] **Step 3: Implement verification and runbook**

The runbook documents Start, Stop, logs, local URLs, backup paths, password reauthentication, WSL recovery, data verification, and the exact dashboard path for `wave27-validation.pdf`.

- [ ] **Step 4: Start via the supported launcher**

Run: `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/local/Start-AspireLocal.ps1`

Expected: Supabase, orchestrator, and Desktop become healthy without duplicate processes.

- [ ] **Step 5: Run automated verification**

Run: `node scripts/local/verify-local-aspire.mjs --report "$env:LOCALAPPDATA\AspireLocal\verification.json"`

Expected: landing, login, Auth, local database, representative data, backend, and shortcut checks PASS; Storage report is `PARTIAL` only because the named source file is unavailable.

- [ ] **Step 6: Perform browser verification**

Open `http://localhost:5000/`, navigate to `/login`, sign in with a preserved account, confirm the authenticated homepage and one representative existing-data view, then launch the desktop shortcut a second time to confirm idempotency.

- [ ] **Step 7: Commit**

```powershell
git add scripts/local/verify-local-aspire.mjs scripts/local/__tests__/verify-local-aspire.test.mjs docs/operations/local-aspire-runbook.md
git commit -m "docs(local): verify and operate self-hosted Aspire"
```

- [ ] **Step 8: Final evidence review**

Run Desktop tests added by this plan, backend recovery tests, PowerShell parse checks, local endpoint probes, and `git status --short` in both repositories. Record exact pass/fail counts and identify every pre-existing dirty file separately from plan changes.
