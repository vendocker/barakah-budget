# 06 · Plan tab and the think-before-buying questions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Plan tab: plan items grouped by tier (necessity, need, savings goal, want), adding an item through dev-taki's classify questions with their Islamic sources, remembered verdicts per item, editing quantity and price, deleting, and the want checks.

**Architecture:** `verdicts` and `plan_items` become Prisma models with CRUD endpoints under the ledger. The pure logic (`classify`, `normalizeItemKey`, question sources) moves to `@barakah/shared`. The classify dialog becomes a bottom sheet (`Classify.html`) shared with 07's expense form. `StatusInputsService` starts returning `plannedTotals`.

**Tech Stack:** NestJS, Prisma, Next.js 16, `@barakah/ui`.

**Spec:** `README.md` and dev-taki `supabase/migrations/0002_budget.sql` (`verdicts`, `plan_items`, triggers), `0003_household_rpc.sql` (`forbid_created_by_change`, author names), `0005_reminders.sql` (`plan_items.created_at`), `supabase/tests/0002_budget.test.sql` (plan/verdict cases), `src/domain/{classify,itemKey,sources}.ts` + tests, `src/features/plan/{PlanPage,ClassifyDialog,SourcesSheet}.tsx`, `api.ts` + tests. Mockups: `Plan.html`, `Classify.html`.

## Global Constraints

- Everything in `README.md` → Global Constraints.
- Branch `feat/plan-classify` from `origin/develop` after 05 is merged. Task 1 needs nothing from 05: do it first as its own pull request from branch `feat/classify-logic`. PR title `feat: plan tab with the think-before-buying questions`.
- Question texts and sources are copied verbatim from dev-taki (`sources.ts`, `classify.*` keys). The religious content follows `docs/islamic-principles.md`; tick that box in the PR template.
- dev-taki's `classify.loading` text is not shown; the sheet shows a skeleton while the verdict loads.
- `createdById` is set from the session, never from the body, and never changes (dev-taki trigger).

## Review Focus

1. **An item named `চাল`, then ` চাল` or with a zero-width joiner:** the same verdict is remembered (`normalizeItemKey`). Test: Task 1 port of `itemKey.test.ts` and Task 2 e2e upserting with both spellings.
2. **Answer "not halal":** nothing is saved and the item cannot be added. Test: Task 3 port of `ClassifyDialog.test.tsx`.
3. **Quantity `0`, `১.৫`, or price `৳` alone:** zero is refused (`plan.invalidQuantity`), 1.5 accepted, a bare taka sign is `plan.invalidPrice`. Test: Task 3 port of `PlanPage.test.tsx`.
4. **A viewer opens the Plan tab:** sees items and totals, no add/edit/delete, and the API refuses with 403. Test: Task 2 e2e and Task 3 component test with `canWrite: false`.
5. **A partner edits a plan item to move it into their personal ledger** by sending another `ledgerId`: impossible, the route's ledger decides and an item id from another ledger is 404. Test: Task 2 e2e.

---

### Task 1: Classify logic and sources in `@barakah/shared`

**Files:**

- Create: `packages/shared/src/domain/{classify,itemKey,sources}.ts` + tests (ports)

**Interfaces:**

- `type Tier = 'necessity' | 'need' | 'want'`, `type Answers`, `type Classification`, `classify(a: Answers): Classification` (verbatim).
- `normalizeItemKey(name: string): string` (verbatim).
- `QUESTION_SOURCES`, `SAVINGS_SOURCES`, `type QuestionKey` (verbatim; 08 uses `SAVINGS_SOURCES`).

- [ ] **Step 1: Port the three test files.**
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/shared test -- classify itemKey sources`. Expected: FAIL.
- [ ] **Step 3: Port the code.**
- [ ] **Step 4: Run:** same. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(shared): classify questions and sources from the live app`

### Task 2: Verdicts and plan items API

**Files:**

- Modify: `apps/api/prisma/schema.prisma` (migration `plan_items_verdicts`)
- Create: `apps/api/src/plan/{plan.module.ts,plan-items.controller.ts,verdicts.controller.ts,plan.service.ts}`, `packages/shared/src/plan.ts`
- Modify: `apps/api/src/months/status-inputs.service.ts` (`plannedTotals`), `apps/api/src/households/households.service.ts` (`authorNames` includes plan item authors)
- Test: `apps/api/test/plan.e2e-spec.ts`, add a case to `months.e2e-spec.ts`

**Interfaces:**

- `enum Tier { NECESSITY NEED WANT }`.
- `Verdict { ledgerId → Ledger (cascade), itemKey String, tier Tier, answers Json @default("{}"), overrideReason String?, updatedAt DateTime @updatedAt }`, `@@id([ledgerId, itemKey])`.
- `PlanItem { id uuid, ledgerId → Ledger (cascade), month Date, name String, itemKey String, quantity Decimal, unitPriceMinor BigInt, tier Tier, excess Boolean @default(false), createdById String? → User (SetNull), createdAt DateTime @default(now()) }`, `@@index([ledgerId, month])`, `@@unique([id, ledgerId])`; raw checks: day 1, quantity > 0, unit price ≥ 0.
- Schemas: `VerdictSchema = { itemKey, tier, answers: AnswersSchema, overrideReason: string | null }`; `PlanItemSchema = { id, month, name, itemKey, quantity: string /* decimal as string */, unitPriceMinor, tier, excess, createdBy: uuid | null, createdAt }`; create body `{ month, name: trimmed 1–60, quantity: string matching /^\d+(\.\d+)?$/ and > 0, unitPriceMinor: 0…999999999999, tier, excess }` (server sets `itemKey = normalizeItemKey(name)`); update body `{ quantity?, unitPriceMinor? }` (dev-taki edits only these).
- Routes: `GET /ledgers/:ledgerId/verdicts/:itemKey` → `Verdict | 404`; `PUT /ledgers/:ledgerId/verdicts/:itemKey` `{ tier, answers, overrideReason? }` `@LedgerWrite()`; `GET /ledgers/:ledgerId/plan-items?month=` → `PlanItem[]` ordered by `createdAt`; `POST`, `PATCH /:id`, `DELETE /:id` `@LedgerWrite()`.

- [ ] **Step 1: Failing e2e**, porting the plan and verdict cases of `0002_budget.test.sql`, plus the Review Focus cases 1, 4, 5, and in `months.e2e-spec.ts`: a plan item of quantity `1.5` × 7300 paisa makes `status.plannedLeft` drop by 10950.
- [ ] **Step 2: Run, see it fail:** `pnpm test:e2e -- plan months`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run:** same. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(api): plan items and remembered verdicts`

### Task 3: Plan tab and classify sheet

**Files:**

- Create: `apps/web/src/components/plan/{plan-groups,plan-item-row,add-item-form,classify-sheet,sources-sheet}.tsx`
- Create in `@barakah/ui`: `src/components/ui/sheet.tsx` (bottom sheet: `role="dialog"`, `aria-modal`, focus trap, drag handle, Esc closes) + test
- Modify: `apps/web/src/app/(app)/ledger/[kind]/plan/page.tsx`, dictionaries (`plan`, `classify`)
- Tests: port dev-taki `PlanPage.test.tsx`, `ClassifyDialog.test.tsx`

**Interfaces:**

- `ClassifySheet({ ledgerId, name, amountMinor, kind: 'plan' | 'expense', statusInput, onDone(result: ClassifyResult), onClose })` where `ClassifyResult = { tier: Tier; excess: boolean; answers: Answers; overrideReason?: string }`; 07 reuses it with `kind: 'expense'`. It loads the remembered verdict (`classify.remembered`, with `classify.reask`), walks `classify()` question by question with হ্যাঁ/না (`Classify.html`), shows `classify.result` with the tier source, the want checks (`wantChecks` and `goalShortfall` from `previewAdd`), the override with reason, and saves the verdict before calling `onDone`.
- `SourcesSheet({ question })`: the source text for a question (`classify.sourceButton`).
- Plan page follows `Plan.html`: groups in dev-taki order with their totals, item rows (`quantity × price`, `plan.excessTag`), the FAB `যোগ করুন` opening the add form (name, quantity, unit price) then the classify sheet. The book icon next to the heading opens the `order` source.

- [ ] **Step 1: Port the tests**, plus a `Sheet` test (Esc calls `onClose`, focus moves into the sheet).
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test && pnpm --filter @barakah/ui test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify** at 390×844: add `চাল` (necessity), add it again (remembered), add a want and read the checks, edit quantity, delete; viewer sees no controls; light theme readable.
- [ ] **Step 5: Commit:** `feat(web): plan tab with classify questions and sources`, then open the PR.
