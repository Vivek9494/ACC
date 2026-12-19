# @acc/api

NestJS backend for ACC.

## Google Places proxy

Location search for the Add Tournament form is proxied so the API key never ships to mobile:

| Endpoint | Purpose |
| -------- | ------- |
| `GET /places/autocomplete?q=&sessionToken=` | Autocomplete suggestions |
| `GET /places/details?placeId=&sessionToken=` | Formatted address + lat/lng |
| `GET /places/reverse?latitude=&longitude=` | Reverse geocode after map drag |

All require JWT auth. Rate limited via Redis (`PLACES_RATE_LIMIT` in `@acc/types`).

Set in `.env` (see `.env.example`):

```
GOOGLE_PLACES_KEY=your-server-key
```

Enable **Places API (New)** and **Geocoding API** on the key. Restrict by server IP in production.

If unset, `/places/*` returns `503 PLACES_UNAVAILABLE`.

## Run locally

```bash
pnpm dev:api   # from repo root
```

Apply migrations after pulling schema changes:

```bash
pnpm exec prisma migrate deploy
```

## One-off: backfill saved tournament type (Railway)

After `20261218090000_tournament_type_definition_id` is deployed, older APL Tennis tournaments have a null `tournamentTypeDefinitionId`. `scripts/backfill-tournament-type.ts` fills it only when exactly one Tennis type in the province has the same centre set; `NO MATCH` / `AMBIGUOUS` rows are left null (Edit falls back to matching by centres). Center-level rows are skipped. Safe to re-run.

From `apps/api`, with `DATABASE_URL` pointing at Railway (public proxy URL from the Railway Postgres → Connect tab, or `railway run`):

```bash
# 1. Migration first
DATABASE_URL='<railway url>' pnpm exec prisma migrate deploy
# 2. Dry run — review one line per tournament + the summary
DATABASE_URL='<railway url>' pnpm exec ts-node -r tsconfig-paths/register scripts/backfill-tournament-type.ts
# 3. Write the matches
DATABASE_URL='<railway url>' pnpm exec ts-node -r tsconfig-paths/register scripts/backfill-tournament-type.ts --apply
```

Or with the Railway CLI linked to the API service: `railway run pnpm exec ts-node -r tsconfig-paths/register scripts/backfill-tournament-type.ts [--apply]`. Re-run the dry run afterwards: matched should be 0.
