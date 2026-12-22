# Barakah Budget — Project Foundation Design

Date: 2026-12-18
Status: Approved — Foundation Phase 1 only

> **Phase 2 (out of scope here):** authentication, multi-tenant family/personal ledgers, integer minor-unit financial modeling, audit trails, Necessity/Need/Want tagging, and the manual bKash/Nagad order flow. Product content follows [Islamic Principles & Content Policy](../../islamic-principles.md).

## 1. Intent and why

Barakah Budget is a budgeting web app. This spec covers the project's foundation only: repository layout, tooling, environments, installer, database lifecycle, CI/CD, and documentation. No product features yet.

The aim is that setup never slows down a contributor or a self-hoster:

- **Contributors** clone the repo and get the whole system running with one command.
- **Self-hosters** run a released version with one command, without the source code.
- **The team** follows one fixed, enforced path from feature branch to production.

## 2. Goals, non-goals, anti-goals

**Goals**

- `pnpm setup` takes a fresh clone to a running local system on Windows, macOS and Linux.
- Self-hosting is `docker compose up -d` using two downloaded files (`compose.selfhost.yml`, `.env.example`).
- Three environments: Development (local), Staging (VPS, auto-deployed from `develop`), Production (VPS, deployed from a version tag on `main`).
- Local checks are targeted and fast. CI runs the full suite.
- The image verified on staging is the exact image that ships to production.
- Supports git worktrees for parallel feature work (section 10).

**Non-goals (for now)**

- Product features, UI design, auth provider choice.
- Kubernetes, multi-region, horizontal autoscaling.
- A hosted docs site (Markdown in `docs/` only; a docs site can come later).
- A `curl | sh` installer.

**Anti-goals: failure even if it technically works**

- Setup that works only on the author's OS or needs tribal knowledge.
- Staging and production running different builds.
- Real secrets or real user data in the repo, CI logs, or staging.
- Local checks slow enough that people skip them.
- A self-hoster upgrade that needs manual SQL.

## 3. Constraints

- **Public GitHub repository** (open source). Branch protection, tag protection and environment approvals are therefore available on the Free plan, and GHCR images are public, so self-hosters pull without logging in.
- Package manager: **pnpm** (workspaces).
- Frontend: **Next.js**.
- Backend e2e tests use the `*.e2e-spec.ts` convention.
- Staging and production run on a **VPS with Docker Compose**, TLS via **Caddy**.
- Team members develop on Windows as well as other OSes. Every script must be cross-platform: Node scripts, not bash.
- Branch model: feature → `develop` (squash merge); `develop` → `main` (regular merge commit); version tags on `main`.

## 4. Approaches considered

### 4.1 Who the "single command" serves

| Option                                         | Trade-off                                                                                                                                                         |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contributors only (`pnpm setup`)               | Fastest to build; nobody outside the team can run it without the source.                                                                                          |
| Self-hosters only (published images + compose) | Easy for users; contributors still need a dev setup.                                                                                                              |
| **Both (chosen)**                              | Contributors get `pnpm setup`; each release publishes images plus a compose file. Staging runs the same compose shape, so every release tests the self-host path. |

### 4.2 Stack

| Layer       | Chosen                                            | Considered                                                                          |
| ----------- | ------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Monorepo    | pnpm workspaces + **Turborepo**                   | Nx (more capable, heavier)                                                          |
| Frontend    | **Next.js (App Router)**, chosen by the team      | Vite SPA (simpler, but the team wants Next.js)                                      |
| Backend     | **NestJS**                                        | Plain Fastify (lighter, less structure)                                             |
| Database    | **PostgreSQL + Prisma**                           | Drizzle (lighter; Prisma's migrate dev/deploy split fits three environments better) |
| Shared code | `packages/shared`: Zod schemas and types          | —                                                                                   |
| Tests       | **Vitest** across the repo; Supertest for API e2e | Jest (Nest default; two runners complicate `test:changed`)                          |
| Docs        | Markdown in `docs/`                               | Docusaurus (later, if needed)                                                       |

### 4.3 Hosting

| Option                                    | Trade-off                                                                                                  |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **VPS + Docker Compose + Caddy (chosen)** | Cheap and simple, and it runs the self-host compose shape. The team owns the server, backups and patching. |
| Managed PaaS (Railway/Render/Fly)         | No server work; costs more at scale; differs from what self-hosters run.                                   |
| Big cloud (AWS/GCP/Azure)                 | Most capable, most effort; not justified now.                                                              |

### 4.4 Merge strategy

Squash feature PRs into `develop`; **regular merge** `develop` → `main`. Squashing `develop` into `main` would make the two histories diverge and cause repeated conflicts on later release PRs. Chosen by the team.

## 5. Repository layout

```
barakah-budget/
├─ apps/
│  ├─ web/                 Next.js (App Router, standalone output) + Dockerfile
│  └─ api/                 NestJS + Dockerfile
│     ├─ src/
│     ├─ test/             *.e2e-spec.ts
│     └─ prisma/           schema.prisma, migrations/, seed/
├─ packages/
│  ├─ shared/              Zod schemas + inferred types used by web and api
│  ├─ eslint-config/       shared ESLint flat configs
│  └─ tsconfig/            shared TS base configs
├─ docs/
│  ├─ architecture.md
│  ├─ getting-started.md
│  ├─ environments.md
│  ├─ workflow.md          branch → checks → PR → release, incl. worktrees
│  ├─ database.md          migrations, seeds, backup/restore
│  ├─ self-hosting.md
│  ├─ runbooks/            deploy, rollback, restore, rotate secrets
│  ├─ adr/                 architecture decision records (one per decision in this spec)
│  └─ superpowers/specs/   design specs
├─ deploy/
│  ├─ compose.dev.yml      local infra: Postgres, Mailpit
│  ├─ compose.selfhost.yml released stack: caddy, web, api, migrate, db
│  ├─ compose.server.yml   staging/prod overrides (backups, image tags)
│  └─ Caddyfile
├─ scripts/
│  ├─ setup.mjs            `pnpm setup`
│  ├─ test-e2e-changed.mjs `pnpm test:e2e:changed`
│  └─ lib/                 shared helpers (checks, env, docker, git)
├─ .github/
│  ├─ workflows/           ci.yml, deploy-staging.yml, release.yml
│  ├─ pull_request_template.md
│  └─ CODEOWNERS
├─ .nvmrc  .npmrc  .editorconfig  .gitattributes  .gitignore
├─ package.json  pnpm-workspace.yaml  turbo.json
└─ README.md  CONTRIBUTING.md  LICENSE  SECURITY.md  CODE_OF_CONDUCT.md
```

Public-repo files (my calls): **LICENSE is MIT, pending owner confirmation** (must be confirmed before the first release). `SECURITY.md` explains how to report vulnerabilities privately (GitHub private vulnerability reporting). Issue templates go in `.github/ISSUE_TEMPLATE/`. CI on PRs from forks runs without secrets; deploy workflows only run on `develop`, `workflow_dispatch` by maintainers, and tags.

**Rule: only the API touches the database.** Next.js calls the API and never reads Postgres directly. That keeps data access rules, migrations and e2e tests in one app. Prisma therefore lives in `apps/api`, not in a shared package.

## 6. Single-command installer

### 6.1 Contributors: `pnpm setup`

Prerequisites: Node (version from `.nvmrc`), Git, Docker Desktop / Docker Engine with Compose v2. pnpm comes from Corepack, which `setup` enables if needed. Because `pnpm` itself might not be installed yet, README also documents `node scripts/setup.mjs` as the very first command; `corepack enable && pnpm setup` is the short form.

`scripts/setup.mjs` steps, all idempotent (safe to run again):

1. **Preflight:** Node version matches `.nvmrc` major; pnpm version matches `packageManager`; Docker daemon reachable; Compose v2 present; required ports free. Each failure prints what's wrong and how to fix it on this OS, then exits non-zero.
2. **Install:** `pnpm install --frozen-lockfile`.
3. **Env files:** create `apps/api/.env` and `apps/web/.env.local` from `.env.example` if missing. Never overwrite an existing file; append any keys newly added to the example and report them. Generate local-only random secrets (e.g. JWT secret).
4. **Worktree awareness:** derive the per-worktree database names and ports (section 10).
5. **Infra:** `docker compose -f deploy/compose.dev.yml up -d --wait`.
6. **Database:** create the worktree's dev and test databases if missing, `prisma migrate deploy` on both, `prisma generate`, then base seed plus demo seed on dev.
7. **Summary:** print URLs, the database names, and "next: `pnpm dev`".

Flags: `--reset-db` (drop and recreate this worktree's databases), `--skip-docker` (use an existing Postgres from `DATABASE_URL`).

Root scripts: `pnpm dev` runs web and api in watch mode via Turbo; `pnpm infra:up` / `infra:down` manage the containers.

### 6.2 Self-hosters

Each release attaches `compose.selfhost.yml` and `.env.example` to the GitHub Release. The user fills in the domain and secrets, then runs `docker compose up -d`. Services:

- `caddy`: TLS via Let's Encrypt, routes `/api/*` to api and everything else to web.
- `web`, `api`: images from GHCR, pinned to the release tag through `BARAKAH_VERSION`.
- `migrate`: one-shot container from the api image running `prisma migrate deploy` and then the **base seed** (compiled seed code ships in the api image); `api` uses `depends_on: condition: service_completed_successfully`. Self-hosters therefore get default reference data with no extra step. (My call.)
- `db`: Postgres with a named volume.

Upgrade: change `BARAKAH_VERSION`, run `docker compose pull && docker compose up -d`. `docs/self-hosting.md` covers install, upgrade, backup and restore.

## 7. Environments and configuration

|             | Development                   | Staging                                        | Production                                          |
| ----------- | ----------------------------- | ---------------------------------------------- | --------------------------------------------------- |
| Runs on     | contributor machine           | VPS (staging)                                  | VPS (production)                                    |
| Deployed by | `pnpm dev`                    | auto, on every merge to `develop`              | push of `vX.Y.Z` tag on `main` + manual approval    |
| Database    | Docker Postgres, freely reset | own DB, base + demo seed, never real user data | own DB, migrations + base seed only                 |
| Secrets     | `.env` from `pnpm setup`      | GitHub Environment `staging`                   | GitHub Environment `production` (required reviewer) |
| `APP_ENV`   | `development`                 | `staging`                                      | `production`                                        |

- **Config is validated at startup.** Each app parses its environment with a Zod schema and fails fast with a readable error listing missing or invalid keys. Schemas live with each app. The shared parsing helper lives in `packages/shared`.
- **Build once, promote.** Images contain no environment-specific values. The web app gets the public API URL **at runtime**: server components read a server-side env var, and the browser receives it through a small runtime-config injection from the root layout. No `NEXT_PUBLIC_*` variable is used for environment-specific values. This lets the staging image ship to production unchanged.
- **Secrets on the VPS** live in a root-only `.env` next to the compose file, written by the deploy job from GitHub Environment secrets. Only `.env.example` files are committed.
- Staging and production run on **separate VPSs** (my call: isolation is cheap, and a staging mistake can't touch production data). Both use the same compose files with different `.env`.

## 8. Database: migrations, seeds, backups

**Migrations (Prisma)**

- Developers change `schema.prisma`, then run `pnpm db:migrate` (`prisma migrate dev`), which creates a migration file. The file is committed in the same PR as the schema change.
- CI fails if the schema and committed migrations differ (`prisma migrate diff --exit-code` against a shadow DB).
- Servers and self-hosters apply migrations only through the one-shot `migrate` container (`prisma migrate deploy`). The api never migrates itself.
- **Roll forward only.** There are no down-migrations. Breaking changes (rename, drop, type change) use expand/contract across two releases: add → switch code → remove later. The previous app version must always run against the new schema, so rolling back the app image is always safe. A PR template checkbox asks about this for migration PRs.

**Seeds**

- `seed/base.ts`: reference data the app needs, such as default categories and currencies. Idempotent (upserts). Runs in every environment, as a step after migrate.
- `seed/demo.ts`: sample data for development and staging only. It refuses to run when `APP_ENV=production`.

**Initial schema (my call):** auth is out of scope, so the foundation has **no `User` model and no login**. The first migration contains only reference tables the base seed fills (e.g. `Currency`, `DefaultCategory`), enough to exercise migrate, seed, the API and e2e tests. The demo seed is a stub that adds a few sample rows. A demo user and login come with the auth feature, in its own migration.

**Test database:** e2e tests use a separate database per worktree (`barakah_test_<slug>`), reset with `prisma migrate reset --force --skip-seed` (plus base seed) before an e2e run. Dev data is never touched.

**Backups:** a `pg_dump` runs before every staging and production deploy. A nightly cron dump on each VPS keeps 14 days. `docs/runbooks/restore.md` covers restoring. Off-site copies are left to the builder (section 13).

## 9. Development and release workflow

### 9.1 Feature work

1. Branch from up-to-date `develop`: `feat/<short-name>`, `fix/<short-name>`, `chore/<short-name>`. A worktree is recommended (section 10).
2. Local targeted checks:
   - `pnpm lint`: ESLint across the workspace through Turbo (cached).
   - `pnpm typecheck`: `tsc --noEmit` per package through Turbo.
   - `pnpm test:changed`: unit tests affected by changes since `origin/develop` (`vitest run --changed origin/develop` in affected packages; Turbo `--filter=...[origin/develop]`).
   - `pnpm test:e2e:changed`: `scripts/test-e2e-changed.mjs` lists `apps/api/test/**/*.e2e-spec.ts` added or modified versus `git merge-base origin/develop HEAD`, plus staged and unstaged changes. It runs only those files against this worktree's test DB, and exits 0 with a message when none changed.
3. Manual verification via `pnpm dev` (or staging after merge).
4. Update `docs/` as needed. The PR template asks for this.
5. Open a PR to `develop`. CI must pass. **Squash merge**, with a conventional PR title (`feat: …`, `fix: …`, `chore: …`) that becomes the commit message.

Pre-commit hook (lefthook or husky + lint-staged): Prettier and ESLint `--fix` on staged files only. Nothing slow runs on commit.

### 9.2 Release

6. Check staging (auto-deployed from `develop`).
7. Open a PR `develop` → `main` and **merge with a merge commit**. Then tag `main` with `vX.Y.Z` (semver; `pnpm release:tag` helper suggests the next version from conventional commits since the last tag). Pushing the tag starts the release pipeline.

### 9.3 Hotfixes (my call; not in the original workflow)

Branch `hotfix/<name>` from `main` and open a PR to `main` (CI required). CI builds and pushes `sha-<commit>` images for the hotfix branch. A manual **"Deploy to staging"** workflow run (`workflow_dispatch`, any ref) puts the hotfix on staging for checking. Merge (regular merge), tag the next SemVer patch version (e.g. `v1.4.0` → `v1.4.1`), and the release promotes the already-tested images exactly like a normal release. Afterwards, merge `main` back into `develop` through a PR so the fix isn't lost, and staging returns to `develop` on the next merge.

### 9.4 Branch protection

- `develop`: PR required, CI required, squash merge only, no force-push.
- `main`: PR required, CI required, merge commits only, no force-push. PRs only from `develop` or `hotfix/*` (checked by a CI job).
- Tags `v*`: protected (only maintainers can push).

## 10. Git worktrees (parallel feature branches)

The team uses worktrees for parallel feature branches. The foundation must let several worktrees run checks, and ideally `pnpm dev`, at the same time without clashing.

**Layout convention (documented):** worktrees sit next to the main checkout, e.g.

```
E:\barakah-budget\               main checkout (on develop)
E:\barakah-budget.worktrees\feat-budgets\
E:\barakah-budget.worktrees\fix-login\
```

Created with `git worktree add ../barakah-budget.worktrees/feat-budgets -b feat/budgets origin/develop`. Never nested inside the repo, because tools would scan them.

**Isolation (my calls):**

- **One shared Postgres container** for all worktrees (fixed compose project name `barakah-dev`), so N worktrees don't mean N Postgres instances.
- **Per-worktree databases:** `setup` derives a slug from the worktree folder name and creates `barakah_dev_<slug>` and `barakah_test_<slug>`. The main checkout uses slug `main`.
- **Per-worktree ports:** `setup` picks a free port pair (web 3000/api 4000 for the main checkout, then +10 per worktree) and writes them into that worktree's env files. `pnpm dev` reads them from there.
- **pnpm's content-addressable store** is shared machine-wide, so each worktree's `node_modules` installs fast and uses little disk.
- `pnpm setup` in a new worktree does everything above. `pnpm worktree:clean` drops the databases for worktrees that no longer exist (`git worktree list` versus existing databases).

**docs/workflow.md covers:** creating and removing worktrees, running `pnpm setup` per worktree, port and DB naming, `git worktree prune`, and Windows notes (`git config core.longpaths true`, keep paths short, exclude worktree folders from Windows Defender scanning for speed).

## 11. CI/CD (GitHub Actions)

**`ci.yml`**: on PRs to `develop` and `main`, and pushes to `develop`:

- Jobs: install (pnpm cache) → lint, typecheck, unit tests (full), build (Turbo remote cache optional) → e2e (full suite, Postgres service container) → Prisma migration drift check → Docker build of both images (no push on PRs).
- PR title check (conventional commits).
- `main`-PR source-branch check (`develop` or `hotfix/*` only).

**`deploy-staging.yml`**: on push to `develop` after CI passes, and on manual `workflow_dispatch` for any ref (used for hotfixes):

- Build and push `ghcr.io/<org>/barakah-web` and `barakah-api`, tagged `sha-<commit>` and `develop`.
- SSH to the staging VPS (deploy key in the `staging` environment): write `.env` from secrets → `pg_dump` → `docker compose pull` → run `migrate` → run base + demo seed → `up -d` → poll `/api/health` and `/` until healthy or time out (job fails).

**`release.yml`**: on push of tag `v*.*.*`:

- Check the tag is on `main`.
- Find the images to promote: the merge commit's second parent (the `develop` or `hotfix/*` head) must have `sha-<commit>` images, and its tree must equal the tagged tree. Retag those images `vX.Y.Z` and `latest` with `docker buildx imagetools create`, **never rebuild**. If no matching images exist, the release fails with a message explaining why. It doesn't silently ship an untested build.
- Create the GitHub Release: changelog from conventional commits since the previous tag; attach `compose.selfhost.yml` and `.env.example`.
- `deploy-production` job, gated on the `production` environment (required reviewer approval): same steps as staging without demo seed, with image tag `vX.Y.Z`.

Every image includes OCI labels (version, commit, source). Health endpoints report the version, so you can confirm what's running.

## 11a. Server provisioning (my call)

The foundation ships `deploy/server/bootstrap.sh`, an idempotent script for a fresh **Ubuntu 24.04 LTS** VPS. It installs Docker Engine and Compose, creates a `deploy` user with the CI SSH key, configures the firewall (22/80/443 only) and unattended security upgrades, creates `/opt/barakah` with a root-only `.env`, and installs the nightly `pg_dump` cron with 14-day retention. `docs/runbooks/provision-server.md` walks through it for both staging and production. No Ansible or Terraform for now.

## 12. Documentation set

Generated as part of the foundation: `README.md` (what it is, quickstart in 3 commands), `CONTRIBUTING.md` (short; links to workflow), `docs/getting-started.md`, `docs/workflow.md` (sections 9–10), `docs/environments.md`, `docs/database.md`, `docs/self-hosting.md`, `docs/architecture.md`, runbooks (deploy, rollback, restore, secret rotation), and one ADR per major decision in section 4.

## 13. Left to the builder

- Exact versions: latest stable Next.js, NestJS, Prisma, Turborepo, Vitest, pnpm and Postgres at build time, pinned. Node: **22 LTS** (owner decision, matches the team machines' 22.14) in `.nvmrc`, `engines` (`>=22.14 <23`) and Dockerfiles (`node:22-alpine`).
- Pre-commit tool (lefthook vs husky).
- Off-site backup target (e.g. S3-compatible bucket); stubbed with a documented TODO for now. **An off-site backup is required before the real production launch.**
- Exact port offsets and slug sanitising rules.
- Minimal app skeletons: api `GET /api/health`, web home page calling it, one example shared Zod schema, one unit test and one e2e spec each, so every pipeline stage has something real to run.
- Placeholders for org name, domains and VPS hosts, clearly marked in `.env.example` and docs.
