# 07 · Expenses tab and transfers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Expenses tab: the month's expenses with who logged them and how they paid, adding an expense (linked to a plan item or classified on the spot), and moving money between the personal ledger and the household ledger.

**Architecture:** `expenses` and `transfers` become Prisma models. dev-taki's `transfer_view` becomes a service method that returns one row per side the caller can read. `StatusInputsService` starts returning `expenses`, `transfersIn` and `transfersOut`; author names include expense and transfer authors.

**Tech Stack:** NestJS, Prisma, Next.js 16.

**Spec:** `README.md` and dev-taki `supabase/migrations/0002_budget.sql` (`expenses`, `transfers`, `transfer_view`, policies), `0003_household_rpc.sql` (author names, created-by trigger), `supabase/tests/0002_budget.test.sql` (expense/transfer cases), `src/features/expenses/*` (`ExpensesPage`, `ExpenseForm`, `TransferForm`, `api.ts`, `date.ts`) + tests. Mockups: `Expenses.html`, `AddExpense.html`.

## Global Constraints

- Everything in `README.md` → Global Constraints.
- Branch `feat/expenses` from `origin/develop` after 05 is merged; build the parts that do not need 06 first, and merge after 06. PR title `feat: expenses tab and personal-household transfers`.
- Payment methods exactly `cash`, `bkash`, `nagad`, `bank`, `card` (labels `নগদ`, `bKash`, `Nagad`, `ব্যাংক`, `কার্ড` from dev-taki copy).
- Expenses are add-only in dev-taki's UI: no edit or delete routes are added.
- A transfer needs write access to both ledgers (the personal owner who is a partner), is add-only, and never links two personal ledgers or a ledger to itself.
- The landing page marks what this plan builds as "Coming soon". Take that away in this pull request, in
  `apps/site/src/components/landing/landing-page.tsx`: the Expenses tab (step 3 of "প্রতিদিন খরচ লিখুন" and the FAQ answer about daily entries).

## Review Focus

1. **A plan item linked to an expense is deleted later:** the expense stays, its link becomes null. Test: Task 1 e2e.
2. **An expense's `planItemId` from another ledger:** refused (404), so a partner cannot attach entries across ledgers. Test: Task 1 e2e.
3. **A viewer of the household tries to transfer into it from their personal ledger:** refused with 403 (they can't write the household). Test: Task 1 e2e.
4. **Viewing last month and adding an expense:** the date defaults to that month's first day, not today. Test: Task 2 port of `date.test.ts`.
5. **An entry by someone who has since left the household:** still shown with their name and `expenses.formerMember`. Test: Task 1 e2e on author names and Task 2 port of `ExpensesPage.test.tsx`.

## What can go wrong

Written after the review of the whole app on 2026-12-25, against the code on `develop`. Read it before Task 1. Each risk names the test that shows it is handled; tick it when that test passes.

**Wrong person**

- [ ] **`POST /transfers` is outside `LedgerAccessGuard`,** which only knows ledgers in the URL (`:ledgerId`). Resolve both ids from the body with `LedgerAccessService`, on the server. A ledger the caller cannot read answers 404, as in `README.md`; one they can only read answers 403. The "403 otherwise" in Task 1 means the second case. Test: Task 1 e2e with a stranger's personal ledger, another household, and a partner who was removed.
- [ ] **A transfer shows one ledger to people who only know the other.** The household sees the name of the person, never the id or the figures of their personal ledger; someone who left the household no longer gets its name (`counterpartName: null`), and the web has words for that. Test: Task 1 e2e, `TransferSideSchema.strict()` for a viewer and for a former partner.
- [ ] **A viewer opens `/ledger/household/expenses/new` by its address.** They get no form that can only fail. Test: Task 2 component test.

**Wrong date or month**

- [ ] **An entry lands in a month nobody can open.** `viewedMonth` goes from the first opened month to next month, so an expense dated 2016 or 2036 is saved and never seen again, and there is no delete. Limit the date to that range in the form and in the API (400 `date_out_of_range`); for a transfer, to the range of both ledgers. Test: Task 1 e2e for both edges, and for a transfer into a ledger with a later first month.
- [ ] **A date that does not exist.** `fromDateOnly('2026-02-31')` gives 3 March without an error. There is no date schema yet: use `z.iso.date()`. Test: Task 1 e2e, 400.
- [ ] **The date is changed to another month while the form is open.** The plan items and the preview belong to the viewed month. Load them again for the new month, or drop the chosen item and hide the preview; the API refuses a `planItemId` whose month is not the month of `spentOn`. Test: Task 1 e2e and Task 2 component test.
- [ ] **Today is not the same day everywhere.** Shortly after midnight in Dhaka it is still yesterday in UTC. "Today", the default date and the limits use the timezone of the profile. Test: Task 2, `date.test.ts` at 00:30 in `Asia/Dhaka`.

**Two at once, or twice**

- [ ] **The form is sent twice.** `busy` stops a double tap. It does not stop "Could not save", when only the answer was lost, and then trying again: that records the expense or transfer twice. Decision 1 covers it. Test: Task 2, two taps send one request.
- [ ] **The plan item is deleted by the partner while the form is open.** The API answers `plan_item_not_found`; the form keeps what was typed, refreshes the items and says why. Test: Task 2 component test.
- [ ] **Another household is chosen in a second tab.** The form saves to the ledger it was opened for, by id, not to whichever household the cookie names now. Test: Task 2, the action gets the ledger id of the page.

**Lost work or wrong figures**

- [ ] **The session ends while the form is open.** Saving leads to sign-in and back to `/expenses/new`, with the month (`?m=`). What was typed is lost today; that is accepted. Check by hand: sign out in another tab, then save.
- [ ] **The verdict is saved, but the expense is not.** Trying again must not ask the four questions again. Test: Task 2 component test.
- [ ] **The tier in the request differs from the plan item's.** With a `planItemId`, the server takes the tier of the item. Test: Task 1 e2e.
- [ ] **Moving or spending more than there is.** It is allowed, as warnings never block; income and "available now" can then be below zero and show as `−৳`. Test: Task 1 e2e in `months.e2e-spec.ts` and Task 2 component test.

### Decisions

Settled on 2026-12-25, so that Task 1 can start; 4 is still open. To change one, change it here first.

1. **Trying again is safe.** The form makes a uuid when it opens **and a new one after every successful save**, because the form stays open, and sends it as the entry's `id`. The same id from the same person with the same content (ledger or both ledgers, amount, date, and for an expense name, method and plan item) answers 201 with the entry that is already there. The same id with anything different, or from someone else, answers 409 `id_taken`; the form then loads the list again and says that the first one was saved. Look the id up before the other checks, because the plan item may be gone by now, and treat two requests at the same moment the same way. This is not a visible feature, so it does not break the parity rule. Test: Task 1 e2e for each case, for expenses and transfers; Task 2 component test, two transfers in a row from one form make two entries.
2. **A typing mistake stays, for now.** dev-taki has no edit or delete, so this pull request has none either. Deleting one's own entry comes after the move (`README.md`, "After the move").
3. **A deleted ledger does not change the other one's past.** The transfer stays with an empty side (`SET NULL`) and `counterpartName: null`; dev-taki deletes it, and this plan differs on purpose: otherwise money that was moved out would look unspent again. When the second ledger goes too, nobody can see the transfer any more: delete it in the transaction that deletes the ledger. Do not add a check that one side must be set, because it would block that deletion. Test: Task 1 e2e, the month of the other ledger is the same before and after.
4. **Open: can money already spent on something not halal be recorded?** `ClassifySheet` then only offers "back" and "close", so such an expense cannot be saved and the month shows too little spent. That suits a plan; for an expense it is a question for the owner and the scholar review (issue #36). Until then, do what dev-taki does.

---

### Task 1: Expenses and transfers API

**Files:**

- Modify: `apps/api/prisma/schema.prisma` (migration `expenses_transfers`)
- Create: `apps/api/src/expenses/{expenses.module.ts,expenses.controller.ts,transfers.controller.ts,expenses.service.ts,transfers.service.ts}`, `packages/shared/src/expenses.ts`
- Modify: `apps/api/src/months/status-inputs.service.ts`, `apps/api/src/households/households.service.ts` (`authorNames` union; `leave` deletes the transfers whose both sides are then empty)
- Test: `apps/api/test/expenses.e2e-spec.ts`, cases in `months.e2e-spec.ts` and `households.e2e-spec.ts`

**Interfaces:**

- `enum PaymentMethod { CASH BKASH NAGAD BANK CARD }`.
- `Expense { id uuid, ledgerId → Ledger (cascade), spentOn Date, name String, itemKey String, amountMinor BigInt, paymentMethod PaymentMethod, planItemId String?, tier Tier, createdById String? → User (SetNull), createdAt }`, `@@index([ledgerId, spentOn])`; composite FK `(planItemId, ledgerId)` → `PlanItem(id, ledgerId)` `ON DELETE SET NULL (plan_item_id)` as raw SQL (Prisma cannot set one column null); check amount > 0.
- `Transfer { id uuid, fromLedgerId String? → Ledger (SetNull), toLedgerId String? → Ledger (SetNull), amountMinor BigInt, transferredOn Date, createdById String? → User }`; checks amount > 0, from ≠ to.
- Schemas: `ExpenseSchema = { id, spentOn, name, itemKey, amountMinor, paymentMethod: 'cash'|'bkash'|'nagad'|'bank'|'card', planItemId: uuid | null, tier, createdBy: uuid | null, createdAt }`; create body `{ id: uuid (made by the form), spentOn: DateOnly, name: TextSchema, trimmed 1–60, amountMinor: 1…999999999999, paymentMethod, planItemId: uuid | null, tier }`.
- `TransferSideSchema = { id, direction: 'in' | 'out', counterpartName: string | null, amountMinor, transferredOn }` (dev-taki `transfer_view`: counterpart is the personal owner's display name, or the household name if the caller can read it).
- Routes: `GET /ledgers/:ledgerId/expenses?month=` (spentOn within the month, newest first); `POST /ledgers/:ledgerId/expenses` `@LedgerWrite()`; `GET /ledgers/:ledgerId/transfers?month=` → `TransferSide[]` for this ledger's side; `POST /transfers` `{ id: uuid, fromLedgerId, toLedgerId, amountMinor, transferredOn }` → 201 when the caller can write both, one personal and one household; 403 otherwise; 400 for same ledger.

- [ ] **Step 1: Failing e2e**, porting the expense and transfer cases of `0002_budget.test.sql`, plus Review Focus 1–3 and 5, and in `months.e2e-spec.ts`: an expense of 65000 and a transfer in of 100000 give `spent` 65000 and `income` up by 100000; the same transfer shows as `out` on the personal ledger.
- [ ] **Step 2: Run, see it fail:** `pnpm test:e2e -- expenses months households`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run:** same. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(api): expenses, transfers and their status inputs`

### Task 2: Expenses tab, expense form, transfer form

**Files:**

- Create: `apps/web/src/components/expenses/{expense-list,expense-form,transfer-form,method-badge}.tsx`, `apps/web/src/lib/entry-date.ts` + test
- Create: `apps/web/src/app/(app)/ledger/[kind]/expenses/new/page.tsx` (the full-screen form in `AddExpense.html`)
- Modify: `…/expenses/page.tsx`, dictionaries (`expenses`, `transfer`)
- Tests: port dev-taki `ExpensesPage.test.tsx`, `ExpenseForm.test.tsx`, `TransferForm.test.tsx`, `date.test.ts`

**Interfaces:**

- `defaultEntryDate(now: Date, timeZone: string, viewedMonth?: string): string` (port).
- Expense list follows `Expenses.html`: grouped by day, method badge, name, `expenses.loggedBy` with the author name (household only; `expenses.formerMember` / `expenses.unknownAuthor`), amount in `--ui-spending`; the transfer list under `transfer.listTitle`.
- Expense form follows `AddExpense.html` and dev-taki `ExpenseForm`: amount, name, date, plan item select (`expenses.noPlan` for none; picking one takes its tier), payment method chips. An expense with no plan item opens 06's `ClassifySheet` with `kind: 'expense'` before saving. Preview line uses `previewAdd`.
- Transfer form: direction (`transfer.personalToHousehold` / `householdToPersonal`), amount, date; shown only when the user has a personal ledger and is a partner of the viewed household (dev-taki rule).

- [ ] **Step 1: Port the tests.**
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test -- expenses entry-date`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify** at 390×844: add an expense from a plan item and one unplanned (classify opens), see the header update, transfer ৳১,০০০ to the household and see it on both ledgers, check author names with the demo partner.
- [ ] **Step 5: Commit:** `feat(web): expenses tab with expense and transfer forms`, then open the PR.
