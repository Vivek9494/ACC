# Sourced by dev-local.sh / seed-practice.sh. Points the API at the local Docker
# Postgres (separate acc_practice database) and Redis (db 1) — never Railway.
# Process env wins over apps/api/.env for both Nest ConfigModule and the Prisma CLI.
# Same compose project as `pnpm --filter @acc/api db:up` (docker/), not the root compose.yaml.
if [ -f docker/.env ]; then
  set -a
  . docker/.env
  set +a
fi
PRACTICE_PG_USER="${POSTGRES_USER:-acc}"
PRACTICE_DB=acc_practice
export DATABASE_URL="postgresql://${PRACTICE_PG_USER}:${POSTGRES_PASSWORD:-acc}@localhost:${POSTGRES_PORT:-5435}/${PRACTICE_DB}"
export REDIS_URL="redis://localhost:${REDIS_PORT:-6380}/1"
export NODE_ENV=development

practice_db_up() {
  docker compose -f docker/docker-compose.yml up -d --wait postgres redis
  if ! docker compose -f docker/docker-compose.yml exec -T postgres psql -U "$PRACTICE_PG_USER" -d postgres -tAc \
    "SELECT 1 FROM pg_database WHERE datname = '${PRACTICE_DB}'" | grep -q 1; then
    docker compose -f docker/docker-compose.yml exec -T postgres createdb -U "$PRACTICE_PG_USER" "$PRACTICE_DB"
  fi
  pnpm --filter @acc/api exec prisma migrate deploy
}
