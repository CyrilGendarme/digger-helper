#!/usr/bin/env bash
# Prepare a fresh checkout so the app can run. Safe to re-run: it only installs
# what is missing or out of date. Used by the VS Code launch configurations.
#
#   scripts/setup.sh
#
# Development keys: mobile/.env (git-ignored) gets DISCOGS_TOKEN and
# YOUTUBE_API_KEY from the root .env when it has none of its own.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# Value of KEY in an env file ('' if missing or empty).
env_value() {
  [[ -f "$2" ]] || return 0
  sed -n "s/^$1=//p" "$2" | tail -n 1 | sed 's/[[:space:]]*#.*$//; s/^["'"'"']//; s/["'"'"']$//'
}

# Set KEY in an env file, replacing a line or appending one.
set_env_value() {
  if grep -q "^$1=" "$3"; then
    local tmp; tmp=$(mktemp)
    awk -v k="$1" -v v="$2" 'index($0, k "=") == 1 { print k "=" v; next } { print }' "$3" > "$tmp" && mv "$tmp" "$3"
  else
    printf '%s=%s\n' "$1" "$2" >> "$3"
  fi
}

# Submodules: the ads package (@mps/mobile-ads, multiplatform-payment-systems)
# and the store rules (mobile-app-multiplatform-compliance).
if [[ ! -f "$ROOT_DIR/mobile/vendor/multiplatform-payment-systems/packages/mobile-ads/package.json" \
   || ! -f "$ROOT_DIR/mobile/vendor/mobile-app-multiplatform-compliance/package.json" ]]; then
  echo "[setup] fetching the submodules"
  git -C "$ROOT_DIR" submodule update --init
fi

cd "$ROOT_DIR/mobile"
if [[ ! -d node_modules || package-lock.json -nt node_modules ]]; then
  echo "[setup] installing dependencies"
  npm ci --no-audit --no-fund
fi

[[ -f .env ]] || { cp .env.example .env; echo "[setup] created mobile/.env"; }
for pair in EXPO_PUBLIC_DISCOGS_TOKEN:DISCOGS_TOKEN EXPO_PUBLIC_YOUTUBE_API_KEY:YOUTUBE_API_KEY; do
  app_key=${pair%%:*}; root_key=${pair##*:}
  [[ -z "$(env_value "$app_key" .env)" ]] || continue
  value=$(env_value "$root_key" ../.env)
  if [[ -n "$value" ]]; then
    set_env_value "$app_key" "$value" .env
    echo "[setup] $app_key copied from .env (development only)"
  fi
done
echo "[setup] ready"
