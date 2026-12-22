# 01 · UI foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A source-only `@barakah/ui` package holding the i18n plumbing, today's shared look, the shadcn foundation (Button, Input, ConfirmDialog, Skeleton) and the dark/light theme tokens, used by `apps/web`; and Bangla text switches from Hind Siliguri to Noto Sans Bengali.

**Architecture:** This PR is Tasks 1, 2 and 2b of the domain split plan, run on their own, plus one font change (Task 4). Nothing else from that plan (site, docs, deploy) is part of it. If the domain split plan has already been carried out in full, only Task 4 is left.

**Tech Stack:** Next.js 16.5.3, React 19.3.1, Tailwind 4 (no preflight), shadcn new-york, lucide-react, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-22-domain-split-and-docs-design.md` (section "Shared look") and `docs/superpowers/plans/2026-12-22-domain-split-and-docs.md`.

## Global Constraints

- Everything in `README.md` → Global Constraints.
- Everything in the domain split plan's Global Constraints that concerns `packages/ui` and `apps/web`.
- Branch `feat/ui-foundation` from `origin/develop`. PR title `feat(ui): shared ui package with shadcn foundation and themes`.

## Review Focus

1. Existing pages (`/login`, `/dashboard`) look exactly as before in both languages: the theme adds only `--ui-*` variables and Tailwind runs without preflight. Test: domain split plan Task 2b `theme.css defines only --ui-*` and its visual check.
2. A Bangla page uses Noto Sans Bengali after fonts move into the package, and English pages download no Bangla font. Test: Task 4 Step 2.
3. A key missing from `bn` still fails typecheck and the i18n unit test after the dictionary moves. Test: domain split plan Task 1.
4. The Bangla digit ১ is told apart from ৯ and ৬ in amounts (`৳১২,৪৫০`, `১৯%`). Test: Task 4 Step 2.
5. After the font change, Bangla text is not clipped in buttons and inputs, rows keep their height, and labels do not start wrapping. Test: Task 4 Step 3.

---

### Task 1: Run the domain split plan's Task 1 (`@barakah/ui` package with the i18n plumbing)

- [ ] **Step 1:** Open `docs/superpowers/plans/2026-12-22-domain-split-and-docs.md` and carry out "Task 1" exactly, steps and tests included.
- [ ] **Step 2: Commit** with the message that task gives.

### Task 2: Run the domain split plan's Task 2 (shared look)

- [ ] **Step 1:** Carry out "Task 2" exactly. Leave the landing CSS in web's `globals.css`, as that task says (it moves only in the domain split's Task 3).
- [ ] **Step 2: Commit** with the message that task gives.

### Task 3: Run the domain split plan's Task 2b (shadcn foundation)

- [ ] **Step 1:** Carry out "Task 2b" exactly. The theme values are the ones in `docs/superpowers/design/mobile-ui/README.md` (dark on `:root`, light under `html.light`).
- [ ] **Step 2:** Add `lucide-react` with an exact version to `apps/web/package.json` too (02 uses it there).
- [ ] **Step 3: Verify:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build`. Expected: PASS.
- [ ] **Step 4: Commit** with the message that task gives.

### Task 4: Bangla font Noto Sans Bengali

Hind Siliguri draws ১ as a small curl that reads like ৯ or ৬, which is wrong for a money app. Noto Sans Bengali keeps nearly the same letter shapes with clear digits. This is the one intended change to how existing Bangla pages look; the domain split plan's "look exactly as before" rule does not cover it.

**Files:**

- Modify: `packages/ui/src/fonts.ts` (or each app's `fonts.ts` if Task 2 kept them there), the comment above the Bangla stacks in the base CSS (moved from web's `globals.css` line ~1081), `README.md` (the `pnpm build` network note names the fonts)

- [ ] **Step 1: Change `banglaFont`** to `Noto_Sans_Bengali` from `next/font/google`: `subsets: ['bengali']`, `weight: ['400', '500', '600', '700']`, `variable: '--font-bn'` (unchanged, so no CSS stack changes), `display: 'swap'`, `preload: false`, `fallback: ['Vrinda', 'Nirmala UI', 'sans-serif']`. Replace "Hind Siliguri" with "Noto Sans Bengali" in the CSS comment and the README note.
- [ ] **Step 2: Verify:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build`. Expected: PASS. Then `pnpm dev`, switch to বাংলা: the computed font of Bangla text is Noto Sans Bengali (devtools → Computed → Rendered fonts), and an amount like `৳১২,৪৫০` reads clearly; in English the network tab shows no Bengali font file.
- [ ] **Step 3: Check the layout in বাংলা.** At the same size Noto Sans Bengali sits a little larger and taller than Hind Siliguri. At 390×844, on the landing page, `/login` and `/dashboard` (and every shadcn component from Task 3: Button, Input, ConfirmDialog), compare with `develop` and check:
  1. **Nothing is clipped:** the headstroke (মাত্রা) and the marks above and below a letter (ি ী ু ূ ৃ, ঁ, and conjuncts like ক্ষ, ন্ত্র, স্ত্র) show in full inside buttons, inputs and badges. Type `কৃষ্ণচূড়া` into an input to check.
  2. **Line height still fits:** cards, list rows and buttons keep their height within about 2px; no Bangla line touches the line above or below it.
  3. **No new wrapping:** labels, buttons and headings that fit on one line on `develop` still fit on one line.

  Where one of these fails, fix it in CSS with `line-height` (at least `1.5` for Bangla body text) or padding on that element. Do not lower the font size below today's size, and do not put the old font back. If many elements are affected, fix the shared rule (the Bangla body `line-height` in the base CSS) rather than each element, and list what changed in the PR. Attach before and after screenshots of each page in বাংলা to the PR.

- [ ] **Step 4: Commit:** `feat(ui): use Noto Sans Bengali for Bangla text`, then open the PR.
