# 11 · Installable PWA with offline shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The app installs to the home screen like dev-taki's (`vite-plugin-pwa`, auto-update), opens instantly from cache, and when offline shows the last pages seen instead of the browser's error page.

**Architecture:** A Next.js `app/manifest.ts` with dev-taki's manifest (dark colours) and icons. One hand-written service worker, `public/sw.js` (already holding 10's push handlers), gains precaching of the build's static assets, stale-while-revalidate for static files, network-first with cached fallback for page navigations, and an `/offline` fallback. It updates itself on the next load (dev-taki `registerType: 'autoUpdate'`). API calls are never cached.

**Tech Stack:** Next.js 16, Service Worker API, Cache Storage. No PWA library (avoids Next 16 compatibility risk).

**Spec:** `README.md` and dev-taki `vite.config.ts` (`VitePWA` block), `public/{icon-192,icon-512,icon-maskable-512,apple-touch-icon}.png`, `public/sw-push.js`, `index.html` (meta tags).

## Global Constraints

- Everything in `README.md` → Global Constraints.
- Branch `feat/pwa` from `origin/develop` after 07 is merged. Do Task 1 first; Task 2 changes 10's `sw.js`, so do it once 10 is merged, and merge after 10. PR title `feat(web): installable PWA with offline shell`.
- Manifest as dev-taki's, except colours: `name: 'বারাকাহ বাজেট'`, `short_name: 'বারাকাহ'`, `description: 'Bangla-first household budgeting'`, `lang: 'bn'`, `start_url: '/'`, `scope: '/'`, `display: 'standalone'`, `background_color` and `theme_color` `#090f0d` (the dark background). Icons copied from dev-taki `public/`.
- dev-taki has no in-app install button, so none is added (the mockup `Menu.html` shows one; parity wins). The browser's own install prompt is enough.
- Never cache responses from the API origin or any request with credentials to it; never cache `/auth/*`. Only same-origin `GET`.
- A deploy must reach users without a manual refresh loop: a new worker calls `skipWaiting()` and `clients.claim()`; old caches are deleted on activate (dev-taki `cleanupOutdatedCaches`).
- The landing page marks what this plan builds as "Coming soon". Take that away in this pull request, in
  `apps/site/src/components/landing/landing-page.tsx`: installing the app (`copy.phone`: say again that it installs without the Play Store).

## Review Focus

1. **Signed-out user on a shared phone after someone else used it offline:** cached pages of the previous user are not shown after sign-out. Test: Task 2 unit test that sign-out posts `clear-caches` to the worker and the worker deletes page caches.
2. **A new release while the app is open:** the next navigation uses the new build; no mixed old/new chunks (a missing chunk falls back to the network). Test: Task 2 manual step with two builds, and a unit test of the cache name containing the build id.
3. **Offline on a page never visited:** `/offline` with retry, not the browser dinosaur. Test: Task 2 unit test of the fetch handler's fallback choice.
4. **Push still works after the worker grows:** 10's push and click handlers are unchanged. Test: keep 10's worker tests passing.
5. **Lighthouse installability on a phone-sized viewport:** installable, has a maskable icon, theme colour matches the dark background. Test: Task 1 manifest unit test and Task 2 manual Lighthouse check.

## What can go wrong

Written on 2026-12-25 from this plan, dev-taki's code and the code on `develop`. Read it before Task 1. Each risk names the test that shows it is handled; tick it when that test passes.

**What must never be cached**

- [ ] **Our API is on the same host as the app.** On servers it is `https://<domain>/api`, so "other origins are never cached" does not cover it: `GET /api/…` would count as a page or a file. `strategyFor` answers `network-only` for `/api/` on the app's own origin. Test: Task 2 unit test.
- [ ] **Links that carry a secret:** `/auth/callback?token=…`, `/invite/<token>`, and `/signin?next=/invite/<token>`, where someone who is signed out is sent. Neither the page nor the address goes into a cache. Test: Task 2 unit test.
- [ ] **Moving between tabs is not a navigation.** Next fetches `/ledger/…?_rsc=…`. Cached as a file, that would show old figures and stay after signing out. Such requests are `network-only`, and so is everything that no rule names; when the fetch fails, Next loads the whole page, which may come from the cache. Test: Task 2 unit test.
- [ ] **The sign-in page is kept under the address of the plan.** When the session ended, the answer to `/ledger/…` is a redirect. Cache only a 200 that was not redirected. Test: Task 2 unit test.
- [ ] **The session ends without the sign-out button,** on another device or because it expired. Reaching `/signin` clears the page cache as well. Test: Task 2 unit test.

**What people see**

- [ ] **Old figures look like today's.** A page from the cache says that it is offline and from when it is. Test: Task 2 component test.
- [ ] **Saving while offline.** Nothing is queued: the form keeps what was typed and says that there is no connection. Test: Task 2, by hand.

**When it goes wrong**

- [ ] **A faulty worker stays on people's phones.** `/sw.js` is served with `Cache-Control: no-cache`, and `docs/runbooks/` gets a worker, ready to deploy, that deletes the caches, has no `fetch` handler and keeps 10's push handlers. It does not unregister itself: that would end everyone's push. Test: by hand, replace the worker with it.
- [ ] **The phone has no space left.** A failing `cache.put` never makes a page fail. Test: Task 2 unit test.

---

### Task 1: Manifest, icons and meta tags

**Files:**

- Create: `apps/web/src/app/manifest.ts` + `manifest.test.ts`, `apps/web/public/icons/{icon-192,icon-512,icon-maskable-512,apple-touch-icon}.png` (copied)
- Modify: `apps/web/src/app/layout.tsx` (`viewport.themeColor`, `appleWebApp` metadata, apple touch icon)

**Interfaces:**

- `manifest(): MetadataRoute.Manifest` returning the values in Global Constraints and the three icons (`/icons/icon-192.png` 192x192, `/icons/icon-512.png` 512x512, `/icons/icon-maskable-512.png` 512x512 `purpose: 'maskable'`).

- [ ] **Step 1: Failing test:** `manifest()` has `display: 'standalone'`, `theme_color: '#090f0d'`, a maskable icon, and `start_url: '/'`.
- [ ] **Step 2: Run, see it fail:** `pnpm --filter @barakah/web test -- manifest`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run:** same. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(web): web app manifest and icons`

### Task 2: Service worker caching and offline page

**Files:**

- Modify: `apps/web/public/sw.js`
- Create: `apps/web/src/lib/sw-strategy.ts` + test (the pure decision logic, imported into the worker at build time by a tiny `scripts/build-sw.mjs` that inlines it and the build id), `apps/web/src/app/offline/page.tsx`, `apps/web/src/components/pwa/register-sw.tsx`
- Modify: `apps/web/package.json` (`build` runs `build-sw.mjs` after `next build`), the sign-out button (posts `clear-caches`)

**Interfaces:**

- `strategyFor(req: { url: string; method: string; mode: string; destination: string }, appOrigin: string): 'network-only' | 'network-first-page' | 'stale-while-revalidate' | 'cache-first-immutable'`: non-GET, other origins, `/api/`, `/auth/`, `/invite/`, `/signin`, requests with `_rsc`, and anything not named here → `network-only`; navigations → `network-first-page`; `/_next/static/` → `cache-first-immutable`; other same-origin static (`/icons/`, fonts, images) → `stale-while-revalidate`.
- Cache names `barakah-static-<buildId>`, `barakah-pages-<buildId>`; activate deletes others.
- `RegisterSw` (client, in the root layout): registers `/sw.js` in production only.
- `/offline`: `ledger.loadFailed` text and a `common.retry` button (reload), in the app's look.

- [ ] **Step 1: Failing tests:** each branch of `strategyFor`, including `POST /ledger/personal/plan` → `network-only` and `GET https://api.example.com/ledgers` → `network-only`; the inlined worker source contains the build id.
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test -- sw-strategy`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify:** `pnpm build && pnpm --filter @barakah/web start`; in Chrome DevTools at 390×844: installable, load two tabs in full (reload each: a tap on a tab is not a navigation), go offline, reload (cached pages), open an unvisited URL (`/offline`), sign out (caches cleared), rebuild with a change and see it after one navigation; Lighthouse PWA checks pass.
- [ ] **Step 5: Commit:** `feat(web): offline shell and auto-updating service worker`
- [ ] **Step 6: Docs:** note in `docs/architecture.md` what the worker caches and never caches. Open the PR.
