#!/usr/bin/env bash
# API on :3001 against local Docker Postgres + Redis, migrations applied first.
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/practice-env.sh
practice_db_up
exec pnpm --filter @acc/api dev
