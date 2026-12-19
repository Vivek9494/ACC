# ACC — Atmiya Cricket Club App

ACC is a cricket tournament management application for the Atmiya Cricket Club
community in Canada. It supports leather-ball and tennis-ball tournaments across
multiple cities, with features (built in later phases) for ball-by-ball scoring,
registration, RBAC, scheduling, suspensions, and live match updates.

This repository is a **pnpm workspace monorepo**. This phase sets up the
workspace, shared tooling, and local infrastructure only — the NestJS and Expo
apps are placeholders that will be scaffolded in later prompts.

## Repository structure

```
ACC/
├── apps/
│   ├── api/         # NestJS backend (TypeScript) — placeholder
│   └── mobile/      # Expo React Native app (TypeScript) — placeholder
├── packages/
│   └── types/       # Shared TypeScript types used by api and mobile (@acc/types)
├── docs/            # Specification documents
├── docker/          # docker-compose for local Postgres and Redis
├── package.json     # Root scripts and shared dev dependencies
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── eslint.config.mjs
└── .prettierrc.json
```

## Prerequisites

- **Node.js 20+** — [nodejs.org](https://nodejs.org) (an LTS version is recommended)
- **pnpm** — install with `corepack enable` or `npm install -g pnpm`
- **Docker** (with Docker Compose) — for the local Postgres and Redis services
- **Expo Go** on your phone — install from the
  [App Store](https://apps.apple.com/app/expo-go/id982107779) or
  [Google Play](https://play.google.com/store/apps/details?id=host.exp.exponent)
  to run the mobile app on a physical device

## Quick start

```bash
# 1. Install all workspace dependencies
pnpm install

# 2. Start the local database services (Postgres + Redis)
pnpm db:up

# 3. Run the apps (placeholders for now)
pnpm dev:api
pnpm dev:mobile
```

## Start the local database

Postgres and Redis run via Docker Compose. Defaults are baked into the compose
file, so no `.env` is required to get started.

```bash
# Start in the background
pnpm db:up

# Tail logs
pnpm db:logs

# Stop the services
pnpm db:down
```

| Service  | Host port | In-container port | Default credentials                    |
| -------- | --------- | ----------------- | -------------------------------------- |
| Postgres | 5435      | 5432              | user `acc` / password `acc` / db `acc` |
| Redis    | 6380      | 6379              | (no auth)                              |

> The host ports default to **5435** (Postgres) and **6380** (Redis) to avoid
> clashing with other local instances commonly bound to 5432/6379. Override them
> via `docker/.env` if you'd prefer the standard ports.

To override the defaults, copy the example env file and edit it:

```bash
cp docker/.env.example docker/.env
```

## Run the api

The NestJS app is not scaffolded yet. The command is wired and will run the real
dev server once the app exists.

```bash
pnpm dev:api
# (placeholder until apps/api is scaffolded in a later phase)
```

## Run the mobile app

The Expo app is not scaffolded yet. Once it is, `pnpm dev:mobile` will start the
Expo dev server; scan the QR code with **Expo Go** on your phone to load the app.

```bash
pnpm dev:mobile
# (placeholder until apps/mobile is scaffolded in a later phase)
```

## Local practice environment (live scoring)

A throwaway scoring setup that never touches Railway. The API runs against the
local Docker Postgres (its own `acc_practice` database) and Redis db 1. Every
other setting (JWT secrets etc.) still comes from `apps/api/.env`.

```bash
pnpm dev:local                    # docker postgres+redis up, migrate deploy, API on :3001
pnpm seed:practice                # idempotent practice data (second terminal)
pnpm seed:practice --reset-match  # put the practice match back at ball 0
pnpm dev:mobile:local             # Expo against http://localhost:3001 (press w = web cockpit, i = iOS)
pnpm dev:broadcast                # Electron cockpit; loads the Expo web server on :8081
```

The seed creates a province and centre, a Leather (ACC) tournament, two teams of
12 players (ACC 3 and ACC 6), and accounts for an Admin, a Captain and a Scorer.
It also creates match `PRACTICE-1`: both Playing 11s are confirmed, ACC 3 has won
the toss and bats, the scorer is assigned, and innings 1 is open with no balls.
The seed prints the logins, the match URL and the password. The password is
local-only (`practice1` by default, or set `PRACTICE_PASSWORD`).

- Android emulator: `PRACTICE_API_URL=http://10.0.2.2:3001 pnpm dev:mobile:local`.
  A physical phone needs your LAN IP.
- Expo web takes `EXPO_PUBLIC_*` from `apps/mobile/.env` and ignores shell overrides.
  So `dev:mobile:local` moves `.env` to `.env.practice-backup`, writes a copy with
  only `EXPO_PUBLIC_API_URL` changed, clears the Metro cache, and restores the
  original when Expo exits. If Expo is killed hard (`kill -9`), the next run reuses
  the backup; otherwise restore it by hand with
  `mv apps/mobile/.env.practice-backup apps/mobile/.env`.
- Guard: the seed exits unless `DATABASE_URL` and `REDIS_URL` are on localhost and
  not Railway, and `NODE_ENV` is not `production`. Always run it via `pnpm seed:practice`.

## Shared tooling

- **TypeScript** — strict base config in `tsconfig.base.json`, extended per package
- **ESLint** — flat config in `eslint.config.mjs` (`pnpm lint`)
- **Prettier** — config in `.prettierrc.json` (`pnpm format`)
- **EditorConfig** — `.editorconfig` for consistent editor defaults

## Documentation

Specification and design documents live in [`/docs`](./docs):

- `docs/spec.docx` — consolidated application specification
- `docs/rbac.docx` — RBAC permission matrix
- `docs/designs/` — UI mockups
- `docs/cursor-prompts/` — phased build prompts

## Conventions

- Trunk-based development on `main`; feature branches named `feat/<short-description>`
- [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`)
- Shared types live only in `@acc/types` — no duplicate definitions across apps
