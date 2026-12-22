# 05 · Months, income tab and ledger status Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Opening a month (copying last month's income and goal), the Income tab (income lines, exact/average, saving goal with suggestion), and the status header every tab shows (income, left after plan, spent, available now, saved, goal).

**Architecture:** dev-taki's `computeStatus` and friends move to `@barakah/shared` in paisa. The API serves one `MonthView` per ledger-month: it opens the month (dev-taki `ensure_month`), loads the status inputs through `StatusInputsService` and computes the status server-side; the web renders it in a `StatusHeader` above every tab. 06 and 07 extend `StatusInputsService`.

**Tech Stack:** NestJS, Prisma, Next.js 16 (server components + server actions), Vitest.

**Spec:** `README.md` and dev-taki `supabase/migrations/0002_budget.sql` (`months`, `income_lines`, `ensure_month`), `supabase/tests/0002_budget.test.sql` (month and income cases), `src/domain/{status,amount,money}.ts` + tests, `src/features/ledger/{api.ts,IncomeEditor.tsx,StatusHeader.tsx,LedgerLayout.tsx}` + tests. Mockups: `Income.html`, the status card in `Plan.html`.

## Global Constraints

- Everything in `README.md` → Global Constraints.
- Branch `feat/months-income` from `origin/develop`. PR title `feat: months, income tab and ledger status`.
- A viewer never opens a month (dev-taki `ensure_month` does nothing for a reader): `GET` of an unopened month returns zeros and empty lines for them, without writing.
- Allowed months in the web: from the ledger's earliest month (or the current month if earlier is none) to next month (dev-taki `LedgerLayout` bounds).

## Review Focus

1. **Two tabs open the same new month at once:** one month row, income lines copied once, not twice. Test: Task 2 e2e with two concurrent `GET`s.
2. **A month opened after a gap of several months:** it copies the latest earlier month that has a row, not just the calendar month before. Test: Task 2 e2e.
3. **Amount typed as `১,২৫,০০০.৫` or `-50` or `1e5`:** first parses to 12500050 paisa; the others show `income.invalidAmount`. Test: Task 1 port of `amount.test.ts`.
4. **Fractional paisa sums** (150.04 − 100.01 − 50.03): exactly zero, never `−৳০`. Test: Task 1 port of `status.test.ts` and `formatTaka` cases.
5. **A viewer opens next month:** no row is created, and they still see a valid zero status. Test: Task 2 e2e.

---

### Task 1: Domain code in `@barakah/shared`

**Files:**

- Create: `packages/shared/src/domain/{status,amount}.ts` + tests (ports of dev-taki `src/domain/status.ts`, `amount.ts`, `money.ts` and their tests)
- Modify: `packages/shared/src/index.ts`

**Interfaces:**

- `StatusInput = { incomeLines: number[]; transfersIn: number[]; transfersOut: number[]; plannedTotals: number[]; expenses: number[]; savingGoal: number }`, every number in paisa (integers).
- `LedgerStatus = { income: number; plannedLeft: number; spent: number; availableNow: number; saved: number; savingGoal: number }`, paisa.
- `computeStatus(i: StatusInput): LedgerStatus`, `previewAdd(i, add: { kind: 'plan' | 'expense'; amount: number }): LedgerStatus`, `wantChecks(itemTotal: number, s: LedgerStatus): { affordTwice: boolean; fullAmountNow: boolean }`, `goalShortfall(after: LedgerStatus): number`, `suggestSavingGoal(pastSaved: number[]): number | null` (rounds down to 50000 paisa = ৳500): same formulas as dev-taki, in paisa.
- `lineTotal(quantity: string | number, unitPriceMinor: number): number`: `Math.round(Number(quantity) * unitPriceMinor)` (dev-taki rounds each line total to the paisa).
- `parseAmount(input: string): { ok: true; value: number /* paisa */ } | { ok: false; error: 'empty' | 'invalid' | 'negative' | 'too_large' }`, `toAsciiDigits(input: string): string`, `formatTaka(paisa: number, locale: 'bn' | 'en'): string`.

- [ ] **Step 1: Port the tests** with every taka value ×100 (e.g. `parseAmount('১,৫০০')` → `{ ok: true, value: 150000 }`; `formatTaka(150000, 'bn') === '৳১,৫০০'`; `formatTaka(-150000, 'bn') === '−৳১,৫০০'`).
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/shared test -- domain`. Expected: FAIL.
- [ ] **Step 3: Port the code** to paisa (no more `toPaisa`/`fromPaisa` round trips inside).
- [ ] **Step 4: Run:** same. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(shared): ledger status and amount parsing from the live app`

### Task 2: Months and income API

**Files:**

- Modify: `apps/api/prisma/schema.prisma` (migration `months_income`)
- Create: `apps/api/src/months/{months.module.ts,months.controller.ts,months.service.ts,status-inputs.service.ts,income.controller.ts}`
- Create: `packages/shared/src/months.ts` (+ export)
- Test: `apps/api/test/months.e2e-spec.ts`

**Interfaces:**

- `Month { ledgerId → Ledger (cascade), month DateTime @db.Date, savingGoalMinor BigInt @default(0) }`, `@@id([ledgerId, month])`; raw SQL checks: day is 1, goal ≥ 0.
- `enum IncomeKind { EXACT AVERAGE }`; `IncomeLine { id uuid, ledgerId → Ledger (cascade), month Date, label String, amountMinor BigInt, kind IncomeKind }`, `@@index([ledgerId, month])`; checks: day 1, amount ≥ 0.
- `MonthsService.ensure(ledger: RequestLedger, month: string): Promise<void>`: no-op unless `canWrite`; inside one transaction inserts the month with the latest earlier month's goal (`ON CONFLICT DO NOTHING` via `$executeRaw`), and only if this call inserted it copies that month's income lines.
- `StatusInputsService.load(ledgerId: string, month: string): Promise<StatusInput>`: income lines and goal now; `plannedTotals`, `expenses`, `transfersIn`, `transfersOut` are `[]` until 06/07.
- `MonthViewSchema = { month: string, savingGoalMinor: number, incomeLines: IncomeLine[], status: LedgerStatus, suggestedSavingGoalMinor: number | null, earliestMonth: string | null }`; `IncomeLineSchema = { id, label, amountMinor, kind: 'exact' | 'average' }`.
- Routes (guarded by `LedgerAccessGuard`, `:month` must match `^\d{4}-\d{2}-01$` else 400):
  - `GET /ledgers/:ledgerId/months/:month` → `MonthView` (calls `ensure` first). `suggestedSavingGoalMinor` = `suggestSavingGoal` of the saved amounts of up to three most recent earlier months with a row (dev-taki `loadPastSaved`, which uses `plannedTotals: []` and goal 0).
  - `PATCH /ledgers/:ledgerId/months/:month` `{ savingGoalMinor: int ≥ 0 }` `@LedgerWrite()`.
  - `POST /ledgers/:ledgerId/income-lines` `{ month, label: trimmed 1–60, amountMinor: int 0…999999999999, kind }` `@LedgerWrite()` → 201.
  - `PATCH /ledgers/:ledgerId/income-lines/:id` `{ label?, amountMinor?, kind? }`, `DELETE …/:id` `@LedgerWrite()`; an id from another ledger → 404.

- [ ] **Step 1: Failing e2e**, porting the month/income cases of `0002_budget.test.sql`, plus:

```ts
it('copies last opened month once under concurrency', async () => {
  await seedMonth(ledger, '2026-01-01', { goal: 500000, lines: [['বেতন', 3800000, 'EXACT']] });
  const [a, b] = await Promise.all([
    as(owner).get(`/ledgers/${ledger}/months/2026-04-01`),
    as(owner).get(`/ledgers/${ledger}/months/2026-04-01`),
  ]);
  expect(a.status).toBe(200);
  expect(b.status).toBe(200);
  expect(
    await prisma.incomeLine.count({ where: { ledgerId: ledger, month: new Date('2026-04-01') } }),
  ).toBe(1);
  expect(a.body.savingGoalMinor).toBe(500000);
});
it('never opens a month for a viewer', async () => {
  const res = await as(viewer).get(`/ledgers/${hhLedger}/months/2026-05-01`).expect(200);
  expect(res.body.status.income).toBe(0);
  expect(
    await prisma.month.count({ where: { ledgerId: hhLedger, month: new Date('2026-05-01') } }),
  ).toBe(0);
});
it('refuses income writes from a viewer', () =>
  as(viewer).post(`/ledgers/${hhLedger}/income-lines`).send(line).expect(403));
it('rejects a month that is not the first', () =>
  as(owner).get(`/ledgers/${ledger}/months/2026-04-02`).expect(400));
```

- [ ] **Step 2: Run, see it fail:** `pnpm test:e2e -- months`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run:** same. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(api): months, income lines and status`

### Task 3: Status header and Income tab

**Files:**

- Create: `apps/web/src/components/ledger/{status-header,income-editor,amount-input}.tsx`, `apps/web/src/lib/month-view.ts`
- Modify: `apps/web/src/app/(app)/ledger/[kind]/layout.tsx` (or a shared server helper the four pages call), `…/income/page.tsx`, `components/shell/month-bar.tsx` (min = `earliestMonth`), dictionaries (`status`, `income`, `ledger.loadFailed`, `common.retry`)
- Tests: port dev-taki `StatusHeader.test.tsx`, `IncomeEditor.test.tsx`

**Interfaces:**

- `getMonthView(ledgerId: string, month: string): Promise<MonthView>` in `lib/month-view.ts` (server, `cache()`d per request). Layouts don't receive `searchParams` in Next 16, so each tab page reads `?m`, resolves the month and renders `<StatusHeader>` itself through a shared `LedgerPage` wrapper.
- `StatusHeader({ status })` follows the status card in `Plan.html`: big `availableNow`, three tiles (income, spent in `--ui-spending`, saved in `--ui-savings`), goal progress bar, `status.behindGoal` when saved < goal. Copy from dev-taki `status.*`.
- `AmountInput` (client): text input, `inputMode="decimal"`, parses with `parseAmount`, shows the matching `income.invalidAmount`-style error.
- `IncomeEditor` follows `Income.html` and dev-taki behaviour: list with kind tag (`নির্দিষ্ট`/`গড়` from `income.*`), add/edit/delete lines, saving goal with `income.suggestion` chip. Read-only (no buttons) when `canWrite` is false. Mutations are server actions that `revalidatePath` the ledger.
- Errors loading the month show `ledger.loadFailed` with `common.retry` (dev-taki `LedgerLayout`).

- [ ] **Step 1: Port the tests.**
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify** at 390×844: add salary, the header updates; next month copies it; month bar stops at next month and at the earliest month; viewer sees no edit controls.
- [ ] **Step 5: Commit:** `feat(web): status header and income tab`, then open the PR.
