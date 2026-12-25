---
title: '0009 — Per-worktree databases and ports'
---

# 0009 — Per-worktree databases and ports

**Status:** Accepted (2026-12-18)

**Context.** The team works on several feature branches at once with git worktrees; their dev servers, data and e2e runs must not collide.

**Decision.** One shared Postgres/Mailpit container (`barakah-dev`). `pnpm run setup` derives a slug from the worktree folder name plus a short hash of its full path (`main` for the main checkout) and creates `barakah_dev_<slug>` / `barakah_test_<slug>`; it picks the next free web/API port pair (+10 per worktree) and stores it in that worktree's env files. `pnpm worktree:clean` drops databases of removed worktrees after confirmation.

**Alternatives.** One Postgres container per worktree — heavy. Shared databases — parallel e2e runs wipe each other.

**Consequences.** Any number of worktrees can run `pnpm dev` and e2e tests side by side; leftover databases need occasional cleanup.
