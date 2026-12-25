---
title: 'Getting started'
---

# Getting started

## 1. Install the prerequisites

| Tool    | Version                                       | Notes                                                                                            |
| ------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Node.js | 22.x (`.nvmrc`), ≥ 22.14                      | Windows: [nvm-windows](https://github.com/coreybutler/nvm-windows) · macOS/Linux: `fnm` or `nvm` |
| pnpm    | from `packageManager` in `package.json`       | Comes with Node through Corepack: `corepack enable`                                              |
| Docker  | Docker Desktop, or Docker Engine + Compose v2 | Runs Postgres and Mailpit locally                                                                |
| Git     | any recent                                    | `git config core.longpaths true` on Windows                                                      |

**Windows:** `corepack enable` writes into the Node install folder, so run it once in an **administrator** terminal. Without it, `node scripts/setup.mjs` still works (it uses `corepack pnpm`), but `pnpm dev` needs `pnpm` on your PATH.

## 2. Clone and set up

```bash
git clone https://github.com/vendocker/barakah-budget.git
cd barakah-budget
git switch develop
pnpm run setup        # or: node scripts/setup.mjs
```

`pnpm run setup`:

1. checks Node, pnpm and Docker, and says how to fix anything missing;
2. installs dependencies (`pnpm install --frozen-lockfile`);
3. creates `apps/api/.env` and `apps/web/.env.local` from the `.env.example` files — it never overwrites a value you changed, it only adds new keys;
4. starts Postgres and Mailpit (`deploy/compose.dev.yml`, Docker project `barakah-dev`);
5. creates this checkout's dev and test databases, applies migrations and loads base + demo data;
6. prints the URLs.

Flags: `--reset-db` recreates this checkout's databases; `--skip-docker` uses an existing Postgres from `DATABASE_URL`.

## 3. Run it

```bash
pnpm dev
```

- Web: http://localhost:3000
- Landing site: http://localhost:3001
- Documentation: http://localhost:3002
- API health: http://localhost:4000/api/health
- Mailpit (captured emails): http://localhost:8025

In a [worktree](workflow.md#git-worktrees) the ports differ (3010/4010, 3020/4020, …); `pnpm run setup` prints them.

## Troubleshooting

| Symptom                                        | Fix                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------ |
| `Node 22.x is required`                        | Install/switch Node as the message says, then rerun `pnpm run setup`.    |
| `Cannot connect to Postgres at localhost:5432` | Start Docker Desktop, then `pnpm infra:up` (or rerun `pnpm run setup`).  |
| `pnpm: command not found`                      | `corepack enable` (administrator terminal on Windows).                   |
| Port 5432 already used                         | Stop your other Postgres, or use it with `pnpm run setup --skip-docker`. |
| Broken local data                              | `pnpm run setup --reset-db`                                              |
