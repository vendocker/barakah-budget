---
title: '0001 — Monorepo with pnpm workspaces + Turborepo'
---

# 0001 — Monorepo with pnpm workspaces + Turborepo

**Status:** Accepted (2026-12-18)

**Context.** Web, API, shared code and docs must live together, install with one command, and run only the checks a change affects.

**Decision.** One repository using pnpm workspaces (`apps/*`, `packages/*`, `scripts`) and Turborepo for cached task running (`lint`, `typecheck`, `test`, `build`). pnpm is pinned through `packageManager` (10.x, the newest line Node 22's Corepack can run).

**Alternatives.** Nx — more capable, heavier, more configuration. Separate repositories — shared types and coordinated changes become painful.

**Consequences.** One lockfile and one PR per change across apps. `turbo --filter=...[origin/develop]` powers `pnpm test:changed`. Contributors need `pnpm` on PATH (`corepack enable`).
