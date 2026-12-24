# Barakah Budget

Mindful, halal-conscious budgeting in **English and বাংলা**. Monorepo with a Next.js web app, a NestJS API, PostgreSQL (Prisma), shared TypeScript packages and documentation.

> **Status:** Accounts, sign-in, the savings runway calculator and the mobile app shell (personal and household ledgers, month bar, menu) are in place. The budget plan, expenses, savings and income screens come next. Content and features follow the [Islamic Principles & Content Policy](docs/islamic-principles.md).

## Repository

| Path                             | What it contains                                |
| -------------------------------- | ----------------------------------------------- |
| `apps/site`                      | Public landing site (port 3001 locally)         |
| `apps/web`                       | Product app (port 3000 locally)                 |
| `apps/docs`                      | Fumadocs documentation site (port 3002 locally) |
| `apps/api`                       | NestJS API (port 4000 locally)                  |
| `packages/ui`, `packages/shared` | Shared interface and application contracts      |

## Quick start (contributors)

Prerequisites: **Node 22** (see `.nvmrc`), **Git**, **Docker Desktop** (or Docker Engine + Compose v2).

```bash
corepack enable        # once per machine (Windows: run in an administrator terminal)
pnpm run setup         # install, env files, Postgres, migrations, demo data
pnpm dev               # web :3000 · site :3001 · docs :3002 · api :4000/api/health
```

No pnpm yet? `node scripts/setup.mjs` does the same and uses pnpm through Corepack.

`pnpm run setup` is safe to run again at any time, and works in every [git worktree](docs/workflow.md#git-worktrees) with its own ports and databases.

### Environment files

`pnpm run setup` writes these from the `.env.example` files and never overwrites values you've changed. To create them by hand, copy each example and adjust as needed. **Never commit them**: they're git-ignored.

`apps/api/.env`:

```dotenv
APP_ENV=development
APP_VERSION=dev
PORT=4000
DATABASE_URL=postgresql://barakah:barakah@localhost:5432/barakah_dev_main
# Wiped on every e2e run: never point this at a database you care about
DATABASE_URL_TEST=postgresql://barakah:barakah@localhost:5432/barakah_test_main
# Must match the web app's origin exactly, or sign-in requests are blocked
CORS_ORIGIN=http://localhost:3000
SESSION_TTL_DAYS=30
AUTH_THROTTLE_LIMIT=10
APP_URL=http://localhost:3000
API_PUBLIC_URL=http://localhost:4000/api
# Sign-in links arrive in Mailpit: http://localhost:8025
SMTP_URL=smtp://localhost:1025
# Google and phone sign-in: see docs/environments.md
```

`apps/web/.env.local`:

```dotenv
APP_ENV=development
PORT=3000
# Server-side calls (inside Docker: http://api:4000/api)
API_INTERNAL_URL=http://localhost:4000/api
# Browser calls; its origin is also used for canonical/OpenGraph URLs
API_PUBLIC_URL=http://localhost:4000/api
```

If the web app says it can't reach the server, check that the API is running on the port in `API_PUBLIC_URL`, and that `CORS_ORIGIN` matches the address in your browser. After pulling API changes, restart `pnpm dev`; if it names a missing variable, run `pnpm run setup` again: it adds the new ones.

### Building

`pnpm build` needs network access the first time: `next/font` downloads Fraunces, Instrument Sans and Noto Sans Bengali from Google Fonts at build time and serves them from your own domain.

## Languages

The whole interface is available in English and Bangla (বাংলা).

- On a first visit, a dialog asks which language to use. The choice is saved in the `barakah_lang` cookie (read by the server, so pages render in the right language with no flicker) and in `localStorage`.
- The **EN | বাংলা** switch in the header (in the menu once signed in) changes the language in place, without losing what you've typed. Signed-in users keep their language in their profile, so it follows them to other devices.
- Text lives in typed dictionaries: `packages/ui/src/i18n/en.ts` and `bn.ts`. TypeScript and the i18n unit test both fail if a key is missing from `bn.ts`. API validation messages are translated through the `api` map.
- On the landing page, amounts use Latin digits in both languages (for example `1,50,000.50৳`). The signed-in screens follow the design: Bangla digits in Bangla.

## Self-hosting

Run a released version with Docker, no source code needed: see [docs/self-hosting.md](docs/self-hosting.md).

## Everyday commands

| Command                  | What it does                                             |
| ------------------------ | -------------------------------------------------------- |
| `pnpm dev`               | Web, landing site, docs and API in watch mode            |
| `pnpm lint`              | ESLint across the workspace                              |
| `pnpm typecheck`         | TypeScript checks                                        |
| `pnpm test:changed`      | Unit tests affected by your branch (vs `origin/develop`) |
| `pnpm test:e2e:changed`  | Only the backend e2e specs your branch added or modified |
| `pnpm test` / `test:e2e` | Full unit / e2e suites (CI runs these)                   |
| `pnpm db:migrate`        | Create a migration after editing `schema.prisma`         |
| `pnpm db:seed`           | Reload base + demo data into your dev database           |
| `pnpm worktree:clean`    | Drop databases left behind by deleted worktrees          |
| `pnpm release:tag`       | Maintainers: tag a release on `main`                     |

## Documentation

- [Getting started](docs/getting-started.md) · [Workflow & worktrees](docs/workflow.md) · [Environments](docs/environments.md)
- [Architecture](docs/architecture.md) · [Database](docs/database.md) · [Self-hosting](docs/self-hosting.md)
- [Runbooks](docs/runbooks/README.md) · [Architecture decisions](docs/adr/README.md) · [Islamic principles](docs/islamic-principles.md)
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md)

## License

[MIT](LICENSE) — **pending owner confirmation** before the first release.
