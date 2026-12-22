# 01 · UI foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A source-only `@barakah/ui` package holding the i18n plumbing, today's shared look, the shadcn foundation (Button, Input, ConfirmDialog, Skeleton) and the dark/light theme tokens, used by `apps/web`.

**Architecture:** This PR is Tasks 1, 2 and 2b of the domain split plan, run on their own. Nothing else from that plan (site, docs, deploy) is part of it. If the domain split plan has already been carried out in full, this PR is done: skip to 02.

**Tech Stack:** Next.js 16.5.3, React 19.3.1, Tailwind 4 (no preflight), shadcn new-york, lucide-react, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-22-domain-split-and-docs-design.md` (section "Shared look") and `docs/superpowers/plans/2026-12-22-domain-split-and-docs.md`.

## Global Constraints

- Everything in `README.md` → Global Constraints.
- Everything in the domain split plan's Global Constraints that concerns `packages/ui` and `apps/web`.
- Branch `feat/ui-foundation` from `origin/develop`. PR title `feat(ui): shared ui package with shadcn foundation and themes`.

## Review Focus

1. Existing pages (`/login`, `/dashboard`) look exactly as before in both languages: the theme adds only `--ui-*` variables and Tailwind runs without preflight. Test: domain split plan Task 2b `theme.css defines only --ui-*` and its visual check.
2. A Bangla page still uses Hind Siliguri after fonts move into the package. Test: Task 2 Step 2 visual check in `bn`.
3. A key missing from `bn` still fails typecheck and the i18n unit test after the dictionary moves. Test: domain split plan Task 1.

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
- [ ] **Step 4: Commit** with the message that task gives, then open the PR.
