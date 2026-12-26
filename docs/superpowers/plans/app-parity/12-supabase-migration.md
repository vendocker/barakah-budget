# 12 · Migrate live data from Supabase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A tested, repeatable script that copies every user and every figure from the live dev-taki Supabase database into this app's Postgres with the same ids, plus the runbook for the cutover day.

**Architecture:** `scripts/migrate-from-supabase.mjs` reads the Supabase Postgres directly (`pg`, connection string from the Supabase dashboard, read-only role) and writes through Prisma in one transaction per table group, in dependency order. It is idempotent (upserts by primary key), has `--dry-run`, and ends with a verification report (row counts and per-ledger sums on both sides). Dropping `user.password_hash` (the end of 03's expand/contract) is a pull request of its own, see "Decided while building".

**Tech Stack:** Node 22, `pg`, Prisma, Vitest, Docker (a throwaway Postgres loaded with dev-taki's schema for tests).

**Spec:** `README.md` and dev-taki `supabase/migrations/0001`–`0005` (source schema), `release/setup.sql` (what a live project has), and this repo's Prisma schema after 02–10.

## Global Constraints

- Everything in `README.md` → Global Constraints.
- Branch `chore/supabase-migration` from `origin/develop` after 09, 10 and 11 are merged. PR title `chore: migrate live data from Supabase`.
- Ids are kept: every uuid in Supabase is the same uuid here, so invite links, push endpoints and authorship stay valid.
- Amounts: `numeric(12,2)` taka → `BigInt` paisa with exact decimal arithmetic (`round(amount * 100)::bigint` in the SELECT), never JavaScript floats. Quantities stay decimals as strings. Percents stay `Decimal(5,2)`.
- Enum values map lowercase → uppercase (`partner` → `PARTNER`, `household` → `HOUSEHOLD`, `bkash` → `BKASH`, `exact` → `EXACT`, sector kinds likewise).
- Supabase stores phones without `+` (`8801…`); store E.164 with `+`.
- Users come from `auth.users` joined to `public.profiles`; Google sign-ins come from `auth.identities` where `provider = 'google'` (`provider_id` is the Google `sub`) into `OAuthAccount`.
- Not copied: Supabase sessions (everyone signs in again once), `reminder_log` older than 2 days, expired or accepted invites.
- The source is never written to. The script refuses to run against a target that already has users unless `--resume` is given.
- The live app's VAPID keys must become this app's VAPID keys, or existing push subscriptions stop working; the runbook says so.

## Review Focus

1. **A ledger's money totals differ by one paisa after the copy:** the verification fails the run (non-zero exit) and names the ledger. Test: Task 2 verification unit test with a deliberately off-by-one target.
2. **The script is stopped half-way and run again:** no duplicates, and the result equals a clean run. Test: Task 1 e2e that aborts after the households group and reruns with `--resume`.
3. **A user who signed in only by phone, or only by Google (no email):** copied with `email: null` and their phone or OAuth link. Test: Task 1 e2e fixture rows.
4. **An expense whose plan item was deleted (null link) and an author who left the household:** both copied as is. Test: Task 1 e2e fixture rows.
5. **Two Supabase auth users with the same email in different case:** stopped with a clear report before writing anything (this app's email is unique lowercase). Test: Task 1 e2e fixture.

## What can go wrong

Written on 2026-12-25 from this plan, dev-taki's code and the code on `develop`. Read it before Task 1. Each risk names the test that shows it is handled; tick it when that test passes.

**Before anything is copied**

- [x] **The connection string is a password.** On the command line it stays in the shell's history and in `ps`. Read it from `SUPABASE_DB_URL`, and never print it. Test: Task 1, an error does not contain it.
- [x] **An address nobody confirmed.** Anyone can type someone else's email. Such an account was never opened, so it should have no figures. Accounts with neither `email_confirmed_at` nor `phone_confirmed_at` are left out and listed; if one has entries or a household, the run stops. Check that Supabase never confirmed addresses by itself (Auth settings, "Confirm email"), because then the column says nothing. Test: Task 1 e2e fixture for both.
- [x] **Rows this app would refuse:** months before 2020, control characters in names, texts longer than our limits, quantities with more decimals than ours. The check before the copy reads them through the schemas of `@barakah/shared` and lists them all, not only the first. Test: Task 1 e2e fixture.
- [x] **Empty is not the same as missing.** Supabase may hold `''` for a phone or an email. Store `null`, before the phones are checked. Test: Task 1 unit test.

**While it runs**

- [x] **People keep writing.** Taking the table rights from `authenticated` is not enough: `create_household`, `close_month`, `set_sector_splits`, `save_push_subscription` and the other `security definer` functions still write, and a new sign-up still creates a profile and a ledger. Step 3 of the runbook stops all three. The script reads everything in one `REPEATABLE READ` transaction, also in the rehearsal, so that the figures belong together. Test: Task 1 e2e, a row added during the run is not half copied.
- [x] **Sectors twice.** 08 seeds them when a ledger is created through the app. The copy writes ledgers directly and must not call that. Test: Task 1 e2e, five sectors per ledger.
- [x] **A second run overwrites new entries.** After the switch, `--resume` would put old figures back. When a run ends with a green verification, the script writes that down in the target, in a schema of its own (`supabase_copy.finished`); from then on it always refuses. Test: Task 1 e2e.

**After it**

- [x] **The old app goes on reminding people.** `pg_cron` runs its `send-reminders` every five minutes with the service key, whatever `authenticated` may do, so everyone would get two reminders a day. Step 3 of the runbook unschedules it before `REMINDERS_ENABLED=true` is set here.
- [x] **The rehearsal writes to real people.** Staging then holds their real addresses. Before the copy, point its `SMTP_URL` at a mail catcher and leave `REMINDERS_ENABLED` and SMS off; delete the data afterwards. It is an amanah, not test data. Add this to step 2 of the runbook.
- [x] **People are asked to sign in again and think their data is gone.** Tell them before, in the live app: same email, same phone or same Google account. Someone who signs in with another one gets a new, empty budget. Add this to step 1 of the runbook.
- [ ] **The version before still reads `password_hash`.** No code uses it, but Prisma asks for every column of its schema. First release a version with `passwordHash String? @ignore` (no migration needed); drop the column in the release after that. Test: `schema.prisma` of the released version has the `@ignore`.

## Decided while building

- **The Supabase address is that of `postgres`,** not of a read-only role: hosted Supabase lets no role of one's own read the `auth` schema. The script opens a read-only transaction instead, with `row_security = off`, so that a role that may not see every row gets an error and not a smaller copy.
- **Sectors are written together with their ledgers,** before the months: the base seed of a deploy gives five sectors to any ledger without, which would block a `--resume`.
- **An email or phone that was never confirmed is not copied,** also when the rest of the account is: its real owner could otherwise sign in to it. A Google account counts as confirmed, also without an address.
- **`--resume` refuses a database with people who are not in Supabase,** so that it cannot be mixed into another one.
- **The check before the copy and the reading** are files of their own: `scripts/lib/supabase-check.mjs` and `supabase-source.mjs`. The tests of `scripts/` run with Vitest, like the others there. `verify` compares figures that were read before, so the source is closed before the first write.
- **`password_hash` is dropped in a pull request of its own,** not in this one: the version with `@ignore` (#60) must be released to `main` first. That is Task 3, steps 2 and 3.

---

### Task 1: The copy script

**Files:**

- Create: `scripts/migrate-from-supabase.mjs`, `scripts/lib/supabase-mapping.mjs` + `supabase-mapping.test.mjs`
- Create: `apps/api/test/supabase-migration.e2e-spec.ts`, `apps/api/test/fixtures/supabase-source.sql` (dev-taki migrations 0001–0005 with a minimal `auth` schema stub, plus fixture rows covering Review Focus 3–5)
- Modify: root `package.json` (`"db:migrate-from-supabase": "node scripts/migrate-from-supabase.mjs"`), `apps/api/package.json` dev deps (`pg`)

**Interfaces:**

- CLI: `pnpm db:migrate-from-supabase [--dry-run] [--resume]`; the source is `SUPABASE_DB_URL`, the target `DATABASE_URL`, both from the environment.
- `supabase-mapping.mjs` exports one pure function per table, `mapUser(authRow, profileRow)`, `mapHousehold(row)`, … `mapPushSubscription(row)`, each returning the Prisma `create` data; and `ORDER`: users → oauth accounts → households → household members → household invites → ledgers → months → income lines → verdicts → plan items → expenses → transfers → savings sectors → sector entries → month closes → push subscriptions → reminder log.
- Preflight (before any write): duplicate lowercase emails, phones that are not Bangladeshi E.164, rows violating this app's checks, accounts never confirmed that have figures. Any finding → report and exit 1.

- [x] **Step 1: Failing tests:** mapping unit tests (enum case, paisa conversion given the SQL already returns paisa, phone `8801712345678` → `+8801712345678`, display name kept); e2e that loads `supabase-source.sql` into a second test database, runs the script, and asserts counts, a few exact rows, Review Focus 2–5.
- [x] **Step 2: Run, see them fail:** `node --test scripts/lib/supabase-mapping.test.mjs && pnpm test:e2e -- supabase-migration`. Expected: FAIL.
- [x] **Step 3: Implement.** Each group is one Prisma transaction of `upsert`s keyed by the source primary key.
- [x] **Step 4: Run:** same. Expected: PASS.
- [x] **Step 5: Commit:** `chore: script to copy live data from Supabase`

### Task 2: Verification report

**Files:**

- Create: `scripts/lib/supabase-verify.mjs` + `supabase-verify.test.mjs`
- Modify: `scripts/migrate-from-supabase.mjs` (runs the verification last, also on `--dry-run` against the source only)

**Interfaces:**

- `verify(source, target): Promise<{ ok: boolean; tables: { name; source: number; target: number }[]; ledgers: { ledgerId; field; source: string; target: string }[] }>`: counts per table; per ledger and month: income, plan totals, expenses, transfers in/out, saving goal; per sector: balance. Paisa compared as strings.
- Exit code 1 and a printed table when `ok` is false.

- [x] **Step 1: Failing test:** a target with one expense 1 paisa short makes `ok` false and names that ledger and `expenses`.
- [x] **Step 2: Run, see it fail:** `node --test scripts/lib/supabase-verify.test.mjs`. Expected: FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run:** same, and the e2e from Task 1. Expected: PASS.
- [x] **Step 5: Commit:** `chore: verify the Supabase copy figure by figure`

### Task 3: Drop the password column and write the runbook

**Files:**

- Modify: `apps/api/prisma/schema.prisma` (remove `passwordHash`; migration `drop_password_hash`)
- Create: `docs/runbooks/supabase-migration.md`
- Modify: `docs/runbooks/README.md` (index) if present

**Runbook contents (each a numbered step with the exact command):**

1. A week before: set this app's VAPID keys to the live app's; register the new Google OAuth redirect URI; if phone mode is used, configure the SMS provider; announce a short read-only window, and that everyone signs in once more, with the same email, phone or Google account.
2. Rehearsal: restore a copy of the live Supabase database into a scratch project, run `--dry-run`, then a full run into staging, whose mail goes to a mail catcher and where reminders and SMS are off; walk the app with a real account (Plan, Expenses, Savings, Income for both ledgers).
3. Cutover: put the live app in read-only (Supabase: revoke insert/update/delete on the tables and `execute` on the writing functions from `authenticated`, turn off new sign-ups, and `select cron.unschedule('send-reminders');`), take a Supabase backup, run the script against production, check the verification report is all green, then set `REMINDERS_ENABLED=true`.
4. Switch the domain to this app; keep Supabase read-only for 30 days, then delete the project after a final backup.
5. Rollback: until the domain switch, set `REMINDERS_ENABLED=false`, undo what step 3 changed on Supabase (rights, functions, sign-ups, the cron job) and stop; after it, there is no automatic way back (writes would diverge), so rollback means fixing forward.

- [x] **Step 1:** Write the runbook.
- [ ] **Step 2 (own pull request, later):** Drop the column, once a version with `@ignore` on it is released; run `pnpm db:migrate && pnpm test:e2e`. Expected: PASS.
- [ ] **Step 3 (own pull request, later): Commit:** `chore(api): drop the unused password hash column`, then open the PR.
