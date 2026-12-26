---
title: 'Architecture'
---

# Architecture

```mermaid
flowchart LR
  browser[Browser]
  caddy[Caddy TLS]
  site[apps/site public site host]
  web[apps/web app host]
  docs[apps/docs docs host]
  api[apps/api NestJS]
  db[(PostgreSQL)]
  browser --> caddy
  caddy --> site
  caddy -->|app host / non-api| web
  caddy -->|app host /api/*| api
  caddy --> docs
  site -->|API_INTERNAL_URL| api
  web -->|API_INTERNAL_URL| api
  api --> db
```

## Repository

Server Caddy routes the site, app/API and documentation hosts to `apps/site`, `apps/web` + `apps/api`, and `apps/docs`. Self-host Caddy keeps the existing single domain and serves only the app/API.

| Path                                          | What                                                                                      |
| --------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `apps/web`                                    | Next.js (App Router), standalone output. Reads config at request time.                    |
| `apps/site`                                   | Next.js landing site on the public site host.                                             |
| `apps/docs`                                   | Fumadocs app reading published Markdown from `docs/`.                                     |
| `apps/api`                                    | NestJS (ESM), Prisma 7 with the `pg` driver adapter. The only database owner.             |
| `packages/shared`                             | Zod schemas and types shared by web and API (env parsing, health contract).               |
| `packages/ui`                                 | Shared look for the web apps: design tokens, themes, fonts, components and i18n.          |
| `packages/eslint-config`, `packages/tsconfig` | Shared lint and TypeScript settings.                                                      |
| `scripts/`                                    | Cross-platform Node scripts: `setup`, targeted checks, worktree cleanup, release helpers. |
| `deploy/`                                     | Compose files (dev, self-host, server), Caddyfiles, server scripts.                       |
| `docs/`                                       | This documentation, runbooks and ADRs.                                                    |

Tooling: pnpm workspaces + Turborepo (cached `lint`, `typecheck`, `test`, `build`), Vitest everywhere, ESLint + Prettier, lefthook pre-commit.

## Web app offline and PWA

The web app registers one root-scoped worker, `/sw.js`, in production. Next rewrites that URL to
`/_next/static/sw.js`; `apps/web/scripts/build-sw.mjs` writes the generated worker to
`apps/web/.next/static/sw.js`, and the web image copies `.next/static` into
`/app/apps/web/.next/static`. The `/sw.js` response uses `Cache-Control: no-cache`, so browsers can
check for a new worker. Development does not register it. The worker calls `skipWaiting()` during
install and `clients.claim()` during activation, then removes caches belonging to older builds.

Cache names contain the Next build ID: `barakah-static-<buildId>` and `barakah-pages-<buildId>`.
Installation precaches the public `/offline` shell and files present under `.next/static` (excluding
the generated `sw.js` itself). Runtime strategies are:

| Request                             | Strategy                                                                                                                                                                       |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| App navigations                     | Network first; successful, non-redirected 200 pages are cached only after session verification. On a network failure, a verified page may be served with its cached timestamp. |
| `/_next/static/*`                   | Cache first; missing chunks fall back to the network.                                                                                                                          |
| Same-origin icons, fonts and images | Stale while revalidating.                                                                                                                                                      |
| Everything else                     | Network only.                                                                                                                                                                  |

The worker never caches non-GET requests, other origins, `/api/*`, `/pwa/session`, `/auth/*`,
`/invite/*`, `/signin`, `/login`, Next.js RSC requests (`?_rsc=...`) or unlisted request types.
Successful static responses must be HTTP 200 and not redirected.

Before private page caching is enabled, the worker calls `/pwa/session` with same-origin credentials
and `cache: 'no-store'`; it requires HTTP 204 and clears old page caches before enabling the
verified session. Sign-out sends `clear-caches` and waits for deletion acknowledgement. Navigating
to sign-in or receiving a redirect to sign-in also invalidates page caches. Cache writes and reads
recheck the session and cache epoch around asynchronous work so a sign-out cannot expose a page read
that was already in flight.

Private cached pages are available only while the current worker instance has verified the
session. After an offline worker restart, the worker cannot verify the session, so it blocks private
cached pages and returns the precached public `/offline` shell instead. Offline writes are not
queued. The timestamp indicator is rendered by the client after hydration from a worker message;
the worker does not rewrite cached HTML.

For a faulty deployed worker, use the standalone worker and deployment steps in
[the PWA worker recovery runbook](runbooks/pwa-worker-recovery.md). Replacing `public/sw.js` in a
running deployment is insufficient because production serves the generated
`apps/web/.next/static/sw.js` through the `/sw.js` rewrite.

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
