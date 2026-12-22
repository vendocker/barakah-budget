# Domain split (landing · app · docs) and Fumadocs — design

**Date:** 2026-12-22 · **Status:** Approved by owner 2026-12-22 · **Part 1 of 4** of the pricing-plan roadmap

## Why

Barakah Budget will be sold three ways, all from one codebase:

| Plan         | Price                                         | Who runs it                                          | Where                                       |
| ------------ | --------------------------------------------- | ---------------------------------------------------- | ------------------------------------------- |
| **Free**     | 0৳                                            | The user, installed from GitHub with one command     | User's own server                           |
| **Lifetime** | 1000৳ once                                    | We install it for them, then no further relationship | Only the user's own server, domain and mail |
| **Cloud**    | 200৳/1 mo · 500৳/3 mo · 1000৳/6 mo · 2000৳/yr | We run it                                            | `app.mydomain.com`, one shared instance     |

Users with no server or domain of their own are pointed to Cloud; Lifetime never runs on our infrastructure.

Our public presence therefore needs three faces on separate hosts:

- `mydomain.com`: marketing landing page (later: pricing, Lifetime order form)
- `app.mydomain.com`: the product (login, register, dashboard, accounts, categories, transactions) and its API
- `docs.mydomain.com`: documentation built with Fumadocs

The key requirement the split serves: a Free or Lifetime install must contain **only the product**. No landing page, no pricing, no "buy Cloud" button on a customer's server. Keeping the landing and docs in separate apps makes that true by construction instead of by hiding routes.

### Roadmap (separate designs, in this order)

1. **This document:** split landing / app / docs onto separate apps and hosts; add Fumadocs.
2. One-command installer (`curl -fsSL https://mydomain.com/install.sh | sh`) for Free and Lifetime.
3. Cloud subscriptions and bKash/Nagad payments, switched on by an env flag only on our Cloud instance.
4. Lifetime order form and setup process (manual install by our team at first).

Also on the roadmap, order to be decided with the owner: **bring the live app's features over and migrate its users.** The app real users use today is a separate codebase (`dev-taki/barakah-budget`: React + Vite PWA on Supabase, with household and personal ledgers, Necessity/Need/Want checks, savings sectors, reminders, phone/Google login). Owner's decision 2026-12-22: this repository (Next.js + NestJS) is the product going forward, should match that app, and the live app's users and data will be migrated into it. That is its own design: feature parity, then a Supabase → PostgreSQL data and auth migration with a cutover plan.

**Parity rule (owner, 2026-12-22):** until the migration is done, the product's features must be **exactly the same** as the live dev-taki app: same features, same behaviour, no additions or "improvements". Improvements start only after the migration. Parts 1–4 must therefore not change the product's features. This part only moves the landing page out, adds docs and changes hosting.

**Loading and speed (owner, 2026-12-22), the one deliberate exception to parity:**

- **No visible "Loading…" text, anywhere.** Every loading state shows a shadcn `Skeleton` shaped like the content that is coming. dev-taki shows "Loading…" text in several places (AuthGate, ledger layout, savings, reminder settings); the parity work replaces those with skeletons.
- **Screen readers still get text:** a visually hidden status line stays for accessibility, as `apps/web/src/app/(app)/loading.tsx` already does.
- **The product will be a PWA,** as dev-taki is: installable, an app shell cached for fast repeat loads, and web push for reminders. Fast loading is a requirement. The PWA comes with the feature-parity work, since this part does not change the product. Only `app.` (and self-hosted installs) is a PWA, never the landing site or docs.

## Goals

- Three Next.js apps in the monorepo: `apps/site` (landing), `apps/web` (product, unchanged name), `apps/docs` (Fumadocs).
- Shared look (design tokens, fonts, logo/brand, language switcher, i18n plumbing) lives in one shared package, so the three apps look like one product.
- The shadcn/ui foundation (Tailwind 4, dev-taki's theme and components) lives in that package, ready for the feature-parity screens. No existing screen is converted yet.
- Our servers serve the three hosts; the API stays at `app.mydomain.com/api`.
- Self-host (Free/Lifetime) stays a **single domain**: product + API on `BARAKAH_DOMAIN`, exactly as today. No new DNS records for self-hosters.
- The language choice carries across `mydomain.com`, `app.mydomain.com` and `docs.mydomain.com`.
- Docs site renders the existing `docs/` Markdown and has sections ready for user-facing guides.
- Local dev: `pnpm dev` starts all three apps plus the API.

## Non-goals (this part)

- The installer, pricing page content, payments, subscription gating, Lifetime order form (parts 2–4).
- Writing the user guide or install guide content (sections are created with a placeholder page each; content comes with parts 2–3).
- Bangla translation of the docs (structure should not block adding it later via Fumadocs i18n).
- Visual redesign: the landing page moves as-is.

## Anti-goals (would be failure even if it "works")

- Marketing/pricing UI reachable on a self-hosted install.
- Self-hosters forced to configure more than one domain.
- Session cookie widened to `.mydomain.com` (the product's session must stay host-only on the app host).
- Moving `docs/` files so that existing links in README/GitHub break.
- The three apps drifting into three different looks.

## Constraints (from the current code)

- Today one Next.js app (`apps/web`) serves landing (`app/page.tsx`, `components/landing/runway-calculator.tsx`, `lib/runway.ts`) and product (`app/(app)/…`, `app/(auth)/…`). Styling is one 1278-line `app/globals.css`. Brand: `components/brand.tsx`. i18n: `src/i18n/*` with typed `en.ts`/`bn.ts`, a test that fails on missing `bn` keys, cookie `barakah_lang` set client-side in `i18n/client.tsx` (`persistLocale`) with no `domain` attribute.
- Session cookie (`apps/api/src/auth/cookies.ts`): host-only, `SameSite=Lax`, `httpOnly`. API CORS: single `CORS_ORIGIN` with credentials (`app.factory.ts`).
- Root layout derives `metadataBase` from `API_PUBLIC_URL` origin (`app/layout.tsx`).
- Edge redirect for signed-out users: `src/proxy.ts`, matcher on product routes.
- Deploy: `deploy/compose.selfhost.yml` (caddy, web, api, migrate, db) + `compose.server.yml` overlay for our servers; `deploy/Caddyfile` routes `/api/*` → api, rest → web on `{$BARAKAH_DOMAIN}`. Images `barakah-web`, `barakah-api` built in `ci.yml` (job `docker`), retagged without rebuild in `release.yml` (build once, promote — ADR 0008). Release assets: `compose.selfhost.yml`, `Caddyfile`, `env.example`.
- Dev: `scripts/setup.mjs` writes `apps/api/.env` and `apps/web/.env.local`; ports from `scripts/lib/ports.mjs` (web 3000 / api 4000, +10 per worktree offset). `apps/web/scripts/next-dev.mjs` starts Next on `PORT`.
- Fumadocs 17 (`fumadocs-core`, `fumadocs-ui`) requires Next 16 and React ≥19.2 — matches the repo (Next 16.5.3, React 19.3.1). `fumadocs-mdx` 16.x supports Next 16. Fumadocs UI is Tailwind-based; the product uses hand-written CSS.
- Workflow: feature branches from `develop`, squash-merged (ADR 0007). Node 22, pnpm 10, Turbo, Vitest, ESLint, Prettier.

## Approaches considered

1. **Separate apps (chosen).** `apps/site`, `apps/web`, `apps/docs`, plus a shared UI package. Self-host ships only `web` + `api`. Cost: extracting shared CSS/brand/i18n plumbing; one more Docker image per extra app.
2. **One app, host-based routing.** `apps/web` shows landing on `mydomain.com` and the product on `app.mydomain.com` via `proxy.ts`. Least change, but every self-host install carries the marketing pages and needs extra rules to hide them; host-based rewrites are a source of subtle link/redirect bugs. Rejected because it contradicts the "no relationship after install" promise of Free/Lifetime.
3. **Docs inside the product app at `/docs`.** Rejected: Fumadocs' Tailwind styles would mix with the product's hand-written CSS, and docs would ship in every self-host install.

Owner picked approach 1.

## Design

### Repository layout

```
apps/
  site/        NEW  Next.js — landing at "/" (moved from apps/web)
  web/              Next.js — product only: /login, /register, /dashboard, /accounts, /categories, /transactions
  docs/        NEW  Next.js + Fumadocs — reads ../../docs
  api/              unchanged
packages/
  ui/          NEW  shared design tokens/base CSS, fonts, Brand/BrandLogo, LanguageSwitcher,
                    LanguageModal, i18n plumbing (config, client/server helpers, formatters)
  shared/           unchanged (Zod schemas, env parsing, session cookie name)
```

- **What moves to `apps/site`:** `app/page.tsx`, `components/landing/*`, `lib/runway.ts` (+ its test), the landing strings (`t.landing`, home meta), `opengraph-image.tsx` (the marketing OG image), the landing's API health indicator (server-side fetch to `API_INTERNAL_URL`, unchanged behaviour).
- **What stays in `apps/web`:** everything under `(app)` and `(auth)`, ledger components, API clients, `proxy.ts`.
- **`apps/web` at `/`:** no landing any more. `/` redirects to `/dashboard` (signed in) or `/login` (signed out). Same on self-host.
- **Links from `site` to `web`:** "Sign in" / "Create account" point to `${APP_URL}/login` and `${APP_URL}/register`.
- **i18n:** plumbing lives in `packages/ui`. The builder may keep one shared dictionary or split per app. Either way, the existing guarantee must hold in every app: TypeScript and a unit test fail if a key is missing from `bn`.

### Shared look

`packages/ui` has two layers:

1. **Today's look, moved as-is:** the current design tokens and base styles from `globals.css`, the three `next/font` definitions, the brand and language components. Existing pages (landing, login, register, dashboard, accounts, categories, transactions) keep their current hand-written CSS and dark look in this part. App-specific styles (ledger tables, landing hero, runway calculator) stay in their apps.
2. **shadcn/ui foundation (owner decision 2026-12-22):** the shared component library future screens are built with. It copies the live dev-taki app's setup (`components.json`, `src/index.css`, `src/components/ui/*`):
   - shadcn "new-york" style, Tailwind 4, lucide icons, `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css`
   - **theme (owner, 2026-12-22): dark by default, with a light option.**
     - Dark is this repo's existing obsidian-forest palette mapped onto shadcn tokens: background `#090f0d`, card `#111b17`, foreground `#eee8da`, primary `#4cc495` (text on it `#090f0d`), muted `#1b2b25`, muted text `#a9ae9f`, border `#213530`, savings `#d9ad5b`, spending `#e8866b`.
     - Light palette (approved 2026-12-22), parchment-based, same meanings as dark: background `#f6f1e6`, card `#fffdf8`, foreground `#14231d`, primary `#177a54` (text on it `#f4ecda`), muted `#e9e2d2`, muted text `#5b6458`, border `#dcd3c0`, savings `#9a6d1e`, spending `#b4532f`. The owner rejected dev-taki's light green.
     - This is the second deliberate exception to parity, after skeletons: dev-taki only has its light green theme.
     - In this part, `theme.css` defines both palettes (dark on `:root`, light under a `.light` class on `<html>`).
     - The in-app switch arrives with the parity work, together with a `barakah_theme` cookie handled like `barakah_lang`, so the server renders the right theme with no flash.
   - dev-taki's three components as they are: `Button`, `Input`, `ConfirmDialog`. `ConfirmDialog`'s "Cancel" comes from our dictionary (`t.common.cancel`) instead of react-i18next.
   - shadcn's `Skeleton` component, themed with the muted colour.
   - a `components.json` so `shadcn add` puts new components in `packages/ui`

   No existing page is converted in this part. Screens are rebuilt with these components during the feature-parity work, matching dev-taki. Owner rejected converting every screen now, because parity would redo them.

Rules that keep the two layers apart until then:

- **No Tailwind preflight in `site` and `web`.** They import only Tailwind's theme and utilities layers, so the CSS reset cannot change today's pages.
- **Separate theme variables.** The shadcn theme's own variables are namespaced (`--ui-*`, exposed to Tailwind as `--color-background`, `--color-primary`, …). They never overwrite the existing `--border`, `--bg`, `--text` and similar variables.
- **Docs follow the future look.** `apps/docs` (Tailwind with preflight, as Fumadocs needs) maps Fumadocs' colour variables to the same shadcn theme: dark by default, with Fumadocs' built-in light/dark toggle. Pixel-identical Fumadocs chrome is not required.

### Language across hosts

- New optional env `COOKIE_DOMAIN` for `site`, `web` and `docs` (e.g. `.mydomain.com`). When set, `persistLocale` writes `barakah_lang` with `domain=${COOKIE_DOMAIN}`. When unset (self-host, local dev), behaviour is unchanged: host-only. Local dev on `localhost` shares cookies across ports anyway.
- The value reaches the browser through the existing runtime-config mechanism (`config/public-config.ts`, read at request time, so one image serves every environment).
- The "language dismissed" flag in `localStorage` is per-host. Acceptable: with the cookie shared, the modal won't show on the second host because `hasLocaleChoice()` reads the cookie.
- `docs` (my call): UI chrome and content stay English for now, with no language switcher and no cookie-driven translation. The docs app neither reads nor overwrites `barakah_lang`, so the choice made on site/app survives a visit to docs. When Bangla docs arrive, use Fumadocs' routed i18n (`/bn/...`), not a cookie-driven custom provider.
- **The session cookie is not touched.** It stays host-only on `app.mydomain.com`.

### Env per app

| App    | New / changed env                                                                                                                                              |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site` | `APP_ENV`, `PORT`, `API_INTERNAL_URL` (health indicator), `APP_URL` (e.g. `https://app.mydomain.com`), `DOCS_URL`, `SITE_URL` (metadataBase), `COOKIE_DOMAIN?` |
| `web`  | existing + `COOKIE_DOMAIN?`, `DOCS_URL?` (optional "Help" link; hidden when unset). `metadataBase` keeps coming from `API_PUBLIC_URL` origin.                  |
| `docs` | `APP_ENV`, `PORT`, `SITE_URL`, `APP_URL`, `COOKIE_DOMAIN?`                                                                                                     |
| `api`  | unchanged. On our servers `CORS_ORIGIN=https://app.mydomain.com`.                                                                                              |

All validated with Zod at request time, like `apps/web/src/config/env.ts`.

### Docs site (`apps/docs`)

- Fumadocs (`fumadocs-core`, `fumadocs-ui`, `fumadocs-mdx`) with its own Tailwind setup, isolated to `apps/docs`.
- **Content source:** the existing `docs/` folder stays where it is; `apps/docs` reads it (`../../docs`). Exclude `docs/superpowers/**` (internal plans and specs).
- **Navigation, three sections:**
  - **User guide**: new placeholder page in `docs/guide/`
  - **Install & self-host**: `docs/self-hosting.md` + placeholder for the installer (part 2)
  - **Developers**: getting-started, workflow, environments, architecture, database, runbooks, ADRs
- Section order and titles via Fumadocs `meta.json` files inside `docs/`. Any frontmatter added to existing `.md` files must keep them readable on GitHub.
- Relative links between `.md` files must work both on GitHub and on the docs site.
- Links that leave `docs/` (e.g. `docs/runbooks/rotate-secrets.md` → `../../SECURITY.md`), my call: the docs site rewrites them to GitHub URLs on the repo's default branch. The repo URL comes from one config value, defaulting to `https://github.com/KhalidHasan03/barakah-budget`. Part 2's installer will reuse the same value.
- Built-in Fumadocs search (local, no external service).
- Header links: logo → `SITE_URL`, "Open app" → `APP_URL`.

### Hosting and deploy

- **Self-host (Free/Lifetime): unchanged.** `compose.selfhost.yml` and `deploy/Caddyfile` keep serving `web` + `api` on `BARAKAH_DOMAIN`. Release assets stay the same three files. No `site` or `docs` image is referenced.
- **Our servers (staging/production):** `compose.server.yml` adds `site` and `docs` services and mounts a server Caddyfile (e.g. `deploy/Caddyfile.server`) with three site blocks:
  - `{$BARAKAH_SITE_DOMAIN}` → `site:3000`
  - `{$BARAKAH_DOMAIN}` (the app host) → `/api/*` → `api:4000`, rest → `web:3000`
  - `{$BARAKAH_DOCS_DOMAIN}` → `docs:3000`

  New env in `deploy/.env.example`, marked "servers only": `BARAKAH_SITE_DOMAIN`, `BARAKAH_DOCS_DOMAIN`, `COOKIE_DOMAIN`. Optionally redirect `www.` to the site host.

- **Images:** CI `docker` job builds `barakah-site` and `barakah-docs` alongside `barakah-web`/`barakah-api` (same `sha-<commit>` tagging); `release.yml` retags all four; `scripts/find-release-images.mjs` checks all four exist. Dockerfiles follow `apps/web/Dockerfile` (standalone output, healthcheck).
- **Staging:** staging hosts follow the same pattern (e.g. `staging.mydomain.com`, `app.staging.mydomain.com`, `docs.staging.mydomain.com`). Staging deploy is currently skipped until secrets exist, so only config and docs need updating.

### Production and the live app

Owner confirmed (2026-12-22) that real users are on the separate `dev-taki/barakah-budget` app, not on this repository's stack. So this part ships to our servers with no users to move:

- **Env on our servers:** `BARAKAH_DOMAIN` = `app.mydomain.com`, `BARAKAH_SITE_DOMAIN` = `mydomain.com`, `BARAKAH_DOCS_DOMAIN` = `docs.mydomain.com`, `CORS_ORIGIN` = `https://app.mydomain.com`, `API_PUBLIC_URL` = `https://app.mydomain.com/api`.
- **Don't take over the live app's domain.** If the live app currently answers on `mydomain.com` or a subdomain of it, this part must not point that host at the new servers. The host for this stack until migration is set per environment. Redirects from the live app's URLs, session handling and the DNS switch belong to the migration design (see Roadmap), not here.
- `deploy/server/remote-deploy.sh` health check moves to the app host's `/api/health` and also checks the site and docs hosts.
- Rollback: the existing `rollback.md` runbook, extended to the four images and `Caddyfile.server`.

### Local development

- Ports (worktree offset still +10 per worktree): **web 3000** (unchanged, so `CORS_ORIGIN` and existing contributor setups keep working), **site 3001**, **docs 3002**, **api 4000**.
  - Change from the earlier chat sketch, which had site on 3000 and app on 3001. Keeping the app on 3000 avoids breaking existing `.env` files and docs.
- `scripts/setup.mjs` writes `apps/site/.env.local` and `apps/docs/.env.local` from their `.env.example`s, with `APP_URL`/`SITE_URL`/`DOCS_URL` pointing at the local ports. "Never overwrite changed values" behaviour is kept. Final "Ready" output lists all four URLs.
- `pnpm dev` (turbo) runs all four. Each Next app gets a `scripts/next-dev.mjs` like `apps/web`'s, or a shared one.
- `scripts/lib/ports.mjs` gains `site` and `docs` ports; `pickPortOffset` checks all of them are free.

### Testing

- Moved unit tests (runway, i18n) keep passing in their new homes; the i18n missing-key test runs for every app that has a dictionary.
- New unit tests:
  - `persistLocale` with and without `COOKIE_DOMAIN`
  - `web` `/` redirect logic
  - env schemas of `site` and `docs`
  - ports for the new apps
  - setup writing the new env files
- `pnpm lint`, `typecheck`, `test`, `build`, `format:check` cover the new apps (Turbo picks them up via the workspace).
- `build` for `docs` fails on broken internal links if Fumadocs offers that check cheaply. Otherwise the builder adds a link-check test over `docs/`.
- Manual check: `pnpm dev`, then landing on :3001 → "Sign in" → :3000/login. Switch language on the landing and it holds on the app, and is still set after visiting docs (:3002). Docs search finds a runbook.

### Documentation updates

README (quick start URLs, repo table), `docs/architecture.md` (repo table, diagram), `docs/environments.md` (new env), `docs/self-hosting.md` (state explicitly: self-host serves only the app), and a new ADR `0010-separate-site-app-docs.md` recording this decision and the rejected alternatives.

## Left to the builder

- Exact split of `globals.css` between `packages/ui` and the apps; package name (`@barakah/ui` suggested).
- One shared dictionary vs per-app dictionaries (keeping the missing-key guarantee).
- Fumadocs project wiring details (source config, `meta.json` layout, theme variable mapping).
- Whether `site` and `docs` share one `next-dev.mjs`.
- Dockerfile details, healthcheck path for `site`/`docs`.
- Order of PRs. Suggested: (1) `packages/ui` extraction with no behaviour change, (2) `apps/site` + `web` `/` redirect, (3) `apps/docs`, (4) deploy/CI/release, (5) docs/ADR.
