---
title: '0007 — Branching and merge strategy'
---

# 0007 — Branching and merge strategy

**Status:** Accepted (2026-12-18)

**Context.** Work flows feature → `develop` → staging → `main` → production, with clean history and generated changelogs.

**Decision.** Feature branches from `develop`, **squash-merged** with conventional-commit PR titles. `develop` → `main` with a **merge commit**. Releases are SemVer tags on `main`. Hotfixes branch from `main`, are merged into `main`, tagged as a patch, then `main` is merged back into `develop`.

**Alternatives.** Squash `develop` into `main` — histories diverge and every later release PR conflicts. Trunk-based (single `main`) — simpler, but no long-lived staging branch.

**Consequences.** Branch rulesets enforce the merge method per branch; CI checks PR titles and that PRs to `main` come from `develop` or `hotfix/*`.
