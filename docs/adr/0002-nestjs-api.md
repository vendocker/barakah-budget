---
title: '0002 — NestJS for the API'
---

# 0002 — NestJS for the API

**Status:** Accepted (2026-12-18)

**Context.** The team expects structured modules, dependency injection and the `*.e2e-spec.ts` testing convention.

**Decision.** NestJS 12 (ESM) on Express. Built with `tsc` and run with `tsc-watch` in development — the Nest CLI is not used because its scaffolding package requires a newer Node 22 release than the team runs. Providers use explicit `@Inject()` tokens so they work with any compiler.

**Alternatives.** Plain Fastify — leaner, but every structural convention would be home-made.

**Consequences.** Familiar structure for contributors. `nest generate` is unavailable until Node is upgraded (it can be run ad hoc with `npx`).
