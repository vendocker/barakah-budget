---
title: 'Development and release workflow'
---

# Development and release workflow

```
feature branch ──squash PR──▶ develop ──auto──▶ staging
                                 │
                                 └──merge-commit PR──▶ main ──tag vX.Y.Z──▶ production (+ GitHub Release)
hotfix/* (from main) ──merge-commit PR──▶ main ──tag patch──▶ production, then main ──PR──▶ develop
```

## 1. Start a branch from `develop`

```bash
git fetch origin
git switch -c feat/budget-export origin/develop     # or a worktree (below)
```

Names: `feat/<short-name>`, `fix/<short-name>`, `chore/<short-name>`, `docs/<short-name>`.

## 2. Run the targeted local checks

```bash
pnpm lint
pnpm typecheck
pnpm test:changed        # unit tests affected by your branch vs origin/develop
pnpm test:e2e:changed    # only backend e2e specs your branch added or modified
```

- `test:changed` runs Vitest `--changed origin/develop` in the packages Turborepo sees as affected.
- `test:e2e:changed` finds `apps/api/test/**/*.e2e-spec.ts` files added or modified vs `git merge-base origin/develop HEAD` (plus staged, unstaged and untracked ones) and runs only those, against this checkout's **test** database. With none, it says so and exits successfully.
- The full suites (`pnpm test`, `pnpm test:e2e`) run in CI on every PR.

A pre-commit hook formats and lints staged files only; nothing slow runs on commit.

## 3. Verify manually

`pnpm dev`, then try the change in the browser. For things that need real infrastructure, check on staging after merge.

## 4. Update the docs

If behaviour, setup, configuration or operations change, update `docs/` in the same PR. Architectural decisions get an [ADR](adr/README.md).

## 5. Pull request to `develop`

- Title in conventional-commit form: `feat: add budget export`, `fix(api): …`, `chore!: …` for breaking changes. It becomes the squash commit message and the changelog line.
- Fill in the PR template (checks run, manual verification, docs, migration safety, Islamic-principles section when relevant).
- Review your own change (superpowers code review in Claude Code) and fix what it finds. Nobody else has to approve.
- Wait for CI (lint, typecheck, unit, full e2e, migration drift, design rules, builds, Docker images) to pass, then **squash merge** it yourself. GitHub only allows it when the branch is up to date with `develop`: if someone merged meanwhile, update the branch (`gh pr update-branch`) and let CI run again.
- After the merge, close the issue by hand (`gh issue close <n>`): `Closes #<n>` only works for merges into the default branch, `main`. Then check that the run on `develop` is green; if your merge broke it, fix that first.

## 6. Staging → production

1. Every merge to `develop` builds images and deploys **staging** automatically. Verify there.
2. Open a PR **from `develop` to `main`**. CI runs again. Merge with a **merge commit** (never squash — squashing makes `main` and `develop` drift apart and every later release PR conflicts).
3. Tag `main`:

   ```bash
   git switch main && git pull
   pnpm release:tag        # proposes the next SemVer version from commit messages, asks, then pushes the tag
   ```

4. The tag starts the **Release** workflow: it promotes the exact images staging tested (no rebuild), publishes a GitHub Release with the changelog and self-host files, and waits for a maintainer to **approve** the production deploy.

Versioning: `feat` → minor, `fix`/others → patch, `!`/`BREAKING CHANGE` → major (minor while on `0.x`).

## Hotfixes

1. `git switch -c hotfix/<name> origin/main`, fix, open a PR to `main` (CI builds images for it).
2. Put it on staging for a check: Actions → **Deploy staging** → _Run workflow_ with `ref` = `hotfix/<name>`.
3. Merge with a merge commit, then tag the next **SemVer patch** version (e.g. `v1.4.0` → `v1.4.1`) with `pnpm release:tag`.
4. Open a PR from `main` to `develop` so the fix isn't lost; staging returns to `develop` on the next merge. Merge this one with a **merge commit**, or the next release PR can conflict: the `develop` ruleset allows only squash, so the owner allows merge commits there for this PR and takes it back afterwards.

## Git worktrees

Worktrees let you work on several branches at once, each in its own folder, sharing one git history.

### Layout

Keep worktrees **beside** the main checkout, never inside it:

```
E:\barakah-budget\                         main checkout (usually on develop)
E:\barakah-budget.worktrees\feat-budgets\
E:\barakah-budget.worktrees\fix-login\
```

### Create, set up, remove

```bash
git fetch origin
git worktree add ../barakah-budget.worktrees/feat-budgets -b feat/budgets origin/develop
cd ../barakah-budget.worktrees/feat-budgets
pnpm run setup
pnpm dev
```

When the branch is merged:

```bash
cd ../../barakah-budget
git worktree remove ../barakah-budget.worktrees/feat-budgets
git worktree prune
pnpm worktree:clean      # lists databases of removed worktrees and asks before dropping them
```

### How worktrees stay isolated

|                    | Main checkout                                   | Worktree `feat-budgets` (example)                                                                                                |
| ------------------ | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Slug               | `main`                                          | `feat_budgets_1a2b3c` (folder name lowercased to `[a-z0-9_]`, plus a short hash of the full path so similar names never collide) |
| Dev database       | `barakah_dev_main`                              | `barakah_dev_feat_budgets_1a2b3c`                                                                                                |
| Test database      | `barakah_test_main`                             | `barakah_test_feat_budgets_1a2b3c`                                                                                               |
| Web / API ports    | 3000 / 4000                                     | 3010 / 4010 (next free pair: +10 each)                                                                                           |
| Postgres / Mailpit | shared container (`barakah-dev`) on 5432 / 8025 | same                                                                                                                             |

- `pnpm run setup` derives all of this and writes it into that worktree's `apps/api/.env` and `apps/web/.env.local`. Rerunning keeps the same ports.
- pnpm's store is shared machine-wide, so installing in a new worktree is fast and light on disk.
- E2E runs (`pnpm test:e2e:changed`) in a worktree use that worktree's own test database, so parallel worktrees never wipe each other's data.

### Windows notes

- `git config --global core.longpaths true` — deep `node_modules` paths exceed 260 characters.
- Keep paths short (e.g. `E:\bb.worktrees\…` is fine too).
- Exclude the repo and worktree folders from Windows Defender real-time scanning for much faster installs and builds.
