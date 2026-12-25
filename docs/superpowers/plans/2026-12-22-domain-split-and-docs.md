# Domain split (site · app · docs) and Fumadocs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the landing page into its own app (`apps/site`), make `apps/web` product-only, add a Fumadocs docs app (`apps/docs`) reading `docs/`, share the look through `packages/ui`, and serve the three on separate hosts on our servers while self-host stays app-only on one domain.

**Architecture:** Three Next.js 16 apps in the pnpm/Turbo workspace. A source-only `@barakah/ui` package (compiled by each app via `transpilePackages`) holds design tokens, base CSS, fonts, brand, language switcher/dialog and the i18n plumbing plus the single shared dictionary. Our servers add `site` and `docs` services and a three-host `Caddyfile.server`. Self-host compose files and release assets are unchanged.

**Tech Stack:** Next.js 16.5.3, React 19.3.1, TypeScript 6, Zod 4, Vitest 5, Tailwind 4, shadcn/ui ("new-york", copied from dev-taki), Fumadocs 17 (`fumadocs-core`, `fumadocs-ui`) + `fumadocs-mdx` 16, Caddy 2, Docker Compose, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-22-domain-split-and-docs-design.md`

## Global Constraints

- **Parity rule:** no product feature or behaviour changes in `apps/web` beyond what this plan names. That covers `/` now redirecting, and the language cookie optionally gaining a `domain`. The spec's optional in-app "Help" link (`DOCS_URL` in `web`) is **dropped** under this rule.
- Node `>=22.14 <23`, pnpm `10.34.10`, exact versions in `package.json` (`save-exact=true`). Fumadocs deps must accept Next 16 / React 19.
- Self-host stays single-domain: `deploy/compose.selfhost.yml` services stay exactly `api, caddy, db, migrate, web`. `deploy/Caddyfile` is unchanged. Release assets stay `compose.selfhost.yml`, `Caddyfile`, `env.example`.
- Session cookie (`apps/api/src/auth/cookies.ts`) is not touched.
- shadcn foundation only: no existing page is converted. `site` and `web` load Tailwind **without preflight**. shadcn theme variables are namespaced `--ui-*` and never redefine existing CSS variables (`--bg`, `--border`, `--text`, …). Existing pages must look exactly as before.
- shadcn components are copied from dev-taki (`/Users/Shared/study/barakah-budget/src/components/ui/`, `src/lib/utils.ts`, `src/index.css`, `components.json`; github `dev-taki/barakah-budget`), with only the import paths and the i18n call adapted.
- Dev ports (+10 per worktree offset): web **3000**, site **3001**, docs **3002**, api **4000**.
- Env is read at request time (build once, promote). No env value may be baked into an image, except the docs repo URL used when compiling Markdown.
- Docs content stays in `docs/`. `docs/superpowers/**` is never published. Existing relative links must keep working on GitHub (`scripts/lib/doc-links.test.mjs` stays green).
- Docs repo URL default: `https://github.com/vendocker/barakah-budget`, branch `develop`.
- i18n guarantee holds: TypeScript and a unit test fail when a key is missing from `bn`.
- `next/font` and Next 16 APIs: read `node_modules/next/dist/docs/` before writing Next code (see `apps/web/AGENTS.md`). For Fumadocs, follow the installed version's docs: the names in Task 6 are the intended ones, so verify them against v17.
- No visible "Loading…" text in any UI: loading states use `Skeleton` plus visually hidden status text. Existing `apps/web/src/app/(app)/loading.tsx` already complies; keep it.
- Work on a branch from `develop`, e.g. `feat/domain-split-docs`; conventional commit messages.

## Review Focus

1. **Language picked on the landing, then app opened:** the app renders in that language with no first-visit dialog. In dev, cookies are shared by host across ports. On servers this needs `COOKIE_DOMAIN`. Test: Task 1 `localeCookieString` with domain, and Task 4 layout passes `cookieDomain`.
2. **`COOKIE_DOMAIN` set to a bad value** (`mydomain.com` without a dot, `https://…`, empty string): empty means unset, and anything else invalid fails env validation at startup instead of silently writing a cookie browsers drop. Test: Task 1 `CookieDomainSchema`.
3. **Self-host install pulls the new release:** it still has exactly the same services and needs no new env. Test: Task 7 compose tests (existing service list unchanged; server-only vars only referenced by server files).
4. **A doc links outside `docs/`** (`../../SECURITY.md`) or into `docs/superpowers`: the first becomes a GitHub URL, the second is forbidden. Test: Task 6 `repoLinkFor`, and Task 8 doc-links addition.
5. **Tailwind added to `web`/`site`:** existing pages look pixel-for-pixel the same (no preflight reset, no variable clash). Test: Task 2b Step 4 visual comparison, and a unit test that `theme.css` defines no unprefixed custom property.
6. **Signed-in user opens `app.mydomain.com/`** → their household, personal ledger or onboarding (`homeTarget`). Signed-out → `/signin`, never a 404 or the old landing. Test: `apps/web/src/app/page.test.tsx` (#31).

---

### Task 1: `@barakah/ui` package with the i18n plumbing

Moves i18n from `apps/web/src/i18n` into a shared package, with cookie-domain support. No visible change.

**Files:**

- Create: `packages/ui/package.json`, `packages/ui/tsconfig.json`, `packages/ui/eslint.config.js`, `packages/ui/vitest.config.ts`
- Move (git mv) `apps/web/src/i18n/{config,format,en,bn,dictionaries,server}.ts` and `client.tsx` → `packages/ui/src/i18n/`
- Create: `packages/ui/src/i18n/cookie.ts`, `packages/ui/src/i18n/cookie.test.ts`
- Move: dictionary/config/format tests from `apps/web/src/i18n/i18n.test.ts` → `packages/ui/src/i18n/i18n.test.ts`. The "translation helpers" and "Bangla translates every message the API can send" tests stay in `apps/web/src/i18n/translate.test.ts` (rename of the remainder).
- Modify: `packages/shared/src/env.ts` (+ `env.test.ts`): add `CookieDomainSchema`
- Modify: every `apps/web` import of `../i18n/...` except `translate.ts`; `apps/web/next.config.ts` (`transpilePackages: ['@barakah/shared', '@barakah/ui']`); `apps/web/package.json` (dep `"@barakah/ui": "workspace:*"`)

**Interfaces:**

- Produces, `@barakah/ui` exports (source files, no build step). Package `exports` map:
  - `./i18n/config` → `src/i18n/config.ts`
  - `./i18n/format`
  - `./i18n/dictionaries` (exports `dictionaries`, `Dictionary`, `en`, `bn`)
  - `./i18n/server`
  - `./i18n/client`
  - later tasks add `./brand`, `./language-switcher`, `./language-modal`, `./fonts`, `./styles/tokens.css`, `./styles/base.css`
- `localeCookieString(locale: Locale, opts: { secure: boolean; domain?: string }): string`, in `cookie.ts`
- `persistLocale(locale: Locale, cookieDomain?: string): void`, in `client.tsx`
- `I18nProvider(props: { locale: Locale; cookieDomain?: string; children: ReactNode })`. Its `setLocale` persists with that domain.
- `CookieDomainSchema` (in `@barakah/shared`): `z.preprocess(v => v === '' ? undefined : v, z.string().regex(/^\.[a-z0-9-]+(\.[a-z0-9-]+)+$/i, 'Use a leading dot, e.g. .example.com').optional())`

- [ ] **Step 1: Write failing tests**

`packages/ui/src/i18n/cookie.test.ts`:

```ts
test('host-only cookie when no domain', () => {
  expect(localeCookieString('bn', { secure: false })).toBe(
    'barakah_lang=bn; path=/; max-age=31536000; samesite=lax',
  );
});
test('domain and secure appended', () => {
  expect(localeCookieString('en', { secure: true, domain: '.mydomain.com' })).toBe(
    'barakah_lang=en; path=/; max-age=31536000; samesite=lax; domain=.mydomain.com; secure',
  );
});
```

`packages/shared/src/env.test.ts`:

```ts
test.each([
  ['', undefined],
  [undefined, undefined],
  ['.mydomain.com', '.mydomain.com'],
])('CookieDomainSchema accepts %j', (input, out) =>
  expect(CookieDomainSchema.parse(input)).toBe(out),
);
test.each(['mydomain.com', 'https://mydomain.com', '.com', '.my domain.com'])(
  'CookieDomainSchema rejects %j',
  (input) => expect(CookieDomainSchema.safeParse(input).success).toBe(false),
);
```

- [ ] **Step 2: Run and see them fail**

Run: `pnpm --filter @barakah/shared test && pnpm --filter @barakah/ui test`
Expected: FAIL (`CookieDomainSchema` / `localeCookieString` not defined; `@barakah/ui` has no tests yet)

- [ ] **Step 3: Create the package and move the files**

`package.json`:

- name `@barakah/ui`, `private`, `type: module`
- scripts `lint`, `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:changed` (as in `packages/shared`)
- deps: `@barakah/shared`, `next`, `react`, `react-dom` at the versions `apps/web` uses
- devDeps: same as `apps/web`'s lint/type/test set
- tsconfig extends `@barakah/tsconfig/nextjs.json`; ESLint uses `@barakah/eslint-config/next`

Implement `localeCookieString`. `persistLocale` uses it with `secure: location.protocol === 'https:'`. Add `cookieDomain` to the provider.

`packages/shared/src/index.ts` re-exports `CookieDomainSchema`.

- [ ] **Step 4: Run all checks**

Run: `pnpm --filter @barakah/shared build && pnpm --filter @barakah/ui test && pnpm --filter @barakah/web test && pnpm typecheck && pnpm lint`
Expected: all PASS. The web dictionary test count moved to ui, and `translate.test.ts` passes.

- [ ] **Step 5: Commit**: `refactor(ui): move i18n into @barakah/ui with optional cookie domain`

---

### Task 2: Shared look in `@barakah/ui` (tokens, base CSS, fonts, brand, language components)

**Files:**

- Move: `apps/web/src/app/fonts.ts` → `packages/ui/src/fonts.ts`
- Move: `apps/web/src/components/brand.tsx` → `packages/ui/src/brand.tsx`
- Move: `components/i18n/language-switcher.tsx` and `language-modal.tsx` → `packages/ui/src/`
- Split `apps/web/src/app/globals.css` by its section headers:
  - `packages/ui/src/styles/tokens.css`: the `:root { … }` block only
  - `packages/ui/src/styles/base.css`: from after `:root` through "Empty / loading", plus "Marketing / auth", "Bangla", "Language switcher", "First-visit language dialog"
  - `apps/web/src/app/globals.css` keeps: "App shell", the mobile-nav fade rule, "Shell details", and the table rules after it
  - "Landing: hero, sections, steps" and "Runway calculator" go to Task 3 (`apps/site`). Leave them in web's `globals.css` until then.
- Modify: `apps/web/src/app/layout.tsx` and every importer of the moved files

**Interfaces:**

- Consumes: Task 1 exports.
- Produces: `@barakah/ui/brand` (`Brand`, `BrandLogo`, unchanged props), `@barakah/ui/language-switcher` (`LanguageSwitcher`), `@barakah/ui/language-modal` (`LanguageModal({ initialOpen })`), `@barakah/ui/fonts` (`displayFont`, `uiFont`, `banglaFont`), `@barakah/ui/styles/tokens.css`, `@barakah/ui/styles/base.css`. Each app keeps its own `public/brand/logo.png` (`BrandLogo` loads `/brand/logo.png`).
- `LanguageModal`'s cookie-restore path calls only `setLocale(saved)`, which already persists. It no longer calls `persistLocale` directly, so the cookie domain applies there too. Behaviour is otherwise identical.

- [ ] **Step 1: Move files, split CSS, update imports.** Web layout imports `@barakah/ui/styles/tokens.css`, then `@barakah/ui/styles/base.css`, then `./globals.css`, so the cascade order matches today's.
- [ ] **Step 2: Verify no visual change**

Run: `pnpm build && pnpm dev`. Compare `/login` and `/dashboard` (demo user from the seed) against `develop` in both languages, desktop and mobile width. Every page should look the same.

If `next/font` refuses to run from a transpiled package, keep an identical `fonts.ts` in each app that re-exports nothing else, and note it in the PR.

- [ ] **Step 3: Run checks**: `pnpm lint && pnpm typecheck && pnpm test`. Expected: PASS.
- [ ] **Step 4: Commit**: `refactor(ui): share design tokens, base styles, fonts, brand and language components`

---

### Task 2b: shadcn/ui foundation in `@barakah/ui`

**Files:**

- Create in `packages/ui`:
  - `components.json`
  - `src/lib/utils.ts` (`cn`) + `utils.test.ts`
  - `src/components/ui/button.tsx`, `input.tsx`, `confirm-dialog.tsx`, `skeleton.tsx` + `components.test.tsx`
  - `src/styles/theme.css` + `theme.test.ts`
- Modify:
  - `packages/ui/package.json`: deps `class-variance-authority 0.7.1`, `clsx 2.1.1`, `tailwind-merge 3.7.1`, `lucide-react`, `tw-animate-css 1.4.0`, `tailwindcss 4.3.5` (dev-taki's versions); exports `./lib/utils`, `./components/ui/*`, `./styles/theme.css`
  - `apps/web`: add `postcss.config.mjs` (`@tailwindcss/postcss`) and `src/app/tailwind.css`, imported in `layout.tsx` after `globals.css`

**Interfaces:**

- `cn(...inputs: ClassValue[]): string`, as in dev-taki.
- `Button(props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'default' | 'outline' | 'ghost' })`: classes and variants copied verbatim.
- `Input(props: InputHTMLAttributes<HTMLInputElement>)`: verbatim.
- `ConfirmDialog({ title, body, confirmLabel, busy?, onConfirm, onCancel })`: verbatim, except "Cancel" text is `useI18n().t.common.cancel`. Marked `'use client'`.
- `Skeleton(props: HTMLAttributes<HTMLDivElement>)`: shadcn new-york skeleton, `<div data-slot="skeleton" aria-hidden="true" className={cn('animate-pulse rounded-md bg-muted', className)} />`. Loading UIs pair it with a visually hidden status text; there is never visible "Loading…" text.
- `theme.css`: **dark palette on `:root`** (values in the spec's Shared look section), light palette under `html.light` (values in the spec). Variables are named `--ui-background`, `--ui-card`, `--ui-foreground`, `--ui-primary`, `--ui-primary-foreground`, `--ui-muted`, `--ui-muted-foreground`, `--ui-border`, `--ui-savings`, `--ui-spending` (also used as destructive), `--ui-radius` (`0.625rem`). Then `@theme inline { --color-background: var(--ui-background); … --radius-lg: var(--ui-radius); }`. No `body` rule: today's pages keep their own.
- `apps/web/src/app/tailwind.css` (and the same in `apps/site` in Task 3):

```css
@layer theme, base, components, utilities;
@import 'tailwindcss/theme.css' layer(theme);
@import 'tailwindcss/utilities.css' layer(utilities);
@import 'tw-animate-css';
@import '@barakah/ui/styles/theme.css';
@source '../../../../packages/ui/src';
```

- `components.json`: style `new-york`, `rsc: true`, `tsx: true`, `tailwind.css` → `src/styles/theme.css`, `baseColor: neutral`, `cssVariables: true`, `iconLibrary: lucide`. Aliases: components `@barakah/ui/components`, ui `@barakah/ui/components/ui`, utils `@barakah/ui/lib/utils`.

- [ ] **Step 1: Failing tests**:

```ts
test('cn merges conflicting tailwind classes', () => expect(cn('px-2', 'px-4')).toBe('px-4'));
test('Button defaults to type=button and the primary variant', () => {
  const html = renderToStaticMarkup(<Button>Save</Button>);
  expect(html).toContain('type="button"');
  expect(html).toContain('bg-primary text-primary-foreground');
});
test('ConfirmDialog uses the dictionary for Cancel', () => {
  const html = renderToStaticMarkup(<I18nProvider locale="bn"><ConfirmDialog title="t" body="b"
    confirmLabel="Delete" onConfirm={() => {}} onCancel={() => {}} /></I18nProvider>);
  expect(html).toContain(bn.common.cancel);
  expect(html).toContain('role="alertdialog"');
});
test('Skeleton is decorative and pulses', () => {
  const html = renderToStaticMarkup(<Skeleton className="h-4 w-24" />);
  expect(html).toContain('aria-hidden="true"');
  expect(html).toContain('animate-pulse');
  expect(html).toContain('h-4 w-24');
});
test('theme.css defines only --ui-* custom properties outside @theme', () => {
  const css = readFileSync(new URL('./theme.css', import.meta.url), 'utf8');
  const root = css.slice(0, css.indexOf('@theme'));
  expect([...root.matchAll(/(--[a-z-]+)\s*:/g)].map((m) => m[1]).filter((v) => !v.startsWith('--ui-'))).toEqual([]);
});
```

(`I18nProvider` uses `useRouter`; mock `next/navigation` in the test with `vi.mock`.)

- [ ] **Step 2: Run, and see them fail**: `pnpm --filter @barakah/ui test`. Expected: FAIL.
- [ ] **Step 3: Implement as listed.**
- [ ] **Step 4: Verify**
  - `pnpm --filter @barakah/ui test` passes, and so do `pnpm lint && pnpm typecheck && pnpm build`.
  - Visual check: with `pnpm dev`, `/login` and `/dashboard` look exactly as on `develop` (same check as Task 2).
  - Temporarily render a `<Button>` on a scratch route (not committed) to confirm the Tailwind classes apply with the green theme.
- [ ] **Step 5: Commit**: `feat(ui): shadcn/ui foundation with dev-taki theme and components`

---

### Task 3: `apps/site`, the landing page as its own app

**Files:**

- Create: `apps/site/` with `package.json` (name `@barakah/site`, scripts like `apps/web`), `next.config.ts` (`output: 'standalone'`, `outputFileTracingRoot` repo root, `transpilePackages: ['@barakah/shared', '@barakah/ui']`), `tsconfig.json`, `tsconfig.typecheck.json`, `eslint.config.js`, `vitest.config.ts`, `scripts/next-dev.mjs` (copy of web's, default port `3001`), `.env.example`, `public/robots.txt`, `public/brand/logo.png`
- Move: `apps/web/src/app/page.tsx` → `apps/site/src/app/page.tsx`
- Move: `apps/web/src/components/landing/` → `apps/site/src/components/landing/`
- Move: `apps/web/src/lib/runway.ts` (+ `.test.ts`) → `apps/site/src/lib/`
- Move: `apps/web/src/app/opengraph-image.tsx` → `apps/site/src/app/`
- Move: the landing and runway CSS sections → `apps/site/src/app/landing.css`
- Move: `fetchHealth` from `apps/web/src/lib/api.ts` (+ its tests in `api.test.ts`) → `apps/site/src/lib/health.ts`/`.test.ts`. Delete them from web if web has no other use.
- Create: `apps/site/src/app/layout.tsx` (copy web's root layout: no `RuntimeConfigScript`; `metadataBase` = `SITE_URL`; `I18nProvider cookieDomain={env.COOKIE_DOMAIN}`), `not-found.tsx` and `error.tsx` (copies of web's, back-home link `/`), `icon.png`, `apple-icon.png` (copies)
- Create: `apps/site/src/config/env.ts` (+ `env.test.ts`)
- Create: `apps/site/postcss.config.mjs` and `apps/site/src/app/tailwind.css` (same content as web's from Task 2b, no preflight)

**Interfaces:**

- Consumes: Tasks 1–2; `CookieDomainSchema`, `AppEnvSchema`, `parseEnv` from `@barakah/shared`.
- Produces: `SiteEnvSchema` / `loadSiteEnv(source?)`: `{ APP_ENV, PORT (default 3001), API_INTERNAL_URL: url, APP_URL: url, DOCS_URL: url, SITE_URL: url, COOKIE_DOMAIN?: string }`.
- Landing links:
  - "Sign in" → `${APP_URL}/signin` (`/login` is the old address and redirects there)
  - "Create account" → `${APP_URL}/signin`, which also creates accounts; `/register` no longer exists
  - any in-page CTA that pointed to `/register` → same
  - header gains no new items (parity of landing content)
  - footer may link "Docs" → `DOCS_URL`, the one addition allowed on the marketing site

- [ ] **Step 1: Failing test**, `apps/site/src/config/env.test.ts`:

```ts
const ok = {
  APP_ENV: 'development',
  API_INTERNAL_URL: 'http://localhost:4000/api',
  APP_URL: 'http://localhost:3000',
  DOCS_URL: 'http://localhost:3002',
  SITE_URL: 'http://localhost:3001',
};
test('defaults port 3001 and treats empty COOKIE_DOMAIN as unset', () => {
  expect(loadSiteEnv({ ...ok, COOKIE_DOMAIN: '' })).toMatchObject({
    PORT: 3001,
    COOKIE_DOMAIN: undefined,
  });
});
test('rejects a missing APP_URL', () => {
  const { APP_URL: _, ...rest } = ok;
  expect(() => loadSiteEnv(rest)).toThrow(/APP_URL/);
});
```

- [ ] **Step 2: Run, and see it fail**: `pnpm --filter @barakah/site test`. Expected: FAIL (module missing).
- [ ] **Step 3: Build the app as listed.** Landing text and strings are unchanged; it still uses `t.landing` and `t.runway` from the shared dictionary.
- [ ] **Step 4: Verify**: `pnpm --filter @barakah/site test && pnpm --filter @barakah/site build`. Then, with the API running and `apps/site/.env.local` copied from `.env.example`, check `pnpm --filter @barakah/site dev`: the landing on :3001 looks the same as it did on :3000 before, the runway calculator works, the health indicator shows "up", and "Sign in" and "Create account" end on `http://localhost:3000/signin`.
- [ ] **Step 5: Commit**: `feat(site): move the landing page into apps/site`

---

### Task 4: `apps/web` product-only

**Already done in #31, do not build it again:** `apps/web/src/app/page.tsx` (+ `page.test.tsx`), a redirect only.

- It calls `getSignedInLedgers()`, not just a check that the session cookie exists: `homeTarget()` needs the ledgers, and an expired session gives null.
- Null (signed out or expired session) → `/signin`. Otherwise `homeTarget()` picks the household, the personal ledger or onboarding.
- No `home-redirect.ts` is needed. `/dashboard` and `/register` no longer exist, and `/login` only redirects to `/signin`.

What is left is `COOKIE_DOMAIN`.

**Files:**

- Modify: `apps/web/src/config/env.ts` (+ `COOKIE_DOMAIN: CookieDomainSchema`), its test, `apps/web/.env.example` (commented `COOKIE_DOMAIN=`), `apps/web/src/app/layout.tsx` (pass `cookieDomain={loadWebEnv().COOKIE_DOMAIN}` to `I18nProvider`)
- Delete: any web dictionary usage left only by the landing (none expected: dictionary is shared)

**Interfaces:**

- Consumes: `CookieDomainSchema` (`@barakah/shared`), Task 1 provider prop.
- Produces: `loadWebEnv().COOKIE_DOMAIN?: string`.

- [ ] **Step 1: Failing test**, in the web env test: `COOKIE_DOMAIN: ''` → `undefined`, `'.mydomain.com'` kept.

- [ ] **Step 2: Run, and see it fail**: `pnpm --filter @barakah/web test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify**: `pnpm --filter @barakah/web test && pnpm --filter @barakah/web build`. Manual check that the redirect still works: `/` signed out or with a stale cookie → `/signin`, signed in → the household, personal ledger or onboarding.
- [ ] **Step 5: Commit**: `feat(web): share the language cookie across subdomains`

---

### Task 5: Local dev: ports, setup and `pnpm dev` for four apps

**Files:**

- Modify: `scripts/lib/ports.mjs` (+ `ports.test.mjs`), `scripts/setup.mjs`, `apps/docs/.env.example` (created in Task 6; if Task 6 is not done yet, create it now with the keys below)

**Interfaces:**

- `BASE_PORTS = { web: 3000, api: 4000, site: 3001, docs: 3002 }`
- `portsFor(offset): { web, api, site, docs }`, each `BASE + 10*offset`
- `pickPortOffset` requires all four free

`setup.mjs` adds env files:

- `apps/site/.env.local` with overrides:
  - `PORT=ports.site`
  - `API_INTERNAL_URL=http://localhost:${api}/api`
  - `APP_URL=http://localhost:${web}`
  - `SITE_URL=http://localhost:${site}`
  - `DOCS_URL=http://localhost:${docs}`
- `apps/docs/.env.local` with overrides: `PORT=ports.docs`, `SITE_URL`, `APP_URL`

Same mergeEnv "never overwrite" behaviour. The "Ready" output lists Web, Site, Docs, API, DBs, Mail.

- [ ] **Step 1: Failing tests** in `ports.test.mjs`:

```js
expect(portsFor(0)).toEqual({ web: 3000, api: 4000, site: 3001, docs: 3002 });
expect(portsFor(2)).toEqual({ web: 3020, api: 4020, site: 3021, docs: 3022 });
// pickPortOffset skips an offset where only the docs port is busy
const busy = new Set([3012]);
expect(await pickPortOffset([], async (p) => !busy.has(p))).toBe(2);
```

- [ ] **Step 2: Run, and see them fail**: `pnpm --filter @barakah/scripts test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify**: run the tests (PASS). Then `pnpm run setup --skip-docker` on an existing checkout reports the two new files created and leaves existing files unchanged. `pnpm dev` starts web :3000, site :3001, docs :3002 (after Task 6) and api :4000.
- [ ] **Step 5: Commit**: `feat(scripts): ports and env files for site and docs`

---

### Task 6: `apps/docs` (Fumadocs) reading `docs/`

**Files:**

- Create: `apps/docs/` with:
  - `package.json` (name `@barakah/docs`; deps `fumadocs-core`, `fumadocs-ui`, `fumadocs-mdx`, `tailwindcss`, `@tailwindcss/postcss`, `next`, `react`, `react-dom`, `@barakah/ui`, `@barakah/shared`, exact versions)
  - `next.config.ts` (Fumadocs MDX wrapper + standalone + `transpilePackages`)
  - `postcss.config.mjs`, `source.config.ts`, tsconfig, eslint, vitest config, `scripts/next-dev.mjs` (default `3002`), `.env.example`, `public/robots.txt`, `public/brand/logo.png`
- Create, under `apps/docs/src/`:
  - `lib/source.ts`, `lib/repo.ts`
  - `lib/repo-links.ts` (+ `.test.ts`)
  - `config/env.ts` (+ `.test.ts`)
  - `app/layout.tsx`, `app/global.css`
  - `app/[[...slug]]/page.tsx`
  - `app/api/search/route.ts`
  - `app/not-found.tsx`
- Content, in `docs/`:
  - add `title:` (and optional `description:`) frontmatter to each published `.md` (the 24 files outside `superpowers/`), using the H1 text
  - create `docs/meta.json`, `docs/adr/meta.json`, `docs/runbooks/meta.json`
  - create `docs/guide/index.md` (title "User guide", one paragraph: coming soon)
  - create `docs/install.md` (title "One-command install", one paragraph: coming soon, link to `self-hosting.md`)

**Interfaces:**

- `DOCS_REPO = { url: 'https://github.com/vendocker/barakah-budget', branch: 'develop' }` in `lib/repo.ts` (build-time constant)
- `repoLinkFor(fromFile: string, href: string, opts: { repoRoot: string; docsDir: string; repo: { url: string; branch: string } }): string | null` returns a GitHub `blob` URL when `href` is relative and resolves outside `docsDir`, otherwise `null`. Anchors are kept.
- `remarkRepoLinks(opts)`: a remark plugin that applies `repoLinkFor` to link nodes. It is registered in `source.config.ts`.
- `DocsEnvSchema` / `loadDocsEnv()`: `{ APP_ENV, PORT (default 3002), SITE_URL: url, APP_URL: url }`
- `source.config.ts`: `defineDocs({ dir: '../../docs' })` with a file filter that excludes `superpowers/**`, frontmatter schema with `title` required
- `lib/source.ts`: `loader({ baseUrl: '/', source })`
- Page: renders the Markdown body with no separate title component, because each file has its own H1. Relative `.md` links resolve through Fumadocs' relative-link helper (`createRelativeLink` in v17: verify the name).
- Layout:
  - `RootProvider` with dark as the default theme and Fumadocs' theme toggle kept
  - nav title is the `BrandLogo` + "Barakah Budget" linking to `SITE_URL`
  - one nav link "Open app" → `APP_URL`
  - reads env with `loadDocsEnv()` at request time (`await connection()`)
- `global.css`:
  - Tailwind (with preflight) + Fumadocs CSS presets
  - `@barakah/ui/styles/theme.css`
  - maps Fumadocs colour variables to the shadcn theme: background `--ui-background`, foreground `--ui-foreground`, primary `--ui-primary`, primary foreground `--ui-primary-foreground`, muted `--ui-muted`, muted foreground `--ui-muted-foreground`, border `--ui-border`
  - fonts from `@barakah/ui/fonts`
- `docs/meta.json` order, using Fumadocs separators:
  - `---User guide---`: `guide`
  - `---Install & self-host---`: `install`, `self-hosting`
  - `---Developers---`: `getting-started`, `workflow`, `environments`, `architecture`, `database`, `islamic-principles`, `runbooks`, `adr`

- [ ] **Step 1: Failing tests**:

```ts
const opts = {
  repoRoot: '/r',
  docsDir: '/r/docs',
  repo: { url: 'https://github.com/o/r', branch: 'develop' },
};
test('link leaving docs becomes a GitHub URL', () =>
  expect(repoLinkFor('/r/docs/runbooks/rotate-secrets.md', '../../SECURITY.md', opts)).toBe(
    'https://github.com/o/r/blob/develop/SECURITY.md',
  ));
test('anchor kept', () =>
  expect(repoLinkFor('/r/docs/a.md', '../README.md#languages', opts)).toBe(
    'https://github.com/o/r/blob/develop/README.md#languages',
  ));
test.each(['database.md', 'adr/README.md', '#top', 'https://x.y', 'mailto:a@b.c'])(
  'leaves %s alone',
  (href) => expect(repoLinkFor('/r/docs/a.md', href, opts)).toBeNull(),
);
```

plus `loadDocsEnv` defaults port 3002 and rejects a missing `SITE_URL`.

- [ ] **Step 2: Run, and see them fail**: `pnpm --filter @barakah/docs test`. Expected: FAIL.
- [ ] **Step 3: Scaffold Fumadocs and add the content files listed above.**
- [ ] **Step 4: Verify**
  - Run `pnpm --filter @barakah/docs test && pnpm --filter @barakah/docs build` (PASS).
  - `pnpm --filter @barakah/docs dev` on :3002 shows the three sections in order.
  - No `/superpowers` pages exist (open `/superpowers/specs`: 404).
  - Search "rollback" finds the runbook.
  - `docs/runbooks/rotate-secrets.md`'s SECURITY link opens GitHub, and an ADR index link opens the ADR page.
  - The logo goes to :3001 and "Open app" goes to :3000.
  - `pnpm --filter @barakah/scripts test` still passes (the GitHub link test covers the new frontmatter files).
- [ ] **Step 5: Commit**: `feat(docs): Fumadocs site reading docs/`

---

### Task 7: Deploy, CI and release for four images

**Files:**

- Create: `apps/site/Dockerfile`, `apps/docs/Dockerfile` (same shape as `apps/web/Dockerfile`: filter `@barakah/site...` / `@barakah/docs...`, image titles `barakah-site` / `barakah-docs`, healthcheck `/robots.txt`, `CMD node apps/<app>/server.js`)
- Create: `apps/docs/Dockerfile.dockerignore`, a copy of root `.dockerignore` without the `docs` line, plus `docs/superpowers`. The root ignore excludes `docs/`; BuildKit uses the Dockerfile-specific ignore.
- Create: `deploy/Caddyfile.server`
- Modify:
  - `deploy/compose.server.yml`: add `site` and `docs` services; caddy gets `BARAKAH_SITE_DOMAIN` and `BARAKAH_DOCS_DOMAIN` env, and its volume `./Caddyfile.server:/etc/caddy/Caddyfile:ro` replaces the self-host one
  - `deploy/.env.example`
  - `scripts/lib/compose.test.mjs`
  - `deploy/server/remote-deploy.sh`
  - `.github/actions/remote-deploy/action.yml` (scp `deploy/Caddyfile.server`)
  - `.github/workflows/ci.yml` (build `barakah-site`, `barakah-docs` steps mirroring `barakah-web`, cache scopes `site`, `docs`)
  - `.github/workflows/release.yml` (retag loop gets `barakah-site barakah-docs`)
  - `scripts/find-release-images.mjs` (image list)
  - `scripts/lib/workflows.test.mjs`

**Interfaces:**

- `compose.server.yml` services:
  - `site`: image `ghcr.io/${BARAKAH_OWNER}/barakah-site:${BARAKAH_VERSION}`; env `APP_ENV`, `API_INTERNAL_URL=http://api:4000/api`, `APP_URL=https://${BARAKAH_DOMAIN}`, `SITE_URL=https://${BARAKAH_SITE_DOMAIN}`, `DOCS_URL=https://${BARAKAH_DOCS_DOMAIN}`, `COOKIE_DOMAIN=${COOKIE_DOMAIN:-}`
  - `docs`: image `barakah-docs`; env `APP_ENV`, `SITE_URL`, `APP_URL`
  - `web` gains `COOKIE_DOMAIN=${COOKIE_DOMAIN:-}`
  - all of the above use the `*logging` anchor
- `Caddyfile.server`:

```
{$BARAKAH_SITE_DOMAIN} {
	encode zstd gzip
	reverse_proxy site:3000
}
{$BARAKAH_DOMAIN} {
	encode zstd gzip
	handle /api/* {
		reverse_proxy api:4000
	}
	handle {
		reverse_proxy web:3000
	}
}
{$BARAKAH_DOCS_DOMAIN} {
	encode zstd gzip
	reverse_proxy docs:3000
}
```

- `deploy/.env.example` adds, under a `# Servers only (our staging/production)` comment: `BARAKAH_SITE_DOMAIN=example.com`, `BARAKAH_DOCS_DOMAIN=docs.example.com`, `COOKIE_DOMAIN=` (with a comment: `.example.com` on our servers).
- `remote-deploy.sh`:
  - pulls `web api migrate site docs`
  - health loop also requires `curl -fsS -o /dev/null "https://${BARAKAH_SITE_DOMAIN}/"` and the same for `BARAKAH_DOCS_DOMAIN`
  - the existing `https://${BARAKAH_DOMAIN}/` check accepts the redirect (`curl -fsS -o /dev/null` without `-L` treats 307 as success; keep it)

- [ ] **Step 1: Failing tests**, in `compose.test.mjs`:

```js
test('self-host services unchanged', () =>
  expect(Object.keys(selfhost.services).sort()).toEqual(['api', 'caddy', 'db', 'migrate', 'web']));
test('server adds site and docs pinned to BARAKAH_VERSION', () => {
  for (const n of ['site', 'docs'])
    expect(server.services[n].image).toMatch(/:\$\{BARAKAH_VERSION:\?[^}]*\}$/);
});
test('self-host files never reference server-only variables', () => {
  const selfVars = new Set([
    ...referencedVars(read('compose.selfhost.yml')),
    ...referencedVars(read('Caddyfile')),
  ]);
  for (const v of ['BARAKAH_SITE_DOMAIN', 'BARAKAH_DOCS_DOMAIN', 'COOKIE_DOMAIN'])
    expect(selfVars.has(v)).toBe(false);
});
```

Extend "every variable used is documented" to include `Caddyfile.server`. In `workflows.test.mjs`, add:

- CI builds all four images
- release retags all four
- the remote-deploy action copies `Caddyfile.server`
- [ ] **Step 2: Run, and see them fail**: `pnpm --filter @barakah/scripts test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify**
  - Run `pnpm --filter @barakah/scripts test` (PASS) and `shellcheck deploy/server/*.sh`.
  - `docker build -f apps/site/Dockerfile .` and `docker build -f apps/docs/Dockerfile .` succeed.
  - The docs image serves `/getting-started`.
  - `docker compose -f deploy/compose.selfhost.yml -f deploy/compose.server.yml config` renders with a filled `.env`.
- [ ] **Step 5: Commit**: `feat(deploy): serve site, app and docs on separate hosts on our servers`

---

### Task 8: Documentation and ADR

**Files:**

- Modify:
  - `README.md`: quick-start URLs (web :3000, site :3001, docs :3002, api :4000), repo table. Also replace `pnpm setup` with `pnpm run setup` here and in `docs/getting-started.md`: bare `pnpm setup` runs pnpm's own built-in command, not the project script.
  - `docs/architecture.md`: repo table + diagram with three hosts
  - `docs/environments.md`: new env per app and server-only vars
  - `docs/self-hosting.md`: one line that self-host serves only the app on one domain
  - `docs/runbooks/rollback.md` and `deploy.md`: four images, `Caddyfile.server`
  - `docs/runbooks/github-settings.md`: packages `barakah-site`, `barakah-docs` visibility
  - `docs/adr/README.md`: list 0010
- Create: `docs/adr/0010-separate-site-app-docs.md` (Status, Context, Decision, Alternatives (host-routing one app; docs inside the app), Consequences), with `title:` frontmatter like the others
- Modify: `scripts/lib/doc-links.test.mjs`, adding a test that no published doc links into `docs/superpowers`

**Interfaces:** none.

- [ ] **Step 1: Failing test**:

```js
test.each(
  files
    .filter((f) => f.includes(`${path.sep}docs${path.sep}`))
    .map((f) => [path.relative(root, f), f]),
)('published doc %s does not link into docs/superpowers', (_n, file) => {
  const links = [...readFileSync(file, 'utf8').matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]);
  expect(
    links.filter(
      (l) =>
        !/^(https?:|mailto:|#)/.test(l) &&
        path
          .resolve(path.dirname(file), l.split('#')[0])
          .includes(`${path.sep}docs${path.sep}superpowers`),
    ),
  ).toEqual([]);
});
```

- [ ] **Step 2: Run**: `pnpm --filter @barakah/scripts test`. Expected: PASS already, since this guard pins current state. If it fails, fix the offending link.
- [ ] **Step 3: Write the doc changes.** Run `pnpm format`.
- [ ] **Step 4: Full verification**: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm format:check`, then `pnpm test:e2e` (the user runs this one, or gives consent for the Prisma reset). Expected: all PASS. The new ADR appears in the docs site's Developers section.
- [ ] **Step 5: Commit**: `docs: three-app layout, environments and ADR 0010`
