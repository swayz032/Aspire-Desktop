# Aspire Local Operations

Aspire Local runs the landing page, login, Desktop API, orchestrator, PostgreSQL,
Auth, and Storage on this computer. It does not require Railway or the hosted
Supabase HTTP services.

## Start

Double-click **Aspire Local** on the Windows desktop. The shortcut starts each
service only once, waits for health checks, and opens:

- Homepage: `http://localhost:5000/`
- Login: `http://localhost:5000/login`
- Local Supabase Studio: `http://127.0.0.1:54323`

Command-line equivalent:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/local/Start-AspireLocal.ps1
```

The first build after source changes can take several minutes. Later starts
reuse the build and running processes.

## Stop

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/local/Stop-AspireLocal.ps1
```

Stop terminates only the PIDs recorded for Aspire, stops the isolated Supabase
stack, and preserves database, Storage, environment backups, and SQL backups.

## Login

The eight hosted Auth users and password hashes were restored. Sign in using
the same email and password at `http://localhost:5000/login`. Existing hosted
browser sessions cannot be reused because the local Auth service signs its own
JWTs, so one fresh login is expected.

Password-reset email is captured locally at `http://127.0.0.1:54324`; local
reset messages are not sent to the public internet.

## Service URLs

| Component | URL |
|---|---|
| Aspire Desktop | `http://localhost:5000` |
| Aspire health | `http://localhost:5000/api/health` |
| Orchestrator | `http://127.0.0.1:8000` |
| Orchestrator health | `http://127.0.0.1:8000/healthz` |
| Supabase API/Auth | `http://127.0.0.1:54321` |
| Supabase PostgreSQL | `127.0.0.1:54322` |
| Supabase Studio | `http://127.0.0.1:54323` |
| Local mail viewer | `http://127.0.0.1:54324` |

These development services use local development keys. Do not forward their
ports through a router or expose them publicly.

## Data and backups

Persistent Docker data lives in the Ubuntu 22.04 WSL distribution. Recovery
artifacts live under `%LOCALAPPDATA%\AspireLocal`:

- `backups\<UTC timestamp>\roles.sql`
- `backups\<UTC timestamp>\schema.sql`
- `backups\<UTC timestamp>\data.sql`
- `database-verification.json`
- `storage-verification.json`
- `verification.json`
- `runtime\supabase.env`
- `runtime\orchestrator.env.aspire-cloud-backup`

The original Desktop cloud environment remains at
`Aspire-desktop\.env.local.aspire-cloud-backup`. These files contain secrets;
do not share or commit them.

## Logs and process ownership

Logs are in `%LOCALAPPDATA%\AspireLocal\logs`. PID files are in
`%LOCALAPPDATA%\AspireLocal\run`. The WSL keepalive PID is required because WSL
otherwise idles out and gracefully stops Docker after about one minute.

If a service does not start, run Stop once, then launch the shortcut again.
For a deeper check:

```powershell
node scripts/local/verify-local-aspire.mjs --report "$env:LOCALAPPDATA\AspireLocal\verification.json"
```

## Storage recovery status

Local Storage currently contains 921 downloaded-and-hash-verified objects:
61 raw PDFs, 503 exact thumbnails, and 357 thumbnails regenerated at 200 DPI.

Forty metadata entries remain incomplete:

- `wave27-validation.pdf` is the unavailable source represented by
  `blueprint-raw-pdfs/94b89098-c4bf-4419-a154-e18d9d53f993/635d480e-a692-4500-ad1f-7b2e46ac39fa/raw.pdf`;
- 37 thumbnails depend on that unavailable source;
- two older thumbnail rows belong to a project whose database row has no
  `pdf_storage_path`.

Nothing was fabricated for those entries. If the hosted restriction later
lifts, open the Supabase dashboard for project `qtuehjqlcmfcascqjjhc`, go to
Storage > `blueprint-raw-pdfs`, and download the exact object path above. Then
regenerate the recovery manifest and rerun:

```powershell
python ..\backend\orchestrator\scripts\recover_local_storage.py `
  --manifest "$env:LOCALAPPDATA\AspireLocal\recovery-manifest.json" `
  --verification "$env:LOCALAPPDATA\AspireLocal\storage-verification.json"
```

## Reinstall the shortcut

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/local/Install-AspireShortcut.ps1
```
