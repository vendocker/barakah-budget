# Barakah Budget Project Foundation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the monorepo foundation: Next.js web, NestJS API, Postgres/Prisma, shared package, `pnpm setup` installer, worktree-aware local dev, Docker/compose for dev, self-host and servers, GitHub Actions CI/CD, and docs. Minimal app skeletons give every pipeline stage something real to run.

**Architecture:** pnpm workspaces + Turborepo. `apps/api` (NestJS) is the only database owner (Prisma). `apps/web` (Next.js standalone) calls the API and gets environment-specific values at runtime, so one image serves staging and production. Cross-platform Node scripts in `scripts/` drive setup and the targeted checks. Images are built once on `develop` and promoted by tag.

**Tech Stack:** Node 22 LTS, pnpm (via Corepack), Turborepo, TypeScript, Next.js (App Router), NestJS, Prisma, PostgreSQL 17, Zod, Vitest (+ unplugin-swc for Nest), Supertest, ESLint flat config, Prettier, lefthook, Docker Compose v2, Caddy, GitHub Actions, GHCR.

**Spec:** `docs/superpowers/specs/2026-12-18-project-foundation-design.md`

## Global Constraints

- Use the latest stable version of every dependency at build time, pinned exactly (no `^`); `pnpm-lock.yaml` committed. Follow each tool's current docs (e.g. Prisma 7's `prisma.config.ts` if that is current).
- Node: `.nvmrc` = `22`; root `engines.node` = `>=22.14 <23`; Docker base images `node:22-alpine`.
- `packageManager` field pins pnpm; `.npmrc` has `engine-strict=true`.
- Package names: `@barakah/web`, `@barakah/api`, `@barakah/shared`, `@barakah/eslint-config`, `@barakah/tsconfig`, `@barakah/scripts`.
- All scripts are Node (`.mjs`/TS), never bash, except the server-side `deploy/server/*.sh` (Ubuntu only).
- Line endings: `.gitattributes` `* text=auto eol=lf`.
- Only `apps/api` imports Prisma. `apps/web` never touches the database.
- No `NEXT_PUBLIC_*` variables for environment-specific values.
- `APP_ENV` ∈ `development | staging | production | test`.
- Default local ports: web `3000`, api `4000`, Postgres `5432`, Mailpit SMTP `1025` / UI `8025`. Worktree offset: `+10 × k` on web and api ports (k ≥ 1). Postgres/Mailpit are shared.
- Database names: `barakah_dev_<slug>` and `barakah_test_<slug>`; the main checkout's slug is `main`.
- Compose project name for local infra: `barakah-dev`.
- Image names: `ghcr.io/<OWNER>/barakah-web`, `ghcr.io/<OWNER>/barakah-api`; tags `sha-<fullsha>`, `develop`, `vX.Y.Z`, `latest`. `<OWNER>` comes from `${{ github.repository_owner }}` in workflows and is a placeholder in docs.
- Every commit message uses conventional commits. No attribution trailer.
- Hotfix releases use the next SemVer patch version (`v1.4.0` → `v1.4.1`).
- An off-site backup is required before the real production launch (documented, stubbed in Phase 1).
- LICENSE: MIT, marked "pending owner confirmation".

## Review Focus

- **Re-running `pnpm setup` after editing `.env`:** must keep every existing value and only append keys newly added to `.env.example` (Task 6 test `mergeEnv keeps existing values`).
- **Worktree folder names with spaces, capitals, dots, unicode or 80+ characters:** the slug must be a valid Postgres identifier, lowercase `[a-z0-9_]`, with full database names ≤ 63 bytes and unique (Task 6 tests `worktreeSlug …`).
- **Ports already taken by another program or another worktree:** setup picks the next free offset and never reuses a port claimed by another worktree's env file (Task 6 test `pickPortOffset skips claimed and busy`).
- **Changed-spec detection with deleted, renamed, non-spec or Windows-backslash paths:** only existing `apps/api/test/**/*.e2e-spec.ts` files run; with none, exit 0 with a message (Task 7 tests).
- **Runtime config containing `</script>`, quotes or U+2028:** injection into the page must not break out of the script tag (Task 5 test `serializePublicConfig escapes`).
- **Demo seed with `APP_ENV` = `production`, `Production` or unset on a server:** must refuse for anything that isn't exactly `development|staging|test` (Task 4 test).

---

## Pre-flight (once, before Task 1)

- [ ] Confirm Node 22 is active (`node -v` → `v22.*`, ≥ 22.14).
- [ ] `corepack enable` (installs pnpm shims).
- [ ] Create `develop` from `main` and a feature branch for this work: `git switch -c develop && git switch -c chore/project-foundation`.
- [ ] Docker may be unavailable on the build machine. Steps marked **[docker]** are then verified in CI instead; note each skip in the final report.

---

### Task 1: Root workspace and shared tooling

**Files:**

- Create: `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.nvmrc`, `.npmrc`, `.editorconfig`, `.gitattributes`, `.gitignore`, `.prettierrc.json`, `.prettierignore`, `lefthook.yml`
- Create: `packages/tsconfig/{package.json,base.json,node.json,nextjs.json}`
- Create: `packages/eslint-config/{package.json,base.js,node.js,next.js}`

**Interfaces:**

- Produces: root scripts used by every later task and documented in `docs/workflow.md`:
  `setup` → `node scripts/setup.mjs`; `dev` → `turbo run dev`; `build` → `turbo run build`; `lint` → `turbo run lint`; `typecheck` → `turbo run typecheck`; `test` → `turbo run test`; `test:changed` → `turbo run test:changed --filter=...[origin/develop]`; `test:e2e` → `pnpm --filter @barakah/api test:e2e`; `test:e2e:changed` → `node scripts/test-e2e-changed.mjs`; `db:migrate` / `db:seed` / `db:studio` → filtered to `@barakah/api`; `infra:up` / `infra:down` → `docker compose -p barakah-dev -f deploy/compose.dev.yml up -d --wait` / `down`; `worktree:clean` → `node scripts/worktree-clean.mjs`; `release:tag` → `node scripts/release-tag.mjs`; `format` → `prettier --write .`.
- Produces: every package exposes `lint`, `typecheck`, `test`, `test:changed` (`vitest run --changed origin/develop --passWithNoTests`) scripts; Turbo tasks of the same names (`dev` persistent/uncached; `build` outputs `dist/**`, `.next/**` excluding `.next/cache/**`).
- Produces: `@barakah/tsconfig/{base,node,nextjs}.json` (strict, `noUncheckedIndexedAccess`), `@barakah/eslint-config/{base,node,next}` flat configs.

- [ ] **Step 1:** Write the files. `pnpm-workspace.yaml` lists `apps/*`, `packages/*`, `scripts`. `lefthook.yml` pre-commit: `prettier --write {staged_files}` and `eslint --fix {staged_files}` with `stage_fixed: true`. `.gitignore` covers `node_modules`, `dist`, `.next`, `.turbo`, `coverage`, `.env`, `.env.local`, `*.log`, but not `.env.example`.
- [ ] **Step 2:** `pnpm install`. Expected: lockfile created, lefthook installed (`prepare` script runs `lefthook install`).
- [ ] **Step 3:** `pnpm lint && pnpm typecheck`. Expected: exit 0 (no packages with sources yet is OK).
- [ ] **Step 4:** `git add -A && git commit -m "chore: add workspace, turbo and shared lint/ts configs"`. Expected: the hook runs and the commit succeeds.

---

### Task 2: `@barakah/shared` — env parsing and health contract

**Files:**

- Create: `packages/shared/{package.json,tsconfig.json,vitest.config.ts,eslint.config.js}`
- Create: `packages/shared/src/{index.ts,env.ts,health.ts}`
- Test: `packages/shared/src/env.test.ts`, `packages/shared/src/health.test.ts`

**Interfaces:**

- Produces:
  - `AppEnvSchema = z.enum(['development','staging','production','test'])`, `type AppEnv`.
  - `class EnvValidationError extends Error { issues: { key: string; message: string }[] }`. Its `message` lists one line per key: `  - DATABASE_URL: Required`.
  - `parseEnv<S extends z.ZodTypeAny>(schema: S, source: Record<string, string | undefined> = process.env): z.infer<S>`, which throws `EnvValidationError` listing **all** failing keys.
  - `HealthResponseSchema = z.object({ status: z.literal('ok'), version: z.string(), env: AppEnvSchema, db: z.enum(['up','down']) })`, `type HealthResponse`.
- Built with `tsc` to `dist/` (ESM + `.d.ts`); `exports` points to `dist`. Turbo `build` runs before dependants' `typecheck`/`build`/`dev`.

- [ ] **Step 1: Failing tests**

```ts
test('parseEnv returns typed values', () => {
  const s = z.object({ PORT: z.coerce.number(), APP_ENV: AppEnvSchema });
  expect(parseEnv(s, { PORT: '4000', APP_ENV: 'staging' })).toEqual({
    PORT: 4000,
    APP_ENV: 'staging',
  });
});
test('parseEnv reports every missing key at once', () => {
  const s = z.object({ A: z.string(), B: z.string() });
  try {
    parseEnv(s, {});
    expect.fail();
  } catch (e) {
    expect(e).toBeInstanceOf(EnvValidationError);
    expect((e as EnvValidationError).issues.map((i) => i.key)).toEqual(['A', 'B']);
    expect((e as Error).message).toContain('A:');
  }
});
test('HealthResponseSchema rejects unknown env', () => {
  expect(
    HealthResponseSchema.safeParse({ status: 'ok', version: '1', env: 'prod', db: 'up' }).success,
  ).toBe(false);
});
```

- [ ] **Step 2:** `pnpm --filter @barakah/shared test` → FAIL (modules missing).
- [ ] **Step 3:** Implement `env.ts`, `health.ts`, re-export from `index.ts`.
- [ ] **Step 4:** `pnpm --filter @barakah/shared test && pnpm --filter @barakah/shared build` → PASS.
- [ ] **Step 5:** Commit `feat(shared): add env parsing and health contract`.

---

### Task 3: `@barakah/api` — NestJS skeleton, config, health

**Files:**

- Create: `apps/api/{package.json,tsconfig.json,tsconfig.build.json,nest-cli.json,vitest.config.ts,vitest.e2e.config.ts,eslint.config.js,.env.example}`
- Create: `apps/api/src/{main.ts,app.module.ts}`, `apps/api/src/config/{env.schema.ts,config.module.ts}`, `apps/api/src/health/{health.controller.ts,health.module.ts}`, `apps/api/src/prisma/{prisma.service.ts,prisma.module.ts}`
- Test: `apps/api/src/config/env.schema.test.ts`, `apps/api/test/health.e2e-spec.ts`, `apps/api/test/setup-e2e.ts`

**Interfaces:**

- Consumes: `parseEnv`, `AppEnvSchema`, `HealthResponseSchema` (Task 2).
- Produces:
  - `ApiEnvSchema`: `APP_ENV`, `APP_VERSION` (default `'dev'`), `PORT` (coerce number, default `4000`), `DATABASE_URL` (url), `DATABASE_URL_TEST` (url, optional), `CORS_ORIGIN` (comma list → `string[]`).
  - `loadApiEnv(source?): ApiEnv`, called once in `main.ts` before Nest boots. Prints `EnvValidationError.message` and runs `process.exit(1)` on failure.
  - Global prefix `api`. `GET /api/health` returns `HealthResponse`, `db` from `SELECT 1` via `PrismaService`. HTTP 200 when db up, 503 when down.
  - `createTestApp(): Promise<INestApplication>` in `test/setup-e2e.ts`, used by every e2e spec.
  - Scripts: `dev` (nest start --watch), `build` (nest build), `start` (node dist/main), `test`, `test:changed`, `test:e2e` (`vitest run -c vitest.e2e.config.ts`), accepting file args.
- `.env.example` keys: `APP_ENV=development`, `APP_VERSION=dev`, `PORT=4000`, `DATABASE_URL=postgresql://barakah:barakah@localhost:5432/barakah_dev_main`, `DATABASE_URL_TEST=postgresql://barakah:barakah@localhost:5432/barakah_test_main`, `CORS_ORIGIN=http://localhost:3000`.
- Vitest uses `unplugin-swc` for decorator metadata. The e2e config sets `include: ['test/**/*.e2e-spec.ts']`, `fileParallelism: false`, and `globalSetup` from Task 4.

- [ ] **Step 1: Failing tests**
  - `env.schema.test.ts`: `loadApiEnv({...valid})` returns `PORT === 4000` when omitted and `CORS_ORIGIN` split to `['http://a','http://b']`. `loadApiEnv({})` throws `EnvValidationError` whose keys include `APP_ENV` and `DATABASE_URL`.
  - `health.e2e-spec.ts`: `GET /api/health` → 200 and the body passes `HealthResponseSchema.parse` with `db: 'up'` and `env: 'test'`.
- [ ] **Step 2:** `pnpm --filter @barakah/api test` → FAIL.
- [ ] **Step 3:** Implement the files listed. The e2e run sets `APP_ENV=test` and `DATABASE_URL=$DATABASE_URL_TEST`.
- [ ] **Step 4:** `pnpm --filter @barakah/api test` → PASS. **[docker]** The e2e spec runs after Task 4 provides a test DB.
- [ ] **Step 5:** `pnpm lint && pnpm typecheck` → PASS. Commit `feat(api): add NestJS skeleton with validated config and health endpoint`.

---

### Task 4: Prisma schema, migration, seeds, e2e database lifecycle

**Files:**

- Create: `apps/api/prisma/schema.prisma` (+ `prisma.config.ts` if required by current Prisma), `apps/api/prisma/migrations/<ts>_init/migration.sql`
- Create: `apps/api/prisma/seed/{base.ts,demo.ts,run.ts,data.ts,guard.ts}`
- Create: `apps/api/test/global-setup.ts`
- Test: `apps/api/prisma/seed/guard.test.ts`, `apps/api/test/seed.e2e-spec.ts`

**Interfaces:**

- Produces:
  - Models `Currency { code String @id @db.Char(3); name String; minorUnits Int }` and `DefaultCategory { id String @id @default(uuid()); slug String @unique; name String; kind CategoryKind; sortOrder Int }`, `enum CategoryKind { INCOME EXPENSE }`.
  - `data.ts` exports `BASE_CURRENCIES` (at least `USD`, `EUR`, `GBP`, `SAR`, `AED`, `MYR`, `PKR`, `BDT`) and `BASE_CATEGORIES` (8–12 sensible income/expense entries).
  - `seedBase(prisma: PrismaClient): Promise<void>`: upserts only, so it's idempotent.
  - `assertDemoAllowed(appEnv: string | undefined): void` throws unless the value is exactly `development`, `staging` or `test`.
  - `seedDemo(prisma, appEnv)`: calls the guard, then upserts 2–3 sample rows.
  - `run.ts` CLI: `node dist/prisma/seed/run.js base|demo`. It is compiled into `dist` so the Docker image can run it without dev dependencies.
  - api scripts: `db:migrate` (`prisma migrate dev`), `db:deploy` (`prisma migrate deploy`), `db:seed` (`base` then `demo` via tsx), `db:seed:base`, `db:studio`, `db:check-drift` (`prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url $SHADOW_DATABASE_URL --exit-code`).
  - `global-setup.ts` (e2e): against `DATABASE_URL_TEST`, runs `prisma migrate reset --force --skip-seed`, then `seedBase`.

- [ ] **Step 1: Failing tests**

```ts
test.each(['development', 'staging', 'test'])('allows %s', (e) =>
  expect(() => assertDemoAllowed(e)).not.toThrow(),
);
test.each(['production', 'Production', '', undefined, 'prod'])('refuses %s', (e) =>
  expect(() => assertDemoAllowed(e)).toThrow(/demo seed/i),
);
```

`seed.e2e-spec.ts`: after `seedBase` runs twice, `currency.count()` equals `BASE_CURRENCIES.length` and `defaultCategory.count()` equals `BASE_CATEGORIES.length`.

- [ ] **Step 2:** `pnpm --filter @barakah/api test` → FAIL.
- [ ] **Step 3:** Implement the schema and seeds. **[docker]** Generate the init migration with `pnpm db:migrate --name init` against the local DB. Without Docker, use `prisma migrate diff --from-empty --to-schema-datamodel … --script` into the migration folder.
- [ ] **Step 4:** Unit tests PASS. **[docker]** `pnpm test:e2e` → `health` and `seed` specs PASS.
- [ ] **Step 5:** Commit `feat(api): add prisma schema, init migration and idempotent seeds`.

---

### Task 5: `@barakah/web` — Next.js skeleton with runtime config

**Files:**

- Create: `apps/web/{package.json,tsconfig.json,next.config.ts,vitest.config.ts,eslint.config.js,.env.example}`
- Create: `apps/web/src/config/{env.ts,public-config.ts,runtime-config-script.tsx,use-public-config.ts}`, `apps/web/src/app/{layout.tsx,page.tsx}`, `apps/web/src/lib/api.ts`
- Test: `apps/web/src/config/public-config.test.ts`, `apps/web/src/lib/api.test.ts`

**Interfaces:**

- Consumes: `parseEnv`, `AppEnvSchema`, `HealthResponseSchema` (Task 2).
- Produces:
  - `WebEnvSchema`: `APP_ENV`, `PORT` (default 3000), `API_INTERNAL_URL` (server-to-API, e.g. `http://api:4000` in compose), `API_PUBLIC_URL` (browser-to-API, e.g. `https://example.com/api` or `http://localhost:4000/api`).
  - `type PublicConfig = { apiUrl: string; appEnv: AppEnv }`. `getPublicConfig(): PublicConfig` (server only).
  - `serializePublicConfig(c: PublicConfig): string` returns the JSON with `<`, `>`, `&`, U+2028 and U+2029 escaped as `\uXXXX`.
  - `<RuntimeConfigScript/>` in the root layout renders `window.__BARAKAH_CONFIG__ = <serialized>`. The client hook `usePublicConfig(): PublicConfig` reads it.
  - `fetchHealth(baseUrl: string): Promise<HealthResponse | null>` returns null on network error or schema mismatch.
  - The home page (server component, `dynamic = 'force-dynamic'`) shows "Barakah Budget", the API status and the version from `fetchHealth(API_INTERNAL_URL)`.
  - `next.config.ts`: `output: 'standalone'`, `outputFileTracingRoot` = repo root, `transpilePackages: ['@barakah/shared']`.
- `.env.example`: `APP_ENV=development`, `PORT=3000`, `API_INTERNAL_URL=http://localhost:4000/api`, `API_PUBLIC_URL=http://localhost:4000/api`.

- [ ] **Step 1: Failing tests**

```ts
test('serializePublicConfig escapes', () => {
  const s = serializePublicConfig({
    apiUrl: '</script><script>alert(1)</script>\u2028',
    appEnv: 'staging',
  });
  expect(s).not.toMatch(/<|>|\u2028/);
  expect(JSON.parse(s)).toEqual({
    apiUrl: '</script><script>alert(1)</script>\u2028',
    appEnv: 'staging',
  });
});
test('fetchHealth returns null on bad payload', async () => {
  /* stub fetch → {status:'nope'} */ expect(await fetchHealth('http://x')).toBeNull();
});
test('fetchHealth returns null on network error', async () => {
  /* stub fetch reject */
});
```

- [ ] **Step 2:** `pnpm --filter @barakah/web test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `pnpm --filter @barakah/web test && pnpm --filter @barakah/web build` → PASS, and `.next/standalone` exists.
- [ ] **Step 5:** Commit `feat(web): add Next.js skeleton with runtime public config`.

---

### Task 6: `pnpm setup` — preflight, env files, worktree isolation, database bootstrap

**Files:**

- Create: `scripts/package.json` (`@barakah/scripts`; deps `pg`, `picocolors`; devDeps `vitest`), `scripts/vitest.config.ts`
- Create: `scripts/setup.mjs`, `scripts/lib/{preflight.mjs,env-files.mjs,worktree.mjs,ports.mjs,db.mjs,docker.mjs,log.mjs,exec.mjs}`
- Create: `deploy/compose.dev.yml` (Postgres 17 user/pass `barakah`, healthcheck, named volume `barakah-dev-pg`; Mailpit)
- Test: `scripts/lib/{preflight,env-files,worktree,ports}.test.mjs`

**Interfaces:**

- Produces (pure, tested):
  - `parseNvmrc(text: string): number` (major); `checkNode(actualVersion: string, requiredMajor: number): { ok: boolean; message?: string }`, where the message includes an OS-appropriate install hint (nvm-windows / fnm / nvm).
  - `checkPnpm(actual: string, packageManagerField: string)`, same shape.
  - `parseEnvFile(text): Map<string,string>`; `mergeEnv(existingText: string | null, exampleText: string, overrides: Record<string,string>): { text: string; addedKeys: string[] }`. When existing is null it returns the example with overrides applied. Otherwise it keeps the existing text verbatim and appends missing keys (override value if given, else the example value). It never changes an existing key.
  - `worktreeSlug(worktreeRoot: string, mainRoot: string): string` returns `'main'` when the roots are equal. Otherwise: basename, NFKD, lowercase, non-`[a-z0-9]` → `_`, collapse/trim `_`, prefix `w_` if it starts with a digit, and truncate to 40 characters + `_` + 6-char hash of the full path when longer.
  - `dbNames(slug): { dev: string; test: string }`.
  - `pickPortOffset(claimedOffsets: number[], isFree: (port: number) => Promise<boolean>): Promise<number>` returns 0 for main. Otherwise it returns the lowest k ≥ 1 not claimed where `isFree(3000+10k)` and `isFree(4000+10k)`, giving up after 50.
  - `readClaimedOffsets(worktreePaths: string[]): number[]` reads `PORT` from each `apps/api/.env`.
- Produces (I/O): `ensureDatabases(adminUrl: string, names: string[])` (CREATE DATABASE if not exists, quoted identifiers); `listDatabases(adminUrl, prefix)`; `dropDatabases(adminUrl, names)`.
- `setup.mjs` flow and flags exactly as spec §6.1 (steps 1–7, `--reset-db`, `--skip-docker`). It is idempotent. Main and worktrees run the same code: `mainRoot` is the first entry of `git worktree list --porcelain`. It writes `apps/api/.env` (PORT, DATABASE_URL, DATABASE_URL_TEST, CORS_ORIGIN) and `apps/web/.env.local` (PORT, API_INTERNAL_URL, API_PUBLIC_URL) via `mergeEnv`. Then it runs `pnpm --filter @barakah/shared build`, `db:deploy` on dev and test, `db:seed` on dev. The summary prints URLs, DB names and `next: pnpm dev`.
- Root `README` quickstart: `corepack enable` → `pnpm setup` → `pnpm dev`. If pnpm is missing, `node scripts/setup.mjs` runs `corepack enable` itself and re-executes.

- [ ] **Step 1: Failing tests**
  - `mergeEnv keeps existing values`: existing `A=custom\n`, example `A=1\nB=2\n` → text contains `A=custom` and `B=2`, `addedKeys` is `['B']`. A second identical call → `addedKeys` is `[]`.
  - `worktreeSlug …`: `('E:/x/barakah-budget','E:/x/barakah-budget')` → `'main'`; `'Feat Budgets.v2'` → `'feat_budgets_v2'`; `'123-fix'` → `'w_123_fix'`; a 90-character name gives ≤ 47 characters, and two long names differing only at the end give different slugs; `dbNames(slug).test.length ≤ 63` for all.
  - `pickPortOffset skips claimed and busy`: claimed `[1]`, port 3020 busy → returns `3`.
  - `checkNode('v20.11.0', 22)` → `ok:false` and the message mentions `22`. `checkNode('v22.14.0', 22)` → `ok:true`.
- [ ] **Step 2:** `pnpm --filter @barakah/scripts test` → FAIL.
- [ ] **Step 3:** Implement the libs and `setup.mjs`.
- [ ] **Step 4:** Tests PASS. **[docker]** Run `pnpm setup` twice in the main checkout: the second run reports nothing created, and `pnpm dev` serves `http://localhost:3000` showing API status "up". Create a worktree (`git worktree add ../barakah-budget.worktrees/feat-x -b feat/x`), run `pnpm setup` there: it gets ports 3010/4010 and DB `barakah_dev_feat_x`.
- [ ] **Step 5:** Commit `feat(scripts): add cross-platform pnpm setup with worktree isolation`.

---

### Task 7: Targeted checks, worktree cleanup, release tag helper

**Files:**

- Create: `scripts/test-e2e-changed.mjs`, `scripts/worktree-clean.mjs`, `scripts/release-tag.mjs`, `scripts/lib/{git.mjs,changed-specs.mjs,semver.mjs}`
- Test: `scripts/lib/{changed-specs,semver}.test.mjs`, `scripts/lib/worktree.test.mjs` (extend)

**Interfaces:**

- Produces:
  - `selectChangedE2eSpecs(changedPaths: string[], exists: (p: string) => boolean): string[]`. It normalises `\` to `/`, keeps `apps/api/test/**/*.e2e-spec.ts`, drops non-existent files (deleted or renamed-away), de-duplicates and sorts.
  - `gatherChangedPaths(base = 'origin/develop'): string[]` is the union of `git diff --name-only --diff-filter=ACMR $(git merge-base base HEAD)`, `git diff --name-only` and `git diff --name-only --cached`. If `origin/develop` is missing it falls back to `develop` and warns.
  - `test-e2e-changed.mjs`: with none, prints `No new or modified e2e specs vs origin/develop.` and exits 0. Otherwise it runs `pnpm --filter @barakah/api test:e2e <paths relative to apps/api>` and propagates the exit code.
  - `staleDatabases(existing: string[], liveSlugs: string[]): string[]` returns `barakah_(dev|test)_<slug>` entries whose slug isn't live and isn't `main`. `worktree-clean.mjs` lists them and asks for confirmation (`--yes` skips the prompt) before dropping.
  - `nextVersion(lastTag: string | null, commitSubjects: string[]): string`. With no tag it returns `v0.1.0`; any `!:` or `BREAKING CHANGE` → major (minor while major is 0); `feat` → minor; otherwise patch. `release-tag.mjs` must be run on `main` with a clean tree. It prints the commits since the last tag and the proposed version, and only creates the annotated tag and pushes it with `--yes` or after interactive confirmation.

- [ ] **Step 1: Failing tests**
  - `selectChangedE2eSpecs(['apps\\api\\test\\a.e2e-spec.ts','apps/api/test/gone.e2e-spec.ts','apps/api/src/x.ts','apps/web/test/b.e2e-spec.ts'], p => !p.includes('gone'))` → `['apps/api/test/a.e2e-spec.ts']`. With `[]` → `[]`.
  - `nextVersion('v1.2.3',['fix: a'])` → `'v1.2.4'`; `['feat: b','fix: a']` → `'v1.3.0'`; `['feat!: c']` → `'v2.0.0'`; `('v0.4.0',['feat!: c'])` → `'v0.5.0'`; `(null, [])` → `'v0.1.0'`.
  - `staleDatabases(['barakah_dev_main','barakah_dev_old','barakah_test_old','barakah_dev_live','postgres'], ['live'])` → `['barakah_dev_old','barakah_test_old']`.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** `pnpm --filter @barakah/scripts test` PASS. With no changes on the branch, `pnpm test:e2e:changed` prints the no-specs message and exits 0.
- [ ] **Step 5:** Commit `feat(scripts): add changed e2e runner, worktree cleanup and release tag helper`.

---

### Task 8: Docker images and compose stacks

**Files:**

- Create: `apps/api/Dockerfile`, `apps/web/Dockerfile`, `.dockerignore`
- Create: `deploy/compose.selfhost.yml`, `deploy/compose.server.yml`, `deploy/Caddyfile`, `deploy/.env.example`
- Create: `scripts/lib/compose.test.mjs` (static checks)

**Interfaces:**

- Consumes: api `start`, `dist/prisma/seed/run.js` (Task 4); web standalone output (Task 5).
- Produces:
  - Both Dockerfiles: multi-stage (`pnpm fetch` → `pnpm install --offline --frozen-lockfile` → `turbo build --filter=<app>...` → `pnpm deploy --prod` for api / standalone copy for web). They run as non-root `node`, take build args `APP_VERSION`, `GIT_SHA`, set OCI labels (`org.opencontainers.image.version|revision|source`), and include a `HEALTHCHECK`.
  - The api image contains the Prisma CLI, `prisma/` and compiled seeds. It supports the command `migrate` via `docker-entrypoint.sh`: `migrate` → `prisma migrate deploy && node dist/prisma/seed/run.js base`; `seed-demo` → demo seed; default → `node dist/main.js`.
  - `compose.selfhost.yml` services `caddy`, `web`, `api`, `migrate` (`command: migrate`, `restart: "no"`), `db` (postgres:17, volume `barakah-pg`, healthcheck). `api` depends on `migrate: service_completed_successfully` and `db: service_healthy`. Images are `ghcr.io/${BARAKAH_OWNER}/barakah-{web,api}:${BARAKAH_VERSION:?}`. Only Caddy publishes ports (80/443).
  - `Caddyfile`: `{$BARAKAH_DOMAIN}` routes `handle /api/*` → `api:4000`, everything else → `web:3000`.
  - `compose.server.yml` (used with `-f compose.selfhost.yml -f compose.server.yml` on the VPSs): a `backup` profile service for `pg_dump` into `/opt/barakah/backups`, and log rotation options.
  - `deploy/.env.example`: `BARAKAH_OWNER`, `BARAKAH_VERSION`, `BARAKAH_DOMAIN`, `APP_ENV=production`, `POSTGRES_PASSWORD`, `DATABASE_URL` (refers to `db`), `CORS_ORIGIN`, `API_PUBLIC_URL=https://${BARAKAH_DOMAIN}/api`, each with a comment.

- [ ] **Step 1: Failing test** (`compose.test.mjs`, YAML parsed with `yaml`): selfhost has services `caddy,web,api,migrate,db`. Only `caddy` has `ports`. `api.depends_on.migrate.condition === 'service_completed_successfully'`. Every image ends with `:${BARAKAH_VERSION:?…}`. Every `${VAR}` used in the compose files and Caddyfile appears in `deploy/.env.example`.
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** test PASS.
- [ ] **Step 5 [docker]:** `docker build -f apps/api/Dockerfile .` and the web equivalent succeed. Then, with locally-tagged images, `docker compose -f deploy/compose.selfhost.yml config` validates and `up` reaches healthy `api`.
- [ ] **Step 6:** Commit `feat(deploy): add docker images and self-host/server compose stacks`.

---

### Task 9: GitHub Actions and repo governance

**Files:**

- Create: `.github/workflows/{ci.yml,deploy-staging.yml,release.yml}`, `.github/actions/setup/action.yml` (pnpm + node from `.nvmrc` + cache)
- Create: `deploy/server/remote-deploy.sh` (runs on the VPS), `.github/pull_request_template.md`, `.github/CODEOWNERS`, `.github/ISSUE_TEMPLATE/{bug.yml,feature.yml,config.yml}`, `.github/dependabot.yml`
- Create: `scripts/lib/release-images.mjs`, `scripts/find-release-images.mjs`
- Test: `scripts/lib/release-images.test.mjs`

**Interfaces:**

- `ci.yml`: `on: pull_request` (to develop, main), `push` (develop), `workflow_call`; `permissions: contents: read`. Jobs:
  - `checks`: lint, typecheck, unit tests, build.
  - `e2e`: Postgres 17 service, `db:deploy`, `test:e2e`.
  - `migrations`: `db:check-drift` with shadow DB service.
  - `pr-title`: `amannn/action-semantic-pull-request` on PRs.
  - `main-source`: on PRs to main, fail unless head ref is `develop` or starts with `hotfix/`.
  - `docker`: build both images (push only on non-PR runs; also push on PRs from same-repo `hotfix/*` heads with `packages: write`). Fork PRs never get secrets.
- `deploy-staging.yml`: `on: push: develop` + `workflow_dispatch` (input `ref`); `concurrency: staging`; `environment: staging`. It calls `ci.yml`, builds and pushes `sha-<sha>` (+ `develop` on develop), then SSHs (`appleboy/ssh-action` or plain `ssh` with `STAGING_SSH_KEY`, `STAGING_HOST`) to run `remote-deploy.sh <tag> staging`.
- `remote-deploy.sh <image-tag> <staging|production>`: writes `.env` from stdin (secrets passed via SSH stdin, never as args), `pg_dump` to `backups/predeploy-<ts>.sql.gz`, `compose pull`, `compose run --rm migrate`, (staging only) `compose run --rm api seed-demo`, `compose up -d`, then polls `https://$BARAKAH_DOMAIN/api/health` for up to 120 s until `version` equals the tag, exiting non-zero otherwise.
- `release.yml`: `on: push: tags: ['v*.*.*']`; checks the tag commit is reachable from `origin/main`. `find-release-images.mjs` returns `sha-<parent2>`, failing with the spec §11 message if the merge commit has no second parent, the trees differ, or the images are missing (checked with `docker manifest inspect`). Then `docker buildx imagetools create` tags `vX.Y.Z` and `latest`; `softprops/action-gh-release` publishes the changelog (conventional commits since the previous tag) and attaches `deploy/compose.selfhost.yml`, `deploy/Caddyfile`, `deploy/.env.example`. Job `deploy-production` has `environment: production` (required reviewer set in repo settings) and runs `remote-deploy.sh vX.Y.Z production`.
- Pure helper: `selectReleaseSource({ parents: string[], tagTree: string, parentTrees: Record<string,string> }): { sha: string } | { error: string }`.

- [ ] **Step 1: Failing tests:**
  - One parent → `{error: /merge commit/}`.
  - Two parents whose second-parent tree equals the tag tree → `{sha: parents[1]}`.
  - Trees differ → `{error: /tree/}`.
- [ ] **Step 2:** FAIL → **Step 3:** implement helper + workflows + templates. The PR template has checkboxes for: lint/typecheck/test:changed/test:e2e:changed run, manually verified, docs updated, migration is expand/contract-safe (if any).
- [ ] **Step 4:** Tests PASS. `npx actionlint` (or the `rhysd/actionlint` Docker image) reports no errors. `shellcheck deploy/server/*.sh` is clean (run in CI if not available locally).
- [ ] **Step 5:** Commit `ci: add CI, staging deploy and tag-driven release pipelines`.

---

### Task 10: Server bootstrap

**Files:**

- Create: `deploy/server/bootstrap.sh`, `deploy/server/backup-cron.sh`

**Interfaces:**

- `bootstrap.sh` (as root, Ubuntu 24.04, idempotent, `set -euo pipefail`):
  - Installs Docker Engine + the compose plugin from Docker's apt repo.
  - Creates user `deploy` (in the docker group), installs the public key from `$1` or `DEPLOY_PUBKEY`.
  - UFW allow 22/80/443, enables unattended-upgrades.
  - Creates `/opt/barakah` (`deploy:deploy`, 750) and `/opt/barakah/backups`, then copies the compose files, Caddyfile and `remote-deploy.sh` there.
  - Installs `/etc/cron.d/barakah-backup` to run `backup-cron.sh` daily at 03:15.
- `backup-cron.sh`: `pg_dump` via `docker compose exec -T db` → `backups/nightly-<date>.sql.gz`, deletes nightly dumps older than 14 days, and leaves a commented `# TODO off-site copy` hook.

- [ ] **Step 1:** Write both scripts. **Step 2:** `shellcheck` clean (CI job `shellcheck` added to `ci.yml`). **Step 3:** Commit `feat(deploy): add VPS bootstrap and nightly backups`.

---

### Task 11: Documentation set

**Files:**

- Create: `README.md`, `CONTRIBUTING.md`, `LICENSE` (MIT, holder "Barakah Budget contributors", 2026; README states the license is pending owner confirmation), `SECURITY.md`, `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1, by link + short summary)
- Create: `docs/{architecture.md,getting-started.md,environments.md,workflow.md,database.md,self-hosting.md}`
- Create: `docs/runbooks/{provision-server.md,deploy.md,rollback.md,restore.md,rotate-secrets.md,github-settings.md}`
- Create: `docs/adr/{0001-monorepo-pnpm-turbo.md,0002-nestjs-api.md,0003-postgres-prisma.md,0004-nextjs-web-runtime-config.md,0005-vitest.md,0006-vps-compose-caddy.md,0007-branching-and-merge-strategy.md,0008-build-once-promote.md,0009-worktree-isolation.md}`

**Content requirements:**

- `workflow.md` reproduces spec §9 exactly (the team's 6-step workflow, merge rules, hotfix flow, branch naming) and §10 (worktree layout, `git worktree add` examples, `pnpm setup` per worktree, ports/DB naming table, `pnpm worktree:clean`, `git worktree prune`, Windows notes: `core.longpaths`, short paths, Defender exclusion).
- `github-settings.md` lists the manual repo settings the pipelines assume:
  - Rulesets for `develop` (squash only, required checks) and `main` (merge commit only, required checks).
  - Tag ruleset `v*`.
  - Environments `staging` / `production` (required reviewer) with their secrets: `*_SSH_KEY`, `*_HOST`, `*_ENV_FILE`.
  - GHCR package visibility set to public, private vulnerability reporting enabled.
- `self-hosting.md`: install, upgrade (`BARAKAH_VERSION`), backup and restore, with commands only from Task 8 files.
- `README.md` and `CONTRIBUTING.md` link `docs/islamic-principles.md` (already written).
- `rollback.md`: redeploy the previous tag with `remote-deploy.sh vPrev production`, and explain why that's safe (expand/contract).
- ADRs use the format: Context / Decision / Alternatives / Consequences, drawn from spec §4.

- [ ] **Step 1:** Write the docs. **Step 2:** `pnpm format` and `pnpm lint` pass, and every relative link in `docs/` resolves (`npx markdown-link-check` or a small check in `scripts`). **Step 3:** Commit `docs: add project, workflow, environment and operations documentation`.

---

### Task 12: End-to-end verification

- [ ] `pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck && pnpm test && pnpm build` → all PASS.
- [ ] **[docker]** From a fresh clone: `corepack enable && pnpm setup && pnpm dev`, and the home page shows API "up". Then `pnpm test:e2e` PASS. Then a worktree `pnpm setup` gets offset ports and its own DBs.
- [ ] Report which **[docker]** and shellcheck/actionlint steps were verified locally and which are left to CI.
- [ ] Use superpowers:finishing-a-development-branch. The target branch is `develop`, merged via a squash PR once a GitHub remote exists.
