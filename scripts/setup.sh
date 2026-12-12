#!/usr/bin/env bash
# Prepare a fresh checkout so the backend and the app can run. Safe to re-run:
# it only installs what is missing or out of date. Used by the VS Code tasks.
#
#   scripts/setup.sh            backend + mobile
#   scripts/setup.sh backend    backend only (add --dev for the test/lint tools)
#   scripts/setup.sh mobile     mobile only
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PART="${1:-all}"
DEV="${2:-}"

setup_backend() {
  cd "$ROOT_DIR/backend"
  if [[ ! -x .venv/bin/python ]]; then
    echo "[backend] creating virtualenv"
    python3 -m venv .venv 2>/dev/null || { rm -rf .venv && python3 -m venv --without-pip .venv; } || {
      echo "python3 -m venv failed: on Debian/Ubuntu run 'sudo apt install python3-venv'" >&2
      exit 1
    }
  fi
  # A venv made without ensurepip has no pip: the system pip installs into it.
  # Use the venv's base interpreter, since python3 may be the (activated) venv.
  pip_install() {
    if [[ -x .venv/bin/pip ]]; then
      .venv/bin/pip install -q "$@"
    else
      local base
      base="$(sed -n 's/^home *= *//p' .venv/pyvenv.cfg)/python3"
      [[ -x "$base" ]] || base=/usr/bin/python3
      "$base" -m pip --python .venv/bin/python install -q "$@"
    fi
  }
  if [[ ! -f .venv/.deps-installed || requirements.txt -nt .venv/.deps-installed ]]; then
    echo "[backend] installing dependencies"
    pip_install -r requirements.txt
    touch .venv/.deps-installed
  fi
  if [[ "$DEV" == "--dev" ]] && [[ ! -f .venv/.dev-deps-installed || requirements-dev.txt -nt .venv/.dev-deps-installed ]]; then
    echo "[backend] installing dev dependencies"
    pip_install -r requirements-dev.txt
    touch .venv/.dev-deps-installed
  fi
  if [[ ! -f .env ]]; then
    cp .env.example .env
    echo "[backend] created backend/.env from .env.example: set DISCOGS_TOKEN, APP_PASSCODE and SECRET_KEY there"
  fi
}

setup_mobile() {
  cd "$ROOT_DIR/mobile"
  if [[ ! -d node_modules || package-lock.json -nt node_modules ]]; then
    echo "[mobile] installing dependencies"
    npm ci --no-audit --no-fund
  fi
}

case "$PART" in
  all) setup_backend; setup_mobile ;;
  backend) setup_backend ;;
  mobile) setup_mobile ;;
  *) echo "usage: $0 [all|backend|mobile] [--dev]" >&2; exit 1 ;;
esac
echo "[setup] ready"
