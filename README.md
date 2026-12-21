# ACC — Atmiya Cricket Club App

ACC is a cricket tournament management application for the Atmiya Cricket Club
community in Canada: leather-ball (ACC) and tennis-ball (APL, Center-level)
tournaments across cities, registration, RBAC, scheduling, ball-by-ball scoring
and live match updates.

This repository is a **pnpm workspace monorepo**.

## Repository structure

```
ACC/
├── apps/
│   ├── api/                # NestJS + Prisma backend (Railway)
│   ├── mobile/             # Expo app for iOS / Android (EAS)
│   ├── cockpit/            # Expo web scoring cockpit (Netlify: asc-cockpit)
│   ├── web-admin/          # Vite web admin for Admin / Club Manager (Netlify: acc-admin)
│   ├── scoring-overlay/    # Vite OBS overlay strip (Netlify: acc-overlay)
│   └── broadcast-desktop/  # ASC Broadcast: Electron shell that loads the cockpit + drives OBS
├── packages/               # shared code (see "Shared packages")
├── docs/                   # specs, designs, cockpit-split/MAP.md
├── docker/                 # docker-compose for local Postgres and Redis
└── scripts/                # local practice environment helpers
```

## Prerequisites

- **Node.js 22.13+** and **pnpm** (`corepack enable`; version pinned in `package.json`)
- **Docker** (with Docker Compose) for local Postgres and Redis
- **Xcode** (iOS simulator) and/or **Android Studio** (emulator) for the mobile app

```bash
pnpm install
pnpm db:up          # Postgres :5435, Redis :6380
```

## Shared packages

| Package | What it is for | Used by |
|---|---|---|
| `@acc/types` | Shared TypeScript types, enums, constants and DTOs (the only place they are defined) | api, mobile, cockpit, web-admin, overlay |
| `@acc/theme` | ASC design tokens, the shared Tailwind preset and `tokens.css` | mobile, cockpit, web-admin |
| `@acc/api-client` | API client: fetch, session/token storage keys, live Socket.IO, scoring helpers | mobile, cockpit, web-admin |
| `@acc/scoring` | Live-scoring brain: `useLiveScoring`, reducer, prompts, write helpers (no React Native) | mobile, cockpit |
| `@acc/ui` | React Native UI primitives (`Text`, `Button`, `TextInput`, …), shipped as source | mobile, cockpit |
| `@acc/scoring-ui` | Scoring dialogs with a sheet (mobile) and modal (cockpit) presentation, shipped as source | mobile, cockpit |

`types`, `theme`, `api-client` and `scoring` build to `dist/` (git-ignored); the app
`dev` scripts and the Netlify/EAS builds build them first. `ui` and `scoring-ui` are
read from source, so each app's Tailwind `content` must include their `src`.

## Apps

Run everything from the repo root.

### API (`apps/api`)

```bash
pnpm dev:api                          # NestJS on :3001 (reads apps/api/.env)
pnpm --filter @acc/api test
pnpm --filter @acc/api typecheck
```

Deploy: Railway builds the root `Dockerfile` on push to `main` (`railway.toml`; only
API/`packages/types` paths trigger a build). The container runs `prisma migrate deploy`
then starts the server. Production CORS is the comma-separated `CORS_ORIGINS` variable.

### Mobile (`apps/mobile`, iOS + Android)

```bash
pnpm dev:mobile                       # builds shared packages, then Expo (press i / a)
pnpm test:mobile
pnpm typecheck:mobile
```

Build and ship with EAS (`apps/mobile/eas.json`; profiles `development`, `preview`,
`production`, each on the matching update channel):

```bash
cd apps/mobile
npx eas build --profile production --platform all
npx eas update --channel production   # OTA JS update
```

The mobile app is native-only; it is not deployed as a website.

### Scoring cockpit (`apps/cockpit`, Expo web)

```bash
pnpm dev:cockpit                      # :8086 against apps/cockpit/.env
pnpm test:cockpit
pnpm --filter @acc/cockpit typecheck
```

Deploy: the Netlify site `asc-cockpit` builds from `apps/cockpit` (config in
`apps/cockpit/netlify.toml`) on every push to `main`. `/` is the ASC Broadcast download
page; the cockpit is at `/login`. Its origin must be in the API's `CORS_ORIGINS`.

### ASC Broadcast desktop (`apps/broadcast-desktop`, Electron)

```bash
pnpm dev:broadcast                    # loads http://localhost:8086
ASC_COCKPIT_URL=https://asc-cockpit.netlify.app pnpm dev:broadcast   # against production
```

Release: push a `broadcast-v*` tag; the GitHub workflow builds the macOS `.dmg` and
Windows `.exe` and attaches them to the release the download page links to. See
`apps/broadcast-desktop/README.md`.

### Web admin (`apps/web-admin`, Vite)

```bash
pnpm dev:web-admin
pnpm --filter @acc/web-admin test
pnpm --filter @acc/web-admin typecheck
```

Deploy: Netlify site `acc-admin` (`apps/web-admin/netlify.toml`), on push to `main`.

### OBS overlay (`apps/scoring-overlay`, Vite)

```bash
pnpm dev:overlay                      # :5178
```

Deploy: Netlify site `acc-overlay` (`apps/scoring-overlay/netlify.toml`), on push to `main`.

### Everything at once

```bash
pnpm test         # every package with a test script
pnpm typecheck
pnpm lint         # known existing errors; the count must not rise
```

## Local database

```bash
pnpm db:up        # start in the background
pnpm db:logs      # tail logs
pnpm db:down      # stop
```

| Service  | Host port | In-container port | Default credentials                    |
| -------- | --------- | ----------------- | -------------------------------------- |
| Postgres | 5435      | 5432              | user `acc` / password `acc` / db `acc` |
| Redis    | 6380      | 6379              | (no auth)                              |

Override the ports via `docker/.env` (`cp docker/.env.example docker/.env`).

## Local practice environment (live scoring)

A throwaway scoring setup that never touches Railway. The API runs against the
local Docker Postgres (its own `acc_practice` database) and Redis db 1. Every
other setting (JWT secrets etc.) still comes from `apps/api/.env`.

```bash
pnpm dev:local                    # docker postgres+redis up, migrate deploy, API on :3001
pnpm seed:practice                # idempotent practice data (second terminal)
pnpm seed:practice --reset-match  # put the practice match back at ball 0
pnpm dev:mobile:local             # Expo (iOS/Android simulators) against http://localhost:3001
pnpm dev:cockpit:local            # cockpit on :8086 against http://localhost:3001
pnpm dev:broadcast                # Electron; loads the cockpit on :8086
```

The seed creates a province and centre, a Leather (ACC) tournament, two teams of
12 players (ACC 3 and ACC 6), and accounts for an Admin, a Captain and a Scorer.
It also creates match `PRACTICE-1`: both Playing 11s are confirmed, ACC 3 has won
the toss and bats, the scorer is assigned, and innings 1 is open with no balls.
The seed prints the logins, the match URL and the password. The password is
local-only (`practice1` by default, or set `PRACTICE_PASSWORD`).

- Android emulator: `PRACTICE_API_URL=http://10.0.2.2:3001 pnpm dev:mobile:local`.
  A physical phone needs your LAN IP.
- Expo takes `EXPO_PUBLIC_*` from `apps/mobile/.env` and ignores shell overrides.
  So `dev:mobile:local` moves `.env` to `.env.practice-backup`, writes a copy with
  only `EXPO_PUBLIC_API_URL` changed, clears the Metro cache, and restores the
  original when Expo exits. If Expo is killed hard (`kill -9`), the next run reuses
  the backup; otherwise restore it by hand with
  `mv apps/mobile/.env.practice-backup apps/mobile/.env`.
- `dev:cockpit:local` writes a marked `apps/cockpit/.env.local` and removes it on exit.
- Guard: the seed exits unless `DATABASE_URL` and `REDIS_URL` are on localhost and
  not Railway, and `NODE_ENV` is not `production`. Always run it via `pnpm seed:practice`.

## Shared tooling

- **TypeScript** — strict base config in `tsconfig.base.json`, extended per package
- **ESLint** — flat config in `eslint.config.mjs` (`pnpm lint`)
- **Prettier** — config in `.prettierrc.json` (`pnpm format`)
- **EditorConfig** — `.editorconfig` for consistent editor defaults

## Documentation

Specification and design documents live in [`/docs`](./docs):

- `docs/specs.md` / `docs/specs.docx` — consolidated application specification
- `docs/rbac-matrix.md` — RBAC permission matrix
- `docs/open-decisions.md` — decisions still open
- `docs/designs/` — UI mockups
- `docs/cockpit-split/MAP.md` — how the cockpit was split out of the mobile app (Steps 0–2)

## Conventions

- Trunk-based development on `main`; feature branches named `feat/<short-description>`
- [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`)
- Shared types live only in `@acc/types` — no duplicate definitions across apps
