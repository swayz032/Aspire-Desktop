#!/usr/bin/env bash
set -euo pipefail

WINDOWS_LOCAL_ROOT="/mnt/c/Users/tonio/AppData/Local/AspireLocal"
DESKTOP_ENV="/mnt/c/Users/tonio/Projects/myapp/Aspire-desktop/.env.local"
SUPABASE_STATUS="$WINDOWS_LOCAL_ROOT/runtime/supabase.env"
SUPABASE_WORKDIR="/home/swayz032/aspire-local"

if [[ "${1:-}" == "--dry-run" ]]; then
  python3 - <<'PY'
import json
print(json.dumps({
    "sourceReadOnly": True,
    "dumps": ["roles.sql", "schema.sql", "data.sql"],
    "dataFormat": "copy",
    "restoreOnErrorStop": True,
    "verificationFile": "database-verification.json",
    "preservesPriorBackups": True,
    "excludedPlatformTables": ["storage.buckets_vectors", "storage.vector_indexes"],
}))
PY
  exit 0
fi

for command in python3 psql supabase jq; do
  command -v "$command" >/dev/null 2>&1 || {
    echo "Required command is unavailable: $command" >&2
    exit 1
  }
done

[[ -f "$DESKTOP_ENV" ]] || { echo "Desktop environment file is missing" >&2; exit 1; }
[[ -f "$SUPABASE_STATUS" ]] || { echo "Local Supabase status file is missing" >&2; exit 1; }

read_env_value() {
  local file_path="$1"
  local key="$2"
  python3 - "$file_path" "$key" <<'PY'
import pathlib
import sys

path = pathlib.Path(sys.argv[1])
key = sys.argv[2]
for raw_line in path.read_text(encoding="utf-8-sig").splitlines():
    line = raw_line.strip()
    if not line or line.startswith("#") or "=" not in line:
        continue
    name, value = line.split("=", 1)
    if name.strip() != key:
        continue
    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
        value = value[1:-1]
    print(value, end="")
    raise SystemExit(0)
raise SystemExit(2)
PY
}

SOURCE_DB_URL="$(read_env_value "$DESKTOP_ENV" DATABASE_URL)"
LOCAL_DB_URL="$(read_env_value "$SUPABASE_STATUS" DB_URL)"
[[ -n "$SOURCE_DB_URL" && -n "$LOCAL_DB_URL" ]] || {
  echo "A required database connection is empty" >&2
  exit 1
}

readonly_check="$(psql "$SOURCE_DB_URL" -X -v ON_ERROR_STOP=1 -Atqc \
  'SET default_transaction_read_only = on; BEGIN READ ONLY; SHOW transaction_read_only; ROLLBACK;')"
[[ "$readonly_check" == "on" ]] || {
  echo "Source read-only guard could not be established" >&2
  exit 1
}

timestamp="$(date -u +'%Y%m%dT%H%M%SZ')"
backup_dir="$WINDOWS_LOCAL_ROOT/backups/$timestamp"
if [[ -e "$backup_dir" ]]; then
  backup_dir="${backup_dir}-$$"
fi
mkdir -p "$backup_dir"
chmod 700 "$WINDOWS_LOCAL_ROOT" "$WINDOWS_LOCAL_ROOT/backups" "$backup_dir" 2>/dev/null || true

echo "Creating read-only hosted database backup..."
PGOPTIONS='-c default_transaction_read_only=on' \
  supabase db dump --db-url "$SOURCE_DB_URL" --file "$backup_dir/roles.sql" --role-only
PGOPTIONS='-c default_transaction_read_only=on' \
  supabase db dump --db-url "$SOURCE_DB_URL" --file "$backup_dir/schema.sql"
PGOPTIONS='-c default_transaction_read_only=on' \
  supabase db dump --db-url "$SOURCE_DB_URL" --file "$backup_dir/data.sql" \
    --data-only --use-copy --exclude 'storage.buckets_vectors,storage.vector_indexes'
chmod 600 "$backup_dir"/*.sql 2>/dev/null || true

echo "Restoring database into the isolated local Supabase stack..."
psql "$LOCAL_DB_URL" -X -v ON_ERROR_STOP=1 --single-transaction -f "$backup_dir/roles.sql"
psql "$LOCAL_DB_URL" -X -v ON_ERROR_STOP=1 --single-transaction -f "$backup_dir/schema.sql"
psql "$LOCAL_DB_URL" -X -v ON_ERROR_STOP=1 --single-transaction -f "$backup_dir/data.sql"

collect_metrics() {
  local connection_url="$1"
  PGOPTIONS='-c default_transaction_read_only=on' psql "$connection_url" -X -v ON_ERROR_STOP=1 -Atqc "
    SELECT json_build_object(
      'publicTables', (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'),
      'authUsers', (SELECT count(*) FROM auth.users),
      'storageObjects', (SELECT count(*) FROM storage.objects),
      'rawPdfObjects', (SELECT count(*) FROM storage.objects WHERE bucket_id = 'blueprint-raw-pdfs'),
      'thumbnailObjects', (SELECT count(*) FROM storage.objects WHERE bucket_id = 'blueprint-thumbnails'),
      'blueprintProjects', (SELECT count(*) FROM public.blueprint_projects),
      'blueprintSheets', (SELECT count(*) FROM public.blueprint_sheets)
    )::text;
  "
}

source_metrics="$(collect_metrics "$SOURCE_DB_URL")"
destination_metrics="$(collect_metrics "$LOCAL_DB_URL")"
verification_file="$backup_dir/database-verification.json"
jq -n \
  --arg generatedAt "$(date -u +'%Y-%m-%dT%H:%M:%SZ')" \
  --arg backupDirectory "$backup_dir" \
  --argjson source "$source_metrics" \
  --argjson destination "$destination_metrics" \
  '{
    generatedAt: $generatedAt,
    backupDirectory: $backupDirectory,
    source: $source,
    destination: $destination,
    matches: ($source == $destination)
  }' > "$verification_file"
chmod 600 "$verification_file" 2>/dev/null || true
cp "$verification_file" "$WINDOWS_LOCAL_ROOT/database-verification.json"
chmod 600 "$WINDOWS_LOCAL_ROOT/database-verification.json" 2>/dev/null || true

if ! jq -e '.matches == true' "$verification_file" >/dev/null; then
  echo "Database restore completed, but verification counts differ; see database-verification.json" >&2
  exit 1
fi

echo "Database migration verified"
echo "Backup: $backup_dir"
echo "Verification: $WINDOWS_LOCAL_ROOT/database-verification.json"
