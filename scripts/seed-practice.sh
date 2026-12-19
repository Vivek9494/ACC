#!/usr/bin/env bash
# Idempotent practice seed on the local DB. Pass --reset-match to put PRACTICE-1 back at ball 0.
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/practice-env.sh
practice_db_up
pnpm --filter @acc/types build
cd apps/api
exec npx ts-node prisma/seeds/practice.seed.ts "$@"
