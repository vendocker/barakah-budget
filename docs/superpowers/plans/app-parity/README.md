# App parity: one plan per pull request

These plans rebuild the live app (dev-taki/barakah-budget, React + Supabase) inside this
repository (Next.js + NestJS + Postgres), feature for feature, with the new look. Each plan is one
pull request and is sized for one fresh Claude Code session.

## Order

Three people work at the same time, each on their own branch. A plan starts as soon as the plans it
builds on are merged, not when the previous number is. This table decides, wherever another text
seems to say otherwise:

| Plan | Who             | Start after          | Merge after | Why                                                            |
| ---- | --------------- | -------------------- | ----------- | -------------------------------------------------------------- |
| 02   | `KhalidHasan03` | 01                   | 01          | The data core and shell everything else uses                   |
| 03   | `KhalidHasan03` | 02                   | 02          |                                                                |
| 05   | `mmhriad`       | 02                   | 02          | Uses the ledger and month core only, not sign-in or households |
| 04   | `KhalidHasan03` | 03                   | 03          | Invites return through the sign-in page                        |
| 06   | `mmhriad`       | Task 1: 01; rest: 05 | 04, 05      | Task 1 is pure logic; the API extends 04's `authorNames`       |
| 07   | `Khadizasriti`  | 05                   | 06          | Reuses 06's classify sheet and verdicts                        |
| 08   | `KhalidHasan03` | 04, 05               | 07          | Seeds sectors in 04's household; average spending reads 07     |
| 09   | `KhalidHasan03` | 08                   | 08          | Allocates to 08's sectors                                      |
| 10   | `mmhriad`       | 07                   | 07          | The job reads expenses and plan items                          |
| 11   | `Khadizasriti`  | 07                   | 10          | Extends 10's `sw.js`: do Task 1 first, Task 2 last             |
| 12   | `KhalidHasan03` | 09, 10, 11           | 09, 10, 11  | Copies into the finished schema                                |
| 13   | `mmhriad`       | 12 and the cutover   | 12          | First improvement after the move                               |

`Khadizasriti` does the domain split (issue #14) and the landing page (#16) before 07.

- **Starting before a "merge after" plan is in:** build the parts that do not need it first, with the
  names from "Shared names". Finish the rest once it is merged and pulled in.
- **06, Task 1 is its own small pull request** (branch `feat/classify-logic`, title
  `feat(shared): classify questions and sources from the live app`), so it need not wait for 05. It
  does not close issue #6.
- **Files several people touch** (`schema.prisma`, the dictionaries, `AppMenu`,
  `status-inputs.service.ts`): on a conflict keep both sides. If `develop` got a new migration, delete
  your own unmerged one, pull, and generate it again with `pnpm db:migrate`, adding back any raw SQL,
  so migrations stay in order.

| #   | File                         | Branch                     | PR title                                                        |
| --- | ---------------------------- | -------------------------- | --------------------------------------------------------------- |
| 01  | `01-ui-foundation.md`        | `feat/ui-foundation`       | `feat(ui): shared ui package with shadcn foundation and themes` |
| 02  | `02-core-data-and-shell.md`  | `feat/core-data-shell`     | `feat: parity data core and mobile app shell`                   |
| 03  | `03-sign-in.md`              | `feat/sign-in`             | `feat(auth): email link, Google and phone code sign-in`         |
| 04  | `04-household.md`            | `feat/household`           | `feat: households, invites and onboarding`                      |
| 05  | `05-months-income-status.md` | `feat/months-income`       | `feat: months, income tab and ledger status`                    |
| 06  | `06-plan-and-classify.md`    | `feat/plan-classify`       | `feat: plan tab with the think-before-buying questions`         |
| 07  | `07-expenses-transfers.md`   | `feat/expenses`            | `feat: expenses tab and personal-household transfers`           |
| 08  | `08-savings-sectors.md`      | `feat/savings`             | `feat: savings sectors, splits and Sunnah template`             |
| 09  | `09-month-close.md`          | `feat/month-close`         | `feat: month close and savings allocation`                      |
| 10  | `10-reminders.md`            | `feat/reminders`           | `feat: daily reminders by push and email`                       |
| 11  | `11-pwa.md`                  | `feat/pwa`                 | `feat(web): installable PWA with offline shell`                 |
| 12  | `12-supabase-migration.md`   | `chore/supabase-migration` | `chore: migrate live data from Supabase`                        |
| 13  | `13-charts.md`               | `feat/charts`              | `feat(web): monthly trend, plan split and savings charts`       |

13 is the first improvement after the migration, not part of parity: it starts once 12 is merged
and the live users have moved to this app. It follows every Global Constraint below except the
parity rule.

### After the move

Things people will miss that dev-taki does not have either, so no plan builds them. They need a
design first, because `docs/superpowers/design/mobile-ui/` has no screen for them.

- **Deleting one's own expense or transfer,** for a typing mistake (07, decision 2). The first one to do.
- **Changing one's name.** People who sign in by phone are all called "User" to their household.
  `PATCH /me` already takes `displayName`; only the screen is missing.

## Running one plan in a Claude session

Start a fresh session at the repository root and paste, with the number changed:

```text
Implement docs/superpowers/plans/app-parity/05-months-income-status.md.
Read docs/superpowers/plans/app-parity/README.md first: its Global Constraints apply to every task.
Branch from an up-to-date origin/develop as the plan says, work task by task with the tests first,
run the PR template's checks, then open the PR with the title the plan gives.
```

The session should use `superpowers:executing-plans` (native execution): it costs the fewest
tokens. `superpowers:subagent-driven-development` reads everything afresh for each task and costs
several times more; use it only when asked.

## Global Constraints

Every task in every plan includes these.

- **Parity source.** Behaviour, copy and tests come from
  `https://github.com/dev-taki/barakah-budget` at commit
  `4b1ed851313006b88f0dd37064d0ddd6f1d5ded4`. Before the first task, clone it read-only next to the
  repo: `git clone https://github.com/dev-taki/barakah-budget ../dev-taki-ref && git -C ../dev-taki-ref checkout 4b1ed85`.
  Each plan names the files to port. Where this plan and the dev-taki code disagree on behaviour,
  the dev-taki code wins; where they disagree on structure (file names, framework), this plan wins.
- **Parity rule.** No feature that dev-taki does not have, and none of its features left out,
  except the two exclusions below. Improvements come after the migration.
- **Excluded on purpose.** The subscription gate (`VITE_REQUIRE_SUBSCRIPTION`,
  `SubscriptionPending`, `checkSubscribed`) belongs to the Cloud payments project. The `/setup`
  page and `SetupGuard` exist because a Supabase build can ship without config; here the API and
  web already refuse to start without valid env, so they are not ported.
- **Look.** Screens follow `docs/superpowers/design/mobile-ui/*.html`. Copy comes from dev-taki's
  `src/i18n/bn.json` and `en.json`, not from the mockups: where they differ, the JSON wins. Dark
  theme is the default, light is the option; tokens are in `docs/superpowers/design/mobile-ui/README.md`.
  Icons are `lucide-react` only. Touch targets are at least 44px. Mobile first; the layout is a
  single column up to 480px wide, centred on larger screens.
- **Loading.** Never render visible "Loading…" text. Use `Skeleton` from `@barakah/ui` shaped like
  the content, with one `<span role="status" className="sr-only">` carrying `common.loading`.
  Next.js `loading.tsx` files render skeletons.
- **Money.** Stored as `BigInt` minor units (paisa) in columns named `…Minor`, sent over the API as
  JSON numbers named `…Minor`, exactly like today's code (`packages/shared/src/money.ts`). dev-taki
  stores `numeric(12,2)` taka; a port multiplies its test values by 100. The largest amount is
  `999999999999` paisa (dev-taki's `numeric(12,2)` limit). User input is parsed with dev-taki's
  `parseAmount` (ported in 05; it accepts Bangla digits and lakh grouping) and shown with its
  `formatTaka` (`৳১,৫০০` in Bangla, `−৳` for negatives).
- **Months.** A month is the date of its first day, `YYYY-MM-01`, in the user's profile timezone
  (default `Asia/Dhaka`). Web URLs carry it as `?m=YYYY-MM-01`, as dev-taki does.
- **Ledger access.** dev-taki's row-level security becomes `LedgerAccessService` (built in 02).
  Read: the personal ledger's owner, or any member (partner or viewer) of the household. Write:
  the personal ledger's owner, or a partner of the household. A ledger the caller cannot read
  answers 404; one they can read but not write answers 403 on writes.
- **Errors.** dev-taki's SQL error codes map to HTTP: `28000` → 401, `22023` → 400, `23505` → 409,
  `42501` → 403, `P0002` → 404. The JSON body is `{ message, code }` where `code` is a stable
  snake_case key the web translates; the plans name the keys.
- **Database changes.** Prisma migrations only (`pnpm --filter @barakah/api exec prisma migrate dev --name <name>`).
  Constraints Prisma cannot express (partial unique indexes, checks) go as raw SQL appended to the
  generated migration file, each with a comment naming the dev-taki migration it comes from.
  There is no production data in this app yet (the live app is dev-taki), so 02 may drop the old
  tables; from 03 on, follow `docs/database.md` (expand/contract).
- **Tests.** Port the dev-taki test of every function and component you port, with the same cases.
  API behaviour gets e2e specs in `apps/api/test/*.e2e-spec.ts` against the test database. Every
  access rule gets an e2e case for a stranger (404), a viewer writing (403) and a partner (2xx).
- **Checks before the PR.** `pnpm lint`, `pnpm typecheck`, `pnpm test:changed`,
  `pnpm test:e2e:changed`, then open the app with `pnpm dev` and walk the screens the plan names
  at 390×844. Fill in `.github/pull_request_template.md`. One PR per plan, squash-merged into
  `develop`, conventional-commit title as listed above.
- **Docs.** Update `docs/` in the same PR when setup, env or operations change, as the plans say.

## Shared names (used across plans)

These names are fixed here so that plans written separately agree.

| Thing                        | Name                                                                                                                | Plan                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Ledger kinds                 | Prisma enum `LedgerKind { PERSONAL HOUSEHOLD }`; API `'personal' \| 'household'`                                    | 02                     |
| Household roles              | Prisma enum `HouseholdRole { PARTNER VIEWER }`; API `'partner' \| 'viewer'`                                         | 02                     |
| Ledger in a request          | `req.ledger: { id: string; kind: 'personal' \| 'household'; householdId: string \| null; canWrite: boolean }`       | 02                     |
| Read guard / write decorator | `LedgerAccessGuard`, `@LedgerWrite()`                                                                               | 02                     |
| Tiers                        | Prisma enum `Tier { NECESSITY NEED WANT }`; API `'necessity' \| 'need' \| 'want'`                                   | 06                     |
| Ported domain code           | `packages/shared/src/domain/<file>.ts`, same file names as dev-taki's `src/domain`                                  | 02 (month), 05, 06, 08 |
| Month view endpoint          | `GET /ledgers/:ledgerId/months/:month` → `MonthView`                                                                | 05                     |
| Status calculation           | `computeStatus(input: StatusInput): LedgerStatus` in `packages/shared/src/domain/status.ts`                         | 05                     |
| Status inputs on the server  | `StatusInputsService.load(ledgerId, month): Promise<StatusInput>` in `apps/api/src/months/status-inputs.service.ts` | 05                     |
| Web ledger routes            | `/ledger/personal/{plan,expenses,savings,income}`, `/ledger/household/{…}`                                          | 02                     |
| Selected household cookie    | `barakah_household` (household id), replaces dev-taki's localStorage key                                            | 02                     |
| Onboarded cookie             | `barakah_onboarded=1`, replaces dev-taki's localStorage key                                                         | 04                     |

### Status grows PR by PR

`StatusInputsService.load` starts in 05 with income lines and the saving goal and returns empty
arrays for the rest. 06 fills `plannedTotals`, 07 fills `expenses`, `transfersIn` and
`transfersOut`. Each of those PRs adds its e2e case to `apps/api/test/months.e2e-spec.ts`.
