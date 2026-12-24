---
title: '0004 — Next.js web with runtime public config'
---

# 0004 — Next.js web with runtime public config

**Status:** Accepted (2026-12-18)

**Context.** The team chose Next.js. Its `NEXT_PUBLIC_*` variables are frozen into the build, which would stop one image serving both staging and production.

**Decision.** Next.js (App Router, `output: 'standalone'`). Server code reads env at request time (`connection()` makes pages dynamic); the root layout injects `window.__BARAKAH_CONFIG__` (escaped JSON) for browser code. No environment-specific `NEXT_PUBLIC_*` values.

**Alternatives.** Vite SPA (simpler, static files) — rejected by the team's choice of Next.js. Build per environment — breaks "what you tested is what ships".

**Consequences.** Pages render per request. Only non-secret values go into the browser config.
