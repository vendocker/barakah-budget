---
title: '0005 — Vitest as the single test runner'
---

# 0005 — Vitest as the single test runner

**Status:** Accepted (2026-12-18)

**Context.** `pnpm test:changed` must work the same in every package; Nest defaults to Jest.

**Decision.** Vitest everywhere (unit and e2e), `unplugin-swc` for Nest decorators, Supertest for HTTP e2e. Unit tests sit next to code (`*.test.ts`); API e2e specs in `apps/api/test/*.e2e-spec.ts`.

**Alternatives.** Jest for the API and Vitest elsewhere — two configs and two "changed tests" mechanisms.

**Consequences.** One runner and `--changed` semantics; Nest examples written for Jest need small adjustments.
