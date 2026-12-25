# 08 · Savings sectors, splits and Sunnah template Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Savings tab: default sectors for every ledger with running balances, custom sectors, targets (with the emergency fund range), the monthly split (percent or fixed amount), withdrawing and moving money between sectors, and the Sunnah one-third template.

**Architecture:** `savings_sectors` and `sector_entries` become Prisma models; balances are a grouped sum. Every ledger gets the default sectors when it is created (dev-taki's trigger becomes a `seedSectors(tx, ledgerId)` call in both ledger-creating paths, plus a backfill in the migration). `set_sector_splits` becomes one transactional service method. Pure logic moves to `@barakah/shared`. Month close is 09.

**Tech Stack:** NestJS, Prisma, Next.js 16.

**Spec:** `README.md` and dev-taki `supabase/migrations/0004_savings.sql` (sectors, entries, policies, column grants, `seed_savings_sectors`, `set_sector_splits`), `supabase/tests/0004_savings.test.sql`, `src/domain/savings.ts` + test, `src/features/savings/{SavingsPage,SplitEditor,MoneyForms,SunnahTemplate}.tsx`, `api.ts`, `sectorName.ts` + tests. Mockup: `Savings.html`.

## Global Constraints

- Everything in `README.md` → Global Constraints.
- Branch `feat/savings` from `origin/develop` after 04 and 05 are merged (independent of 06/07 except `useAverageSpent`, which reads expenses: merge after 07). PR title `feat: savings sectors, splits and Sunnah template`.
- Default sectors, in this order, created with Bangla names and shown translated while unrenamed (dev-taki `sectorName.ts`): `জরুরি তহবিল` emergency 40%, `সদকা` sadaqah 10%, `হালাল বিনিয়োগ` investment 30%, `লক্ষ্য` goal 20%, `অবণ্টিত` unallocated (no split).
- Percentages are suggestions, never rulings: the page shows dev-taki's `savings.*` disclaimer. The app records numbers only and moves no real money.
- What clients may change on a sector: name, target, sort. Kind and ledger never change; splits only through the splits route. A sector holding money and the unallocated sector cannot be deleted. Clients create only `custom` and `family` sectors, with no split.
- Religious content (Sunnah template text and source) is verbatim from dev-taki; tick the Islamic principles box.
- The landing page marks what this plan builds as "Coming soon". Take that away in this pull request, in
  `apps/site/src/components/landing/landing-page.tsx`: savings sectors (the Sadaqah card).

## Review Focus

1. **Splits adding up to more than 100%:** the whole update is refused and nothing changes. Test: Task 2 e2e.
2. **Deleting a sector that still holds ৳১:** refused; after withdrawing to zero it can be deleted. Test: Task 2 e2e.
3. **Moving money between sectors fails half-way:** both entries are written or neither (one transaction). Test: Task 2 e2e that moves into a sector of another ledger and checks the source balance is unchanged.
4. **Applying the Sunnah template twice:** one family sector, splits family 33.33 / sadaqah 33.33 / investment 33.34, every other non-unallocated sector 0. Test: Task 3 component test against a fake API and Task 2 e2e of the two calls.
5. **A renamed default sector in English UI:** shows the user's name, not the translation. Test: Task 3 port of `sectorName.test.ts`.

## What can go wrong

Written on 2026-12-25 from this plan, dev-taki's code and the code on `develop`. Read it before Task 1. Each risk names the test that shows it is handled; tick it when that test passes.

- [ ] **A sector is deleted while money comes in.** The delete checks the balance, a deposit lands, and the cascade takes it along. Lock the sector row (`FOR UPDATE`) both when deleting it and when writing an entry. Test: Task 2 e2e, both at once.
- [ ] **Percents added as floats.** Three parts of 33.33, 33.33 and 33.34 must be exactly 100, and 100.01 must be refused. Add hundredths as whole numbers. Test: Task 1 unit test and Task 2 e2e.
- [ ] **Two partners save a split at the same moment.** Each is at most 100, together they are not. Lock the ledger's sectors first, then add up. Test: Task 2 e2e, both at once.
- [ ] **A ledger without sectors.** The version before this one still runs while the migration does, and a household made then gets none. `seedSectors` does nothing when the ledger has an unallocated sector, and listing the sectors calls it for a writer when there are none. Two pages may do that at once, so it locks the ledger row (`FOR UPDATE`) before it looks. Test: Task 2 e2e, two requests at once give five sectors.
- [ ] **Withdrawing or moving is sent twice,** when only the answer was lost. The form sends ids it made, by the rules of 07's decision 1: one for a withdrawal, two for a move, which writes two entries. Test: Task 2 e2e.
- [ ] **The Sunnah template stops halfway:** the family sector is there, the split is not. Applying it again finds the sector and goes on. Test: Task 3 component test, the second call fails once.
- [ ] **Withdrawing or moving more than a sector holds.** The forms refuse it with `savings.overBalance`, as in dev-taki. The API does not check, as in dev-taki, so two partners at once can still go below zero; it then shows as `−৳`, and the sector cannot be deleted until it is zero. Test: Task 3 component test and Task 2 e2e.
- [ ] **An entry in a month far away.** Use `OpenMonthSchema`, as the other tabs do. Test: Task 2 e2e, 400.

---

### Task 1: Savings logic in `@barakah/shared`

**Files:**

- Create: `packages/shared/src/domain/savings.ts` + test (port, in paisa)

**Interfaces:**

- `SectorKind`, `SectorSplit = { id; splitPercent: number | null; splitAmountMinor?: number | null; kind }`, `Allocation = { sectorId: string; amountMinor: number }`.
- `percentTotal(percents: number[]): number`, `suggestAllocation(savedMinor: number, sectors: SectorSplit[]): Allocation[]` (whole taka per sector, remainder to unallocated), `emergencyTarget(avgMonthlySpentMinor: number): { min: number; max: number }`, `needsMonthClose(month, currentMonth, closed: ReadonlySet<string>): boolean`, `nextMonthToClose(months: string[], currentMonth, closed): string | null` (09 uses the last two).

- [ ] **Step 1: Port** `savings.test.ts` with values ×100.
- [ ] **Step 2: Run, see it fail:** `pnpm --filter @barakah/shared test -- savings`. Expected: FAIL.
- [ ] **Step 3: Port the code.**
- [ ] **Step 4: Run:** same. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(shared): savings split and allocation logic`

### Task 2: Sectors and entries API

**Files:**

- Modify: `apps/api/prisma/schema.prisma` (migration `savings_sectors`, with the backfill insert for existing ledgers)
- Create: `apps/api/src/savings/{savings.module.ts,sectors.controller.ts,sectors.service.ts,seed-sectors.ts}`, `packages/shared/src/savings.ts`
- Modify: `apps/api/src/ledgers/personal-ledger.ts` and `apps/api/src/households/households.service.ts` (`create`) to call `seedSectors`; demo seed
- Test: `apps/api/test/savings.e2e-spec.ts`

**Interfaces:**

- `enum SectorKind { EMERGENCY SADAQAH INVESTMENT GOAL FAMILY CUSTOM UNALLOCATED }`.
- `SavingsSector { id uuid, ledgerId → Ledger (cascade), name String, kind SectorKind, targetMinor BigInt?, splitPercent Decimal? @db.Decimal(5,2), splitAmountMinor BigInt?, sort Int @default(0) }`; raw SQL: unique `(ledger_id) where kind = 'UNALLOCATED'`, unique `(ledger_id) where kind = 'FAMILY'`, checks name not blank, percent 0–100, not both split kinds.
- `SectorEntry { id uuid, sectorId → SavingsSector (cascade), month Date, amountMinor BigInt /* ≠ 0, negative = withdrawal */, note String?, createdById String? → User, createdAt }`.
- `seedSectors(tx, ledgerId: string): Promise<void>`.
- Schemas: `SectorSchema = { id, name, kind: lowercase kind, targetMinor: number | null, splitPercent: number | null, splitAmountMinor: number | null, sort, balanceMinor: number }`.
- Routes (ledger-guarded; writes `@LedgerWrite()`):
  - `GET /ledgers/:ledgerId/sectors` → `Sector[]` by `sort`, with balances.
  - `POST /ledgers/:ledgerId/sectors` `{ name, kind: 'custom' | 'family' }` → custom `sort: 100`; family uses the seeded name `পরিবার` and `sort: 6`; a second family → 409.
  - `PATCH /ledgers/:ledgerId/sectors/:id` `{ name?, targetMinor?: int ≥ 0 | null, sort? }`.
  - `DELETE /ledgers/:ledgerId/sectors/:id` → 204; balance ≠ 0 → 409 `sector_has_money`; unallocated → 400 `sector_required`.
  - `PUT /ledgers/:ledgerId/sector-splits` `[{ sectorId, percent?: number | null, amountMinor?: number | null }]` → 204 (dev-taki `set_sector_splits`: both set → 400; sector of another ledger or a split on unallocated → 403; sum > 100 → 400 `split_over_100`; all in one transaction).
  - `POST /ledgers/:ledgerId/sector-entries/withdraw` `{ id: uuid, sectorId, month, amountMinor > 0, note? }` (stores −amount).
  - `POST /ledgers/:ledgerId/sector-entries/move` `{ outId: uuid, inId: uuid, fromId, toId, month, amountMinor > 0, note? }` (two entries, one transaction; both sectors must be this ledger's).
  - `GET /ledgers/:ledgerId/average-spent?month=` → `{ averageMinor: number | null }` (dev-taki `useAverageSpent`: up to three earlier months, the viewed month only when nothing earlier exists).

- [ ] **Step 1: Failing e2e**, porting every case of `0004_savings.test.sql` except month close, plus Review Focus 1–4 (API side) and: a new user's personal ledger has the five default sectors; a viewer gets 403 on each write route.
- [ ] **Step 2: Run, see it fail:** `pnpm test:e2e -- savings`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run:** `pnpm test:e2e`. Expected: PASS (other suites still create ledgers correctly with sectors).
- [ ] **Step 5: Commit:** `feat(api): savings sectors, splits and entries`

### Task 3: Savings tab

**Files:**

- Create: `apps/web/src/components/savings/{sector-list,sector-row,split-editor,money-forms,sunnah-template}.tsx`, `apps/web/src/lib/sector-name.ts` + test
- Modify: `…/savings/page.tsx`, dictionaries (`savings` minus `savings.close.*`, which 09 adds)
- Tests: port dev-taki `SavingsPage.test.tsx`, `sectorName.test.ts`

**Interfaces:**

- `sectorDisplayName(sector: { name: string; kind: string }, t: Dictionary): string` (port of `useSectorName`/`hasSeededName`).
- `applySunnah(sectors: Sector[], api): Promise<void>`: finds or creates the family sector, then sends the splits described in Review Focus 4 (port of `SavingsPage.applySunnah`).
- Page follows `Savings.html`: total saved (`--ui-savings`), the "records only" line, four action buttons (withdraw, move, change split, Sunnah), the disclaimer, sectors with icon, balance, target progress (emergency shows `emergencyTarget` range from average spent), split share. Read-only for viewers.

- [ ] **Step 1: Port the tests**, plus `applySunnah` against a fake API recording calls.
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test -- savings sector-name`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify** at 390×844: change a split past 100% (error), add a custom sector, move ৳৫০০, withdraw, apply Sunnah and read the result; switch to English and see translated default names.
- [ ] **Step 5: Commit:** `feat(web): savings tab with splits and Sunnah template`, then open the PR.
