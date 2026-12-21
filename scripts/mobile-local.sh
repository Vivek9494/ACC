#!/usr/bin/env bash
# Expo (iOS/Android simulators) against the local practice API. Expo reads EXPO_PUBLIC_* from
# apps/mobile/.env regardless of shell overrides, so .env is swapped for a local copy and restored on exit.
set -euo pipefail
cd "$(dirname "$0")/../apps/mobile"
API_URL="${PRACTICE_API_URL:-http://localhost:3001}"
BACKUP=.env.practice-backup

# A leftover backup (e.g. after kill -9) is the real .env; never overwrite it.
if [ ! -f "$BACKUP" ] && [ -f .env ]; then
  mv .env "$BACKUP"
fi
HAD_ENV=0
[ -f "$BACKUP" ] && HAD_ENV=1
# Runs once (EXIT only; signals just exit). Without a backup it only removes the .env it wrote.
restore() {
  if [ -f "$BACKUP" ]; then
    mv "$BACKUP" .env
  elif [ "$HAD_ENV" = 0 ]; then
    rm -f .env
  fi
}
trap restore EXIT
trap 'exit 130' INT TERM

{
  if [ -f "$BACKUP" ]; then grep -v '^EXPO_PUBLIC_API_URL=' "$BACKUP" || true; fi
  echo "EXPO_PUBLIC_API_URL=${API_URL}"
} > .env
echo "apps/mobile/.env temporarily points at ${API_URL} (restored on exit)."

pnpm dev --clear "$@"
