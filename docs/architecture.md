---
title: 'Architecture'
---

# Architecture

```
                 ┌─────────── browser ───────────┐
                 │  window.__BARAKAH_CONFIG__    │
                 └───────┬───────────────┬───────┘
                         │ /             │ /api/*
                  ┌──────▼───────────────▼──────┐
                  │        Caddy (TLS)          │   servers / self-host only
                  └──────┬───────────────┬──────┘
                         │               │
              ┌──────────▼───┐     ┌─────▼──────────┐      ┌────────────┐
              │ apps/web     │────▶│ apps/api       │─────▶│ PostgreSQL │
              │ Next.js      │ API_│ NestJS + Prisma│      └────────────┘
              │ (standalone) │ INTERNAL_URL      │              ▲
              └──────────────┘     └────────────────┘      migrate (one-shot)
```

## Repository

| Path                                          | What                                                                                      |
| --------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `apps/web`                                    | Next.js (App Router), standalone output. Reads config at request time.                    |
| `apps/api`                                    | NestJS (ESM), Prisma 7 with the `pg` driver adapter. The only database owner.             |
| `packages/shared`                             | Zod schemas and types shared by web and API (env parsing, health contract).               |
| `packages/ui`                                 | Shared look for the web apps: design tokens, themes, fonts, components and i18n.          |
| `packages/eslint-config`, `packages/tsconfig` | Shared lint and TypeScript settings.                                                      |
| `scripts/`                                    | Cross-platform Node scripts: `setup`, targeted checks, worktree cleanup, release helpers. |
| `deploy/`                                     | Compose files (dev, self-host, server), Caddyfile, server scripts.                        |
| `docs/`                                       | This documentation, runbooks and ADRs.                                                    |

Tooling: pnpm workspaces + Turborepo (cached `lint`, `typecheck`, `test`, `build`), Vitest everywhere, ESLint + Prettier, lefthook pre-commit.

## Key rules

- **Only the API touches the database.** Access rules, migrations and e2e tests live in one place.
- **Config is validated at startup** (`parseEnv` in `packages/shared`); apps refuse to start with bad config.
- **Build once, promote.** Images contain no environment values; staging's image ships to production unchanged ([ADR 0008](adr/0008-build-once-promote.md)).
- **Roll forward only** with expand/contract migrations ([database.md](database.md)).

## Data model

| Table              | What                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------- |
| `user`, `session`  | An account with its display name, language and timezone, and its sign-ins.                    |
| `household`        | A family that budgets together. It has one owner.                                             |
| `household_member` | Who belongs to a household, as `PARTNER` (reads and writes) or `VIEWER` (reads only).         |
| `household_invite` | A link that lets one person join a household. It works once, for 7 days.                      |
| `ledger`           | One set of books: `PERSONAL` (belongs to one user) or `HOUSEHOLD` (belongs to one household). |

- Everyone has exactly one personal ledger, created at their first sign-in. A household has one ledger.
- The database enforces that a ledger's kind matches its owner, and that a user is a partner in at most one household. They can view any number of others.
- A personal ledger is visible to its owner only, never to the household.
- Routes under `/ledgers/:ledgerId` go through `LedgerAccessGuard`: someone without access gets 404, a viewer who tries to write gets 403 (`@LedgerWrite()`).

## Health

`GET /api/health` → `{ status: "ok", version, env, db: "up" | "down" }` (HTTP 503 when the database is down). Deploys wait until it reports the new version.

Decisions and their alternatives: [docs/adr](adr/README.md).
