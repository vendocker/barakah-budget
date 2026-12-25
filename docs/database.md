---
title: 'Database'
---

# Database

PostgreSQL 17 with Prisma. **Only the API (`apps/api`) talks to the database**; the web app goes through the API.

## Files

```
apps/api/prisma/
  schema.prisma          the data model
  migrations/            SQL migrations, committed
  seed/base.ts           data every environment needs (safe to run repeatedly)
  seed/demo.ts           sample data — development/staging only
apps/api/prisma.config.ts
```

## Changing the schema

1. Edit `schema.prisma`.
2. `pnpm db:migrate` — Prisma asks for a name and writes `migrations/<timestamp>_<name>/migration.sql`.
3. Commit the schema **and** the migration in the same PR.

CI fails the PR if the schema and the committed migrations don't match (`db:check-drift`).

## How migrations reach servers

A one-shot `migrate` container (same image as the API) runs `prisma migrate deploy` and then the base seed, **before** the API starts. If it fails, the previous API keeps running. Self-hosters get the same behaviour from `compose.selfhost.yml`.

## Roll forward only: expand / contract

Prisma does not generate down-migrations. Instead, every release must keep working with the previous app version, so rolling back the app image is always safe:

| Change              | Release 1 (expand)                       | Release 2+ (contract)           |
| ------------------- | ---------------------------------------- | ------------------------------- |
| Rename column       | add new column, write both, backfill     | read new column; later drop old |
| Drop column         | stop using it in code                    | drop it                         |
| Change type         | add new column with new type, backfill   | switch reads; later drop old    |
| Add required column | add as nullable / with default, backfill | make it required                |

The PR template asks about this for every migration.

## Seeds

|                                                                | Runs in                                                       | Command                                   |
| -------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------- |
| Base (`seed/base.ts`): default sectors for ledgers without any | every environment, after migrate                              | `pnpm --filter @barakah/api db:seed:base` |
| Demo (`seed/demo.ts`)                                          | development, staging, test only — refuses any other `APP_ENV` | `pnpm db:seed` (base + demo)              |

The demo seed creates `demo@example.com`, `partner@example.com` and `viewer@example.com` with a shared household; sign in with a link: in development it arrives in Mailpit (http://localhost:8025). Never keep real data in these accounts.

## Tests

E2E tests use a separate database (`DATABASE_URL_TEST`, e.g. `barakah_test_main`). It is reset (`prisma migrate reset --force`) and base-seeded before every e2e run, so your dev data is never touched.

## Backups

- Before every staging/production deploy: `predeploy-<tag>-<time>.sql.gz`.
- Nightly at 03:15 on each server: `nightly-<time>.sql.gz`, kept 14 days.
- Both in `/opt/barakah/backups`. **An off-site copy is required before the real production launch** (not yet configured).

Restore: [runbooks/restore.md](runbooks/restore.md).
