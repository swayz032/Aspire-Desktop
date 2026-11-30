#!/usr/bin/env bash
set -euo pipefail

DOCKER_REPOSITORY="https://download.docker.com/linux/ubuntu"
SUPABASE_RELEASE_API="https://api.github.com/repos/supabase/cli/releases/latest"
SUPABASE_ASSET_PATTERN='^supabase_[0-9.]+_linux_amd64[.]deb$'
DOCKER_PACKAGES=(
  docker-ce
  docker-ce-cli
  containerd.io
  docker-buildx-plugin
  docker-compose-plugin
)

if [[ ! -r /etc/os-release ]]; then
  echo "Ubuntu release metadata is unavailable" >&2
  exit 1
fi

# shellcheck disable=SC1091
source /etc/os-release
if [[ "${ID:-}" != "ubuntu" || "${VERSION_ID:-}" != 22.04* ]]; then
  echo "Aspire local requires Ubuntu 22.04; detected ${PRETTY_NAME:-unknown}" >&2
  exit 1
fi

PID_ONE="$(tr -d '\n' </proc/1/comm)"
if [[ "$PID_ONE" != "systemd" ]]; then
  echo "Aspire local requires systemd in WSL; detected PID 1 as $PID_ONE" >&2
  exit 1
fi

if [[ "${1:-}" == "--dry-run" ]]; then
  cat <<JSON
{"distribution":"Ubuntu","version":"${VERSION_ID}","systemd":true,"dockerRepository":"${DOCKER_REPOSITORY}","dockerPackages":["docker-ce","docker-ce-cli","containerd.io","docker-buildx-plugin","docker-compose-plugin"],"supabaseReleaseApi":"${SUPABASE_RELEASE_API}","supabaseAssetPattern":"${SUPABASE_ASSET_PATTERN}"}
JSON
  exit 0
fi

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run bootstrap-runtime.sh as root through wsl.exe -u root" >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y ca-certificates curl jq postgresql-client

install -m 0755 -d /etc/apt/keyrings
curl -fsSL "${DOCKER_REPOSITORY}/gpg" -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc

cat >/etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: ${DOCKER_REPOSITORY}
Suites: ${UBUNTU_CODENAME:-$VERSION_CODENAME}
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF

apt-get update
apt-get install -y "${DOCKER_PACKAGES[@]}"
systemctl enable --now docker

if id swayz032 >/dev/null 2>&1; then
  usermod -aG docker swayz032
fi

TEMP_DIR="$(mktemp -d)"
trap 'rm -rf -- "$TEMP_DIR"' EXIT
SUPABASE_URL="$({
  curl -fsSL -H 'Accept: application/vnd.github+json' "$SUPABASE_RELEASE_API"
} | jq -r --arg pattern "$SUPABASE_ASSET_PATTERN" '.assets[] | select(.name | test($pattern)) | .browser_download_url' | head -n 1)"

if [[ -z "$SUPABASE_URL" || "$SUPABASE_URL" == "null" ]]; then
  echo "The current Supabase CLI release does not contain a versioned Linux amd64 Debian package" >&2
  exit 1
fi

SUPABASE_PACKAGE="$TEMP_DIR/supabase.deb"
curl -fsSL "$SUPABASE_URL" -o "$SUPABASE_PACKAGE"
dpkg -i "$SUPABASE_PACKAGE"

docker --version
docker compose version
psql --version
supabase --version
