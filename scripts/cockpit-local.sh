#!/usr/bin/env bash
# Cockpit (Expo web) against the local practice API. Writes apps/cockpit/.env.local
# (git-ignored; Expo loads it over .env) and removes it on exit. Never touches .env.
set -euo pipefail
cd "$(dirname "$0")/../apps/cockpit"
API_URL="${PRACTICE_API_URL:-http://localhost:3001}"
MARKER='# written by scripts/cockpit-local.sh'

if [ -f .env.local ] && ! grep -qF "$MARKER" .env.local; then
  echo "apps/cockpit/.env.local exists and was not written by this script; refusing to overwrite it." >&2
  exit 1
fi
trap 'rm -f .env.local' EXIT
trap 'exit 130' INT TERM

printf '%s\nEXPO_PUBLIC_API_URL=%s\n' "$MARKER" "$API_URL" > .env.local
echo "apps/cockpit/.env.local points at ${API_URL} (removed on exit)."

pnpm dev --clear "$@"
