---
title: '0003 — PostgreSQL + Prisma; the API owns the database'
---

# 0003 — PostgreSQL + Prisma; the API owns the database

**Status:** Accepted (2026-12-18)

**Context.** Three environments need one repeatable migration path; financial data needs a reliable relational store.

**Decision.** PostgreSQL 17 with Prisma 7 (`prisma-client` generator, `pg` driver adapter). `migrate dev` locally, `migrate deploy` on servers via a one-shot `migrate` container. Only `apps/api` imports Prisma. Roll forward only, with expand/contract migrations.

**Alternatives.** Drizzle — lighter and closer to SQL, but Prisma's dev/deploy split maps more directly onto our environments.

**Consequences.** One place for data rules and e2e tests; no down-migrations, so the previous app version must always work with the newest schema (enforced by review via the PR template).
