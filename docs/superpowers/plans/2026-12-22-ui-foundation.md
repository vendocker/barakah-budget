# UI Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close issue #1: a `@barakah/ui` package with i18n, today's shared look, both themes, and Button, Input, ConfirmDialog and Skeleton that match the design canvas.

**Architecture:** Runs `app-parity/01-ui-foundation.md`, whose Tasks 1 to 3 point at Tasks 1, 2 and 2b of `2026-12-22-domain-split-and-docs.md` ("the split plan"). Those hold the file lists and interfaces. This plan adds what they leave open and replaces the component look with the canvas values.

**Tech Stack:** Next.js 16.5.3, React 19.3.1, Tailwind 4.3.5 (no preflight), shadcn new-york, lucide-react 1.84.0, Vitest 5.1.2.

**Spec:** `docs/superpowers/specs/2026-12-22-ui-foundation-design.md`

## Global Constraints

- The Global Constraints of `app-parity/README.md` and of the split plan. Where they say dev-taki's component classes are copied "verbatim", the spec wins.
- Exact dependency versions. New CSS variables are `--ui-*` only. Tailwind without preflight.
- No new screens, no components beyond the four, no theme switch, no landing changes.
- Existing pages look exactly as on `develop` until Task 4 changes the Bangla font.
- Branch `feat/ui-foundation`. Push, PR and issue comments only after the contributor says yes.

## Review Focus

1. A long Bangla label on a dialog button: it wraps inside the button, nothing is clipped (Task 5, Step 2).
2. A class passed by a screen (`rounded-full`, `bg-card`) beats the default and the reset (Task 3, Steps 1 and 5).
3. Light theme: dialog title and typed input text are dark on light, though the page body text is parchment (Task 3, Steps 1 and 5).
4. Today's element rules (`h2`, `p`) do not restyle the dialog title and text (Task 3, Steps 1 and 5).
5. Bangla landing hero and runway figure keep their line height after the CSS split (Task 2, Step 3).

---

### Task 1: `@barakah/ui` with the i18n plumbing

Follow the split plan's Task 1 for files, interfaces and tests.

**Also create:** `packages/ui/src/i18n/format-runway.ts` + `format-runway.test.ts`.

**Interfaces:** Produces `formatRunway(months: number, days: number): string`, moved with its test from `apps/web/src/lib/runway.ts`, because `en.ts` calls it and the package cannot import from web. `./i18n/dictionaries` exports `dictionaries`, `Dictionary`, `en` and `bn`.

- [ ] **Step 1:** Before changing anything, run `pnpm dev` and record a baseline of `/`, `/login`, `/register`, `/dashboard`, `/transactions`, `/accounts`, `/categories` and a 404: screenshot, computed style and box of every element, both languages, 390 and 1280px, reduced motion on. Set the `barakah_lang` cookie, or the first-visit dialog covers the page.
- [ ] **Step 2:** Write the split plan's cookie tests. Run `pnpm --filter @barakah/shared test` and `pnpm --filter @barakah/ui test`. Expected: FAIL, `CookieDomainSchema` and `./cookie` missing.
- [ ] **Step 3:** Move the files, implement, update imports. `vitest.config.ts` includes `src/**/*.test.{ts,tsx}` and sets `oxc: { jsx: { runtime: 'automatic' } }`, since the shared tsconfig preserves JSX.
- [ ] **Step 4:** Run `pnpm lint`, `pnpm typecheck` and `pnpm test`. Expected: PASS, 217 tests (208 before, 9 new).
- [ ] **Step 5: Commit** `refactor(ui): move i18n into @barakah/ui with optional cookie domain`

### Task 2: Shared look

Follow the split plan's Task 2.

- [ ] **Step 1:** Move the files, split `globals.css`, import tokens, base, then globals.
- [ ] **Step 2:** Compare with the baseline. Expected: only the Bangla landing differs, because its rules now load after the "Bangla" section.
- [ ] **Step 3:** In web's `globals.css` add `:lang(bn) .hero h1` (`letter-spacing: 0; line-height: 1.35`) after `.hero h1`, and `:lang(bn) .calc-runway` (`line-height: 1.7`) after `.calc-runway`. Compare again. Expected: no difference on any page.
- [ ] **Step 4:** Run `pnpm lint`, `pnpm typecheck` and `pnpm test`. Expected: PASS.
- [ ] **Step 5: Commit** `refactor(ui): share design tokens, base styles, fonts, brand and language components`

### Task 3: Themes and the four components, from the canvas

The split plan's Task 2b gives the files, exports, `tailwind.css` and `components.json`.

**Also modify:** `packages/ui/src/styles/base.css`, `apps/web/package.json` (`lucide-react`, plus dev deps `@tailwindcss/postcss`, `tailwindcss`, `tw-animate-css`), `lefthook.yml` (a `lint-ui` entry like `lint-shared`, for `*.{ts,tsx}`), `docs/superpowers/design/mobile-ui/README.md` (the added tokens).

**Interfaces:** Component props exactly as in Task 2b. Each root carries `data-slot` (`button`, `input`, `skeleton`). Tailwind colours: every spec colour token by name, plus `destructive` = spending. `--ui-radius` is `0.75rem`.

- [ ] **Step 1: Failing tests.** Task 2b's tests, with these changes and additions:

```ts
// theme.test.ts: both palettes equal the design README and the spec, value by value
expect(palette(':root')).toMatchObject({
  'border-strong': '#2d463e',
  heading: '#f4ecda',
  placeholder: '#8f9689',
  skeleton: '#16241f',
  'skeleton-bright': '#1f322b',
  radius: '0.75rem',
});
expect(palette('html.light')).toMatchObject({
  'border-strong': '#c9bda4',
  heading: '#14231d',
  placeholder: '#5b6458',
  skeleton: '#e9e2d2',
  'skeleton-bright': '#f3eee1',
});
// base.css: element defaults must lose to Tailwind classes
expect(baseCss).toMatch(/@layer base \{\s*h1,\s*h2,\s*h3 \{/);

// components.test.tsx
expect(button).toContain('min-h-13'); // 52px
expect(button).toContain('rounded-lg'); // --ui-radius
expect(outline).toContain('border-border-strong');
expect(input).toContain('min-h-13');
expect(input).toContain('text-foreground');
expect(dialog).toContain('text-heading');
expect(skeleton).toContain('animate-skeleton'); // replaces animate-pulse
// a screen's class replaces the default
expect(roundedFullButton).not.toContain('rounded-lg');
expect(cardInput).not.toContain('bg-background');
```

- [ ] **Step 2:** Run `pnpm --filter @barakah/ui test`. Expected: FAIL, modules and `theme.css` missing.
- [ ] **Step 3: Styles.**
  - `theme.css`: both palettes, `color-scheme: light` under `html.light`, the `@theme inline` map, and `--animate-skeleton` (1.4s ease-in-out infinite, background position `100% 0` to `-100% 0`).
  - `theme.css`, `@layer base`: for button and input slots reset margin, border, background, colour and font (`inherit`), and give enabled buttons a pointer.
  - `theme.css`, unlayered: on `:focus-visible` of those slots set `outline`, `box-shadow` and `border-radius` to `revert-layer`, so today's gold ring and 6px radius do not apply.
  - `base.css`: wrap only the `h1`–`h3` and `p` defaults in `@layer base`.
- [ ] **Step 4: Components.** Take these values:
  - Button: `min-h-13`, `px-4`, `gap-2`, `text-base`, `rounded-lg`. `default`: primary, 600. `outline`: transparent, 1px `border-strong`, 500. `ghost`: 500, muted on hover. Icons inside are 20px. Focus: 2px outline, 2px offset. Disabled: 50% opacity.
  - Input: `min-h-13`, `w-full`, `px-3.5`, `text-base`, `rounded-lg`, 1px `border-strong`, `bg-background`, placeholder colour. Focus: 2px `primary` outline.
  - ConfirmDialog: overlay `bg-black/60`. Sheet `bg-card`, 24px top corners, 1px `border-strong` top line, padding 10/20/28px, 18px gap, 40×4px handle. Title 20px 600 `heading`; body 15px muted. Two equal columns, 10px gap, Cancel (`outline`) then confirm. From 640px: centred, `max-w-sm`, all corners 24px, full border, no handle.
  - Skeleton: `rounded-[10px]`, gradient `skeleton` 0% → `skeleton-bright` 50% → `skeleton` 100% at 200% width, `animate-skeleton motion-reduce:animate-none`.
- [ ] **Step 5: Verify.** Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. Expected: PASS. Compare with the baseline. Expected: no difference. On an uncommitted scratch route check in the browser, dark and `html.light`: button and input are 52px high with 12px corners; `rounded-full` and `bg-card` take effect; the dialog title is 20px, not the page's serif `h2`; text is readable in both themes.
- [ ] **Step 6: Commit** `feat(ui): shadcn/ui foundation with themes and components from the design canvas`

### Task 4: Noto Sans Bengali

Follow Task 4 of `01-ui-foundation.md`.

- [ ] **Step 1:** Change the font, the CSS comment and the README notes (fonts, and the dictionaries' new path). Add `packages/ui` to the table in `docs/architecture.md`.
- [ ] **Step 2:** Compare Bangla pages with the baseline. Expected: the runway heading wraps at 1280px (it needs 435px and has 430px). Add `:lang(bn) .calc-head h2 { word-spacing: -0.06em }`. Two landing paragraphs may grow by one line; buttons, rows and labels may not.
- [ ] **Step 3:** Check that `৳১২,৪৫০` and `১৯%` read clearly, and that English pages load no Bangla font except the one file the "বাংলা" switch itself needs.
- [ ] **Step 4:** Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(ui): use Noto Sans Bengali for Bangla text`

### Task 5: Proof and PR draft

- [ ] **Step 1:** On the scratch route, rebuild with the real components: the sign-in form, the onboarding card, the confirm sheet and the loading screen. Capture each beside the canvas at 390×844. Fix any difference in the four components, not on the page.
- [ ] **Step 2:** Same route in light and in English. Put `কৃষ্ণচূড়া` in an input and a button, and a three-line Bangla label in the dialog. Expected: nothing clipped.
- [ ] **Step 3:** Delete the scratch route. `git status` shows nothing from it.
- [ ] **Step 4:** Run `pnpm lint`, `pnpm typecheck`, `pnpm test:changed`, `pnpm test:e2e:changed`, `pnpm build` and `pnpm format:check`. Expected: PASS.
- [ ] **Step 5:** Tick the steps in `01-ui-foundation.md` and commit. Draft the PR text from the template with `Closes #1`, the before and after images, and why the component look differs from the split plan. Show it to the contributor; push and open the PR only on their yes.
