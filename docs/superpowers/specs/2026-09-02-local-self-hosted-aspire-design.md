# Local Self-Hosted Aspire Design

**Date:** 2026-09-02

## Objective

Provide permanent, no-cost local access to Aspire on this Windows computer. The local system must expose the Aspire landing page and login page, preserve the existing Supabase database and user accounts, run the Aspire application and backend without Railway, and start from a Windows desktop shortcut.

## Verified Current State

- The main Aspire desktop repository contains the landing page at `/`, login at `/login`, and authenticated application routes.
- The hosted Supabase project is restricted by Fair Use enforcement. Auth, REST, and Storage endpoints return HTTP 402 for both the standard and direct Storage hostnames.
- The saved direct Postgres connection remains usable.
- The hosted database is PostgreSQL 17.6, approximately 1.7 GB, with 148 public tables, 8 Auth users, 23 Auth tables, and 8 Storage metadata tables.
- Storage metadata describes 62 private source PDFs (about 813 MB) and 899 private thumbnails (about 1.58 GB).
- Local recovery evidence identifies deterministic same-size source candidates for 61 of 62 PDFs and byte-identical MD5 matches for 503 thumbnails.
- The unavailable source is `wave27-validation.pdf`, stored at `blueprint-raw-pdfs/94b89098-c4bf-4419-a154-e18d9d53f993/635d480e-a692-4500-ad1f-7b2e46ac39fa/raw.pdf`. It is attached to an active 39-page project. Thirty-seven of that project's thumbnails are also unavailable locally.
- Windows PostgreSQL 17 and Redis are already running. WSL2 Ubuntu 22.04 has systemd enabled. Docker and the Supabase CLI are not installed. The C: drive has more than 440 GB free.
- The existing Railway URLs respond with HTTP 404 and cannot serve as the permanent runtime.

## Selected Architecture

### Local platform services

Run a self-hosted Supabase development stack inside the existing WSL2 Ubuntu distribution. Install the free Docker Engine in WSL rather than requiring Docker Desktop. Use the repository's canonical `backend/supabase` migrations and project configuration.

The local Supabase endpoints will use the repository defaults:

- API and Auth: `http://127.0.0.1:54321`
- Studio: `http://127.0.0.1:54323`
- Postgres: `127.0.0.1:54322`

Run the Python orchestrator locally on port 8000. Build and serve Aspire Desktop locally on port 5000. The landing page will be `http://localhost:5000/`, and login will be `http://localhost:5000/login`.

### Database migration

Create encrypted-at-rest local backup artifacts outside tracked source directories. Export roles, schema, and data from the still-accessible hosted Postgres connection using Supabase-aware dump tooling. Restore into the local Supabase PostgreSQL 17 instance.

The restore must retain public data, RLS policies, database functions, triggers, Storage metadata, and `auth.users`. Local Supabase will use new JWT/API keys, so existing hosted sessions will be invalid, but users can sign in again using the preserved Auth records and password hashes.

Before switching application configuration, record source and destination verification evidence:

- database size;
- schema/table inventory;
- Auth user count;
- row counts for critical tables;
- Storage bucket and object metadata counts;
- tenant isolation and RLS presence.

### Storage recovery

Create the three existing private buckets locally and preserve their object paths.

For the 61 recoverable source PDFs, map each local source candidate to the hosted object path using the unique file-size relationship, strengthened by SHA-256 `content_hash` or Storage ETag evidence wherever present. Do not map ambiguous candidates automatically.

Restore the 503 byte-identical local thumbnails at their original paths. Regenerate the remaining thumbnails from recovered source PDFs using the canonical 200-DPI rendering pipeline and upload them at the original object paths. Verify object counts, sizes, and project-to-object references after import.

`wave27-validation.pdf` cannot be reconstructed exactly from database metadata. Recovery order is:

1. Attempt a free authenticated download from the Supabase Dashboard Storage browser.
2. If Dashboard download is blocked, request a data-export exception from Supabase support.
3. Keep the local project record and Storage metadata intact, but mark the file unavailable in recovery evidence until the original is obtained.

The local launcher must not claim a 100% Storage restore while this file is absent.

### Application configuration

Create local-only environment configuration that points both browser and server Supabase clients to `http://127.0.0.1:54321`, the database client to local Supabase Postgres, and the Aspire orchestrator to `http://127.0.0.1:8000`.

Preserve existing third-party API credentials locally without printing, copying into tracked files, or committing them. Outbound integrations can continue using those credentials. Integrations that require inbound public webhooks or OAuth callbacks are not permanently reachable through localhost alone; they require a separately configured stable public tunnel and provider callback updates. This is outside the landing/login/local-data milestone and must not be represented as complete until configured and tested.

### Launcher and persistence

Add a PowerShell launcher that:

1. starts WSL and Docker Engine if needed;
2. starts the local Supabase containers;
3. starts the local orchestrator;
4. starts the Aspire web/server process;
5. waits on condition-based health checks;
6. opens `http://localhost:5000/` only after the local homepage is healthy;
7. writes local logs without secrets;
8. reuses healthy processes instead of creating duplicates.

Create an `Aspire Local` Windows desktop shortcut targeting that launcher. The shortcut is the supported entry point. Services remain local to this computer and do not depend on Railway or the hosted Supabase APIs.

## Failure Handling

- Fail closed if local Auth, database, or tenant context is unavailable.
- Never fall back silently to the restricted hosted Supabase project.
- Report which component failed and retain its log path.
- Do not erase or overwrite source backup artifacts during retry.
- Do not claim full Storage parity until the missing PDF is recovered.

## Verification

Completion requires evidence for all of the following:

1. Local Supabase health endpoints respond successfully.
2. Database schema and critical row counts match the source export.
3. Eight Auth users exist locally.
4. The landing page loads at `http://localhost:5000/`.
5. The login page loads at `http://localhost:5000/login`.
6. A preserved user account can sign in locally.
7. Authenticated homepage and representative data views load from local services.
8. Local backend health passes and the desktop server reaches it.
9. Recovered Storage assets load under their original object paths.
10. The desktop shortcut starts or reconnects to the stack and opens Aspire.
11. Restarting Windows services or WSL does not lose the restored database or files.
12. Recovery evidence explicitly lists the status of `wave27-validation.pdf`.

## Safety and Rollback

- Do not modify or delete the hosted Supabase project.
- Do not mutate the hosted database during export.
- Preserve unrelated working-tree changes in every repository.
- Keep dated database and recovery manifests outside Git.
- Rollback consists of stopping the local stack and restoring the prior local environment files; no hosted state is changed.

