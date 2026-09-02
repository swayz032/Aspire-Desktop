#!/usr/bin/env bash
set -euo pipefail

LOCAL_USER="${ASPIRE_LOCAL_USER:-swayz032}"
LOCAL_HOME="$(getent passwd "$LOCAL_USER" | cut -d: -f6)"
PROJECT_DIRECTORY="${LOCAL_HOME}/aspire-local"
CONFIG_PATH="${PROJECT_DIRECTORY}/supabase/config.toml"
STATUS_FILE="/mnt/c/Users/tonio/AppData/Local/AspireLocal/runtime/supabase.env"
PROJECT_ID="aspire-local"

if [[ -z "$LOCAL_HOME" ]]; then
  echo "WSL user $LOCAL_USER does not exist" >&2
  exit 1
fi

if [[ "${1:-}" == "--dry-run" ]]; then
  cat <<JSON
{"projectId":"${PROJECT_ID}","projectDirectory":"${PROJECT_DIRECTORY}","migrationsEnabled":false,"seedEnabled":false,"apiUrl":"http://127.0.0.1:54321","databaseUrl":"postgresql://postgres:postgres@127.0.0.1:54322/postgres","studioUrl":"http://127.0.0.1:54323","statusFile":"${STATUS_FILE}"}
JSON
  exit 0
fi

for command_name in docker supabase python3; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "Required command is missing in WSL: $command_name" >&2
    exit 1
  fi
done

if ! docker info >/dev/null 2>&1; then
  echo "Docker Engine is not available to WSL user $LOCAL_USER" >&2
  exit 1
fi

mkdir -p "$PROJECT_DIRECTORY"
if [[ ! -f "$CONFIG_PATH" ]]; then
  supabase init --workdir "$PROJECT_DIRECTORY" --force
fi

python3 - "$CONFIG_PATH" <<'PY'
from __future__ import annotations

import re
import sys
from pathlib import Path

config_path = Path(sys.argv[1])
text = config_path.read_text(encoding="utf-8")


def replace_top_level(key: str, value: str) -> None:
    global text
    pattern = rf"(?m)^{re.escape(key)}\s*=.*$"
    if not re.search(pattern, text):
        raise RuntimeError(f"Missing top-level Supabase setting: {key}")
    text = re.sub(pattern, f"{key} = {value}", text, count=1)


def replace_section_key(section: str, key: str, value: str) -> None:
    global text
    section_pattern = rf"(?ms)(^\[{re.escape(section)}\]\s*$)(.*?)(?=^\[|\Z)"
    match = re.search(section_pattern, text)
    if not match:
        raise RuntimeError(f"Missing Supabase config section: [{section}]")
    body = match.group(2)
    key_pattern = rf"(?m)^{re.escape(key)}\s*=.*$"
    if not re.search(key_pattern, body):
        raise RuntimeError(f"Missing Supabase setting: [{section}] {key}")
    updated_body = re.sub(key_pattern, f"{key} = {value}", body, count=1)
    text = text[: match.start(2)] + updated_body + text[match.end(2) :]


replace_top_level("project_id", '"aspire-local"')
replace_section_key("db", "major_version", "17")
replace_section_key("db.migrations", "enabled", "false")
replace_section_key("db.seed", "enabled", "false")
replace_section_key("auth", "site_url", '"http://localhost:5000"')
replace_section_key(
    "auth",
    "additional_redirect_urls",
    '["http://localhost:5000", "http://localhost:5000/login"]',
)

config_path.write_text(text, encoding="utf-8")
PY

supabase start \
  --workdir "$PROJECT_DIRECTORY" \
  --exclude imgproxy,logflare,vector,edge-runtime \
  --yes >/dev/null

STATUS_DIRECTORY="$(dirname "$STATUS_FILE")"
mkdir -p "$STATUS_DIRECTORY"
umask 077
TEMP_STATUS="${STATUS_FILE}.tmp"
supabase status --workdir "$PROJECT_DIRECTORY" -o env >"$TEMP_STATUS"
chmod 600 "$TEMP_STATUS"
mv "$TEMP_STATUS" "$STATUS_FILE"

echo "Aspire local Supabase is running"
echo "API: http://127.0.0.1:54321"
echo "Studio: http://127.0.0.1:54323"
