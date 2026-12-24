---
title: 'Architecture decision records'
---

# Architecture decision records

One file per significant decision: Context, Decision, Alternatives, Consequences. Add a new numbered file when a decision is made or reversed (mark the old one _Superseded by …_).

| #                                            | Decision                                        | Status   |
| -------------------------------------------- | ----------------------------------------------- | -------- |
| [0001](0001-monorepo-pnpm-turbo.md)          | Monorepo with pnpm workspaces + Turborepo       | Accepted |
| [0002](0002-nestjs-api.md)                   | NestJS for the API                              | Accepted |
| [0003](0003-postgres-prisma.md)              | PostgreSQL + Prisma, API owns the database      | Accepted |
| [0004](0004-nextjs-web-runtime-config.md)    | Next.js web with runtime public config          | Accepted |
| [0005](0005-vitest.md)                       | Vitest as the single test runner                | Accepted |
| [0006](0006-vps-compose-caddy.md)            | VPS + Docker Compose + Caddy hosting            | Accepted |
| [0007](0007-branching-and-merge-strategy.md) | develop/main branching, squash vs merge commits | Accepted |
| [0008](0008-build-once-promote.md)           | Build images once, promote by tag               | Accepted |
| [0009](0009-worktree-isolation.md)           | Per-worktree databases and ports                | Accepted |
| [0010](0010-separate-site-app-docs.md)       | Separate landing, product and docs applications | Accepted |
