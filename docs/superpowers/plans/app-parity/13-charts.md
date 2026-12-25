# 13 · Charts: monthly trend, plan split and savings sectors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Three small charts that let a user see their money over time at a glance: a Summary screen with income, spending and savings for the last 6 or 12 months; a split bar of the month's plan by tier on the Plan tab; and a bar per savings sector with its target on the Savings tab.

**Architecture:** The API gets one read-only endpoint that returns a status summary for a range of months, computed with the same `computeStatus` as `MonthView`. The plan split and the sector bars need no new endpoint: they are drawn from data the Plan and Savings tabs already load. All charts are hand-written SVG or CSS in `apps/web/src/components/charts/`, with pure geometry helpers that carry the unit tests. No chart library.

**Tech Stack:** NestJS, Prisma, Next.js 16, React, CSS transitions.

**Spec:** `README.md` (Global Constraints, Shared names) and the mockups `docs/superpowers/design/mobile-ui/{Trends,TrendsLight,PlanTiers,SavingsBars,SavingsBarsLight}.html`. Data shapes come from 05 (`MonthView`, `LedgerStatus`, `StatusInputsService`), 06 (`PlanItem`, `Tier`) and 08 (`Sector`, `emergencyTarget`).

## Global Constraints

- Everything in `README.md` → Global Constraints, **except the parity rule**: this is the first improvement after the migration. dev-taki has no charts, so there is nothing to port; behaviour comes from this plan and the mockups.
- Branch `feat/charts` from `origin/develop` after 12 is merged **and the cutover is done** (the live users are on this app). PR title `feat(web): monthly trend, plan split and savings charts`.
- **No chart library.** SVG and CSS only, no new runtime dependency in `apps/web`. The PWA's first load must not grow by more than 10 KB gzipped (check `next build` output before and after).
- **Every number is also text.** Each chart has `role="img"` with an `aria-label` that states the values, and the trend chart has a table of the same numbers under it. Colour is never the only carrier of meaning: the legend names each colour, and the running month is hatched, not only lighter.
- **Numbers** go through `formatTaka` (Bangla digits in Bangla). Axis labels use thousands: `৫০হা` in Bangla, `50k` in English, from one helper.
- **Motion.** Bars grow from their base on first show, 340 ms, `cubic-bezier(.2,.7,.2,1)`, staggered 45 ms per month (trend), 90 ms per segment (plan split), 60 ms per sector; the target tick fades in after its bar. A change of data (6 ↔ 12 months, an item added) moves bars to their new size with a `transform` transition instead of a jump. Animate only `transform` and `opacity`. Under `prefers-reduced-motion: reduce` nothing animates.
- **Tone** (`docs/islamic-principles.md`): no red warnings, scores, streaks or "failed" labels. Comparisons are stated as plain facts (`charts.planSplit.lastMonthWant`), followed by the line that the split is information, not a judgement.
- **Colours** are the theme tokens from `docs/superpowers/design/mobile-ui/README.md`: income and necessity `--ui-primary`, spent and want `--ui-spending`, saved `--ui-savings`. This PR adds two chart-only tokens to `packages/ui/src/theme.css`: `--ui-chart-need` (dark `#7fa8c9`, light `#3f6f93`) and `--ui-chart-neutral` (`#6b7a72` in both, for the unallocated sector). Both themes are checked.
- New copy goes into both dictionaries (`bn`, `en`) under `charts.*`; the Bangla text is the mockups' text.

## Review Focus

1. **A new user with one month of data:** the trend shows that one month and the rest of the range as empty slots with their month names, not a stretched single bar or an error. Test: Task 1 e2e and Task 2 component test.
2. **A month with a loss (spent more than income):** saved is drawn as zero height with the negative amount in the table and label (`−৳`), never as a bar below the axis. Test: Task 2 unit test of `trendBars`.
3. **The running month:** its saved value is `null` (not computed yet) and its spent bar is hatched, with the `charts.trend.runningNote` line. Test: Task 1 e2e, Task 2 component test.
4. **A plan with only one tier, or an empty plan:** one full-width segment; for an empty plan the split card is not rendered. Test: Task 3 unit test of `tierSplit`.
5. **A sector over its target, or no sector with a target:** the bar is capped at the card width with the full amount still in text; without any target the legend's target entry is hidden. Test: Task 4 unit test of `sectorBars`.

## What can go wrong

Written on 2026-12-25 from this plan, dev-taki's code and the code on `develop`. Read it before Task 1. Each risk names the test that shows it is handled; tick it when that test passes.

- [ ] **Twelve months take twelve times as long.** `StatusInputsService.load` makes several queries for each month. Add `loadRange(ledgerId, months)`, one query for each table, and let `load` use it. Test: Task 1 e2e that counts the queries for 6 and for 12 months.
- [ ] **The chart and the tab disagree.** Both must come from `computeStatus`; no second sum in SQL. Test: Task 1 e2e compares each month with `MonthView`.
- [ ] **A range far away.** `to` goes through `OpenMonthSchema`; the months before 2020 it may include are empty, not an error. Test: Task 1 e2e.
- [ ] **A transfer looks like income.** Moving ৳২০,০০০ into the household raises its income, as in 07. The page of one ledger never adds the figures of another. Test: Task 1 e2e.

---

### Task 1: Month summary endpoint

**Files:**

- Create: `apps/api/src/months/summary.controller.ts`, `apps/api/src/months/summary.service.ts`
- Modify: `apps/api/src/months/months.module.ts`, `packages/shared/src/schemas/months.ts` (summary schema)
- Test: `apps/api/test/months-summary.e2e-spec.ts`

**Interfaces:**

- Consumes: `StatusInputsService.loadRange(ledgerId, months)` (new here, in `status-inputs.service.ts`), `computeStatus` (05); `LedgerAccessGuard` (02).
- Produces: `GET /ledgers/:ledgerId/summary?to=YYYY-MM-01&months=6|12` → `MonthSummary[]`, oldest first, exactly `months` entries ending at `to`:
  `MonthSummarySchema = { month: string, hasData: boolean, incomeMinor: number, spentMinor: number, savedMinor: number | null, running: boolean }`.
  `hasData` is false for months with no `months` row (all amounts 0, `savedMinor` null). `running` is true for the user's current month in their profile timezone; its `savedMinor` is null. Read access only; does **not** call `ensure` (a summary never creates months). `months` other than 6 or 12, or a `to` that is not a first day, answers 400 `invalid_range`.

- [ ] **Step 1: Failing e2e:** a ledger with rows for three past months and the current one: `months=6` returns 6 entries, the first two `hasData: false`; past entries' `incomeMinor`, `spentMinor`, `savedMinor` equal `MonthView.status` of the same month; the current month has `running: true, savedMinor: null`; `months=7` → 400 `invalid_range`; stranger → 404, viewer → 200; no `months` row is created by the call.
- [ ] **Step 2: Run, see it fail:** `pnpm test:e2e -- months-summary`. Expected: FAIL (404 route).
- [ ] **Step 3: Implement `SummaryService.range(ledgerId, to, count, timeZone)`.** Load the month rows in one query, then `loadRange` for the months that have a row (at most 12), and compute each status.
- [ ] **Step 4: Run:** same. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(api): month summary range for charts`

### Task 2: Summary screen with the trend chart

**Files:**

- Create: `apps/web/src/lib/charts/scale.ts` + `scale.test.ts`, `apps/web/src/components/charts/trend-chart.tsx` + `trend-chart.test.tsx`, `apps/web/src/components/charts/charts.css`, `apps/web/src/app/(app)/ledger/[kind]/summary/page.tsx` + `loading.tsx`
- Modify: `packages/ui/src/theme.css` (the two chart tokens), the Plan tab top bar (adds the summary icon button, lucide `ChartColumn`), the status card (taps through to the summary), dictionaries (`charts.trend.*`, `charts.range.*`)

**Interfaces:**

- `niceMax(value: number): number` — smallest of 1, 2, 2.5, 5 × 10ⁿ that is ≥ value (0 → a minimum of ৳1,000 in paisa).
- `axisLabel(minor: number, locale: 'bn' | 'en'): string` — `৫০হা` / `50k`; 0 → `০` / `0`.
- `trendBars(rows: MonthSummary[], plotHeight: number): { month: string; bars: { key: 'income' | 'spent' | 'saved'; height: number; hatched: boolean }[] }[]` — heights against `niceMax` of the largest value; negative saved and null saved give height 0; the running month's spent bar is `hatched`.
- `TrendChart({ rows, locale })` (client): the SVG of `Trends.html` (three bars per month, three gridlines, month labels with the running one bold), the legend, the running note, then the table of the last three past months. Clicking a month links to that month's Plan tab (`?m=`).
- Summary page: back button, `charts.trend.title`, range toggle 6 / 12 (`aria-pressed`, kept in `?range=`), average saved over past months with data (`charts.trend.averageSaved`), and the chart. Skeleton shaped like the chart while loading.

- [ ] **Step 1: Failing tests:** `niceMax(45000_00) === 50000_00`; `niceMax(0) === 1000_00`; `axisLabel(25000_00, 'bn') === '২৫হা'`; `trendBars` cases for Review Focus 1–3; component test: `role="img"` label contains every month's income, the table has three rows, and with `matchMedia('(prefers-reduced-motion: reduce)')` true no element has the `animate` class.
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test -- charts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Bars use `transform: scaleY()` with `transform-box: fill-box; transform-origin: 50% 100%`, the motion values from Global Constraints, and `@media (prefers-reduced-motion: reduce)` in `charts.css`. Changing the range keeps the same `<rect>` elements by month key so the transition runs.
- [ ] **Step 4: Run:** same. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(web): summary screen with monthly trend chart`

### Task 3: Plan split bar on the Plan tab

**Files:**

- Create: `apps/web/src/lib/charts/tier-split.ts` + `tier-split.test.ts`, `apps/web/src/components/charts/plan-split.tsx` + `plan-split.test.tsx`
- Modify: the Plan tab page (renders `PlanSplit` above the item list), dictionaries (`charts.planSplit.*`)

**Interfaces:**

- `tierSplit(items: { tier: Tier; quantity: string; unitPriceMinor: number }[]): { tier: Tier; totalMinor: number; percent: number }[]` — necessity, need, want in that order, tiers with 0 left out, whole percents that add up to 100 (the remainder goes to the largest).
- `PlanSplit({ items, previousItems, locale })`: the card of `PlanTiers.html` — total, the split bar (one segment per tier, 3px gaps, `role="img"` label with the percents), the legend rows with percent and amount, and `charts.planSplit.lastMonthWant` only when `previousItems` has items, followed by `charts.planSplit.notJudgement`. The Plan tab loads `previousItems` from `GET /ledgers/:id/plan-items?month=<previous>`.

- [ ] **Step 1: Failing tests:** `tierSplit` of 18200/6400/2200 taka → 68/24/8 summing to 100; one tier → one entry at 100; empty → `[]`; component: empty items render nothing; with no previous items the comparison line is absent.
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test -- tier-split plan-split`. Expected: FAIL.
- [ ] **Step 3: Implement.** Segments grow with `scaleX` from the left, staggered; after an item is added the widths transition.
- [ ] **Step 4: Run:** same. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(web): plan split by tier on the plan tab`

### Task 4: Sector bars on the Savings tab

**Files:**

- Create: `apps/web/src/lib/charts/sector-bars.ts` + `sector-bars.test.ts`, `apps/web/src/components/charts/sector-bars.tsx` + `sector-bars.test.tsx`
- Modify: the Savings tab page (replaces the plain progress rows of 08 with `SectorBars`, keeping every action button and the disclaimer), dictionaries (`charts.sectors.*`)

**Interfaces:**

- `sectorBars(sectors: Sector[], avgMonthlySpentMinor: number): { id: string; widthPercent: number; targetPercent: number | null; targetMinor: number | null; filledPercent: number | null }[]` — the scale is the largest of all balances and targets; an emergency sector without its own target uses `emergencyTarget(avg).max`; `widthPercent` is capped at 100.
- `SectorBars({ sectors, avgMonthlySpentMinor, locale })`: the card of `SavingsBars.html` — per sector name, balance, the bar in its sector colour, the target tick and `charts.sectors.targetLine` (target and percent filled) when there is a target; the legend's target entry only when any sector has one.

- [ ] **Step 1: Failing tests:** Review Focus 5 cases; emergency 42000 with average spent 12000 → target 72000, 58% filled; component: `role="img"` label per bar names sector and amount.
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test -- sector-bars`. Expected: FAIL.
- [ ] **Step 3: Implement.** Bars grow with `scaleX`, 60 ms apart; the tick fades in 300 ms after its bar.
- [ ] **Step 4: Verify the whole PR:** `pnpm lint && pnpm typecheck && pnpm test:changed && pnpm test:e2e:changed`; `pnpm --filter @barakah/web build` and compare the first-load size with `develop` (≤ 10 KB gzipped more); `pnpm dev`, demo seed, at 390×844 in dark and light: open Summary from the Plan tab, switch 6 ↔ 12 (bars move, no jump), add a plan item (the split moves), open Savings; turn on reduced motion in the browser's devtools and check that nothing animates; check with VoiceOver or the accessibility tree that each chart reads its numbers.
- [ ] **Step 5: Commit:** `feat(web): savings sector bars with targets`, then open the PR.
