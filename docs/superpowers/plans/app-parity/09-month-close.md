# 09 · Month close and savings allocation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a month has ended, a writer is asked once to close it: the dialog suggests how to split what was saved across the sectors, they adjust and confirm, and the allocation becomes sector deposits. A closed month cannot be closed again.

**Architecture:** `month_closes` becomes a Prisma model written only by `MonthCloseService.close`, which repeats every check of dev-taki's `close_month` inside one transaction. The web gets a `MonthCloseGate` in the ledger pages that opens `MonthCloseDialog` for the earliest ended, unclosed month.

**Tech Stack:** NestJS, Prisma, Next.js 16.

**Spec:** `README.md` and dev-taki `supabase/migrations/0004_savings.sql` (`month_closes`, `month_has_ended`, `close_month`), `supabase/tests/0004_savings.test.sql` (close cases), `src/domain/savings.ts` (`needsMonthClose`, `nextMonthToClose`, `suggestAllocation`, already in `@barakah/shared` from 08), `src/features/savings/{MonthCloseGate,MonthCloseDialog}.tsx` + tests.

## Global Constraints

- Everything in `README.md` → Global Constraints.
- Branch `feat/month-close` from `origin/develop` after 08 is merged. PR title `feat: month close and savings allocation`.
- A month closes only after it has ended on the closing user's profile timezone clock. Each allocation is more than zero and lands in a sector of the same ledger. The close row and all entries are written together or not at all.
- Viewers are never asked and cannot close (403).
- "Later" postpones only for the current page view (dev-taki keeps it in component state).

## Review Focus

1. **Closing the current month on its last evening in Dhaka:** refused with `month_not_ended`, even if the server's UTC date says otherwise. Test: Task 1 unit test of `monthHasEnded` and e2e with a fake clock.
2. **Two partners confirm the same close at once:** one succeeds; the other gets 409 `month_already_closed` and no duplicate entries exist. Test: Task 1 e2e with concurrent requests.
3. **An allocation with an amount of 0 or a sector of another ledger:** the whole close is refused and no close row is left behind. Test: Task 1 e2e.
4. **Nothing saved (a loss month):** the dialog says `savings.close.nothingSaved` and closing records the month with no entries. Test: Task 2 port of `MonthCloseDialog.test.tsx`.
5. **Three months never closed:** the gate asks for the earliest first, then the next after each close. Test: Task 2 port of `MonthCloseGate.test.tsx`.

## What can go wrong

Written on 2026-12-25 from this plan, dev-taki's code and the code on `develop`. Read it before Task 1. Each risk names the test that shows it is handled; tick it when that test passes.

- [x] **An expense is added to a month that is closed.** Expenses may be dated in the past, also after the close: `saved` changes and the money in the sectors does not. dev-taki allows it. Do the same, and never move money by itself. Test: Task 1 e2e, the entries stay as they were.
- [x] **The amounts changed while the dialog was open.** A partner adds an expense and the confirmed sum is now more than was saved. The dialog loads the month again when the window gets the focus back; the server takes what was confirmed, as dev-taki does. Test: Task 2 component test.
- [x] **What is not allocated disappears.** dev-taki adds the rest to the unallocated sector when confirming, on top of what was typed there. Test: Task 2 component test with a rest and a typed amount.
- [x] **The answer is lost and they confirm again.** 409 `month_already_closed` then means that it worked, or that the partner was first, maybe with other amounts. Close the dialog, load the sectors and say that the month is already closed. Test: Task 2 component test.
- [x] **A sector is deleted while the dialog is open.** The whole close is refused with `sector_not_in_ledger`. Load the sectors again and keep the amounts that were typed. The close takes the same lock on the sectors as 08. Test: Task 1 e2e and Task 2 component test.
- [x] **Two partners in different timezones.** The month ends for one of them first. The clock of the person who closes decides; the other sees the dialog later. Test: Task 1 e2e with two profiles.
- [x] **The gate slows every tab down,** because each page asks for months, closes and sectors. Ask only for writers, and for the sectors only once there is a month to close. Test: Task 2 component test that counts the calls.

---

### Task 1: Month close API

**Files:**

- Modify: `apps/api/prisma/schema.prisma` (migration `month_closes`)
- Create: `apps/api/src/savings/{month-close.service.ts,month-close.controller.ts,month-has-ended.ts}` + `month-has-ended.test.ts`
- Test: `apps/api/test/month-close.e2e-spec.ts`

**Interfaces:**

- `MonthClose { ledgerId → Ledger (cascade), month Date, closedAt DateTime @default(now()), closedById String? → User }`, `@@id([ledgerId, month])`.
- `monthHasEnded(month: string, timeZone: string, at: Date): boolean` = `month < monthKey(at, timeZone)`.
- `MonthCloseService.close(ledger: RequestLedger, userId: string, month: string, entries: { sectorId: string; amountMinor: number; note?: string }[]): Promise<void>`: dev-taki order of checks; error codes `month_not_first` (400), `month_not_ended` (400), `month_already_closed` (409, also on the primary-key race), `allocation_not_positive` (400), `sector_not_in_ledger` (403).
- Routes: `GET /ledgers/:ledgerId/month-closes` → `string[]` (closed months); `GET /ledgers/:ledgerId/months` → `string[]` (months with a row, for the gate); `POST /ledgers/:ledgerId/months/:month/close` `{ entries }` `@LedgerWrite()` → 204.

- [ ] **Step 1: Failing tests:** `monthHasEnded('2026-01-01', 'Asia/Dhaka', new Date('2026-01-31T17:59:00Z')) === false` and `… new Date('2026-01-31T18:00:00Z') === true`; e2e porting the close cases of `0004_savings.test.sql`, plus Review Focus 2 and 3.
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/api test -- month-has-ended && pnpm test:e2e -- month-close`. Expected: FAIL.
- [ ] **Step 3: Implement.** The clock is an injectable `Clock` (`now(): Date`) so e2e can fix it.
- [ ] **Step 4: Run:** same. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(api): month close with savings allocation`

### Task 2: Month close gate and dialog

**Files:**

- Create: `apps/web/src/components/savings/{month-close-gate,month-close-dialog}.tsx`
- Modify: the ledger layout (renders the gate; as in dev-taki, so that "later" lasts from tab to tab), dictionaries (`savings.close.*`)
- Tests: port dev-taki `MonthCloseGate.test.tsx`, `MonthCloseDialog.test.tsx`

**Interfaces:**

- `MonthCloseGate({ ledgerId, currentMonth, canWrite })` (client): loads months, closed months and sectors; picks `nextMonthToClose`; loads that month's `MonthView` for `status.saved`; renders the dialog keyed by month.
- `MonthCloseDialog({ month, savedMinor, sectors, onSubmit, onLater })`: `savings.close.title` with the month name, `savings.close.intro`, one amount row per sector prefilled from `suggestAllocation` (`savings.suggestionLabel`), running `savings.close.allocated` / `savings.close.rest`, `savings.close.tooMuch` when over, confirm and later. Uses `ConfirmDialog` styling from `@barakah/ui` as a modal.

- [ ] **Step 1: Port the tests.**
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test -- month-close`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify:** with the demo seed, give the ledger a past month with income and expenses, open the app: the dialog appears once, "later" hides it until reload, confirming moves money into the sectors (Savings tab balances grow) and it never returns for that month; a viewer never sees it.
- [ ] **Step 5: Commit:** `feat(web): month close prompt and allocation dialog`, then open the PR.
