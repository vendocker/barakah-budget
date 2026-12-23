# 12 · Migrate live data from Supabase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A tested, repeatable script that copies every user and every figure from the live dev-taki Supabase database into this app's Postgres with the same ids, plus the runbook for the cutover day.

**Architecture:** `scripts/migrate-from-supabase.mjs` reads the Supabase Postgres directly (`pg`, connection string from the Supabase dashboard, read-only role) and writes through Prisma in one transaction per table group, in dependency order. It is idempotent (upserts by primary key), has `--dry-run`, and ends with a verification report (row counts and per-ledger sums on both sides). This PR also finishes 03's expand/contract by dropping `user.password_hash`.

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

---

### Task 1: The copy script

**Files:**

- Create: `scripts/migrate-from-supabase.mjs`, `scripts/lib/supabase-mapping.mjs` + `supabase-mapping.test.mjs`
- Create: `apps/api/test/supabase-migration.e2e-spec.ts`, `apps/api/test/fixtures/supabase-source.sql` (dev-taki migrations 0001–0005 with a minimal `auth` schema stub, plus fixture rows covering Review Focus 3–5)
- Modify: root `package.json` (`"db:migrate-from-supabase": "node scripts/migrate-from-supabase.mjs"`), `apps/api/package.json` dev deps (`pg`)

**Interfaces:**

- CLI: `pnpm db:migrate-from-supabase --source <SUPABASE_DB_URL> [--dry-run] [--resume]`; target is `DATABASE_URL`.
- `supabase-mapping.mjs` exports one pure function per table, `mapUser(authRow, profileRow)`, `mapHousehold(row)`, … `mapPushSubscription(row)`, each returning the Prisma `create` data; and `ORDER`: users → oauth accounts → households → household members → household invites → ledgers → months → income lines → verdicts → plan items → expenses → transfers → savings sectors → sector entries → month closes → push subscriptions → reminder log.
- Preflight (before any write): duplicate lowercase emails, phones that are not Bangladeshi E.164, rows violating this app's checks. Any finding → report and exit 1.

- [ ] **Step 1: Failing tests:** mapping unit tests (enum case, paisa conversion given the SQL already returns paisa, phone `8801712345678` → `+8801712345678`, display name kept); e2e that loads `supabase-source.sql` into a second test database, runs the script, and asserts counts, a few exact rows, Review Focus 2–5.
- [ ] **Step 2: Run, see them fail:** `node --test scripts/lib/supabase-mapping.test.mjs && pnpm test:e2e -- supabase-migration`. Expected: FAIL.
- [ ] **Step 3: Implement.** Each group is one Prisma transaction of `upsert`s keyed by the source primary key.
- [ ] **Step 4: Run:** same. Expected: PASS.
- [ ] **Step 5: Commit:** `chore: script to copy live data from Supabase`

### Task 2: Verification report

**Files:**

- Create: `scripts/lib/supabase-verify.mjs` + `supabase-verify.test.mjs`
- Modify: `scripts/migrate-from-supabase.mjs` (runs the verification last, also on `--dry-run` against the source only)

**Interfaces:**

- `verify(source, target): Promise<{ ok: boolean; tables: { name; source: number; target: number }[]; ledgers: { ledgerId; field; source: string; target: string }[] }>`: counts per table; per ledger and month: income, plan totals, expenses, transfers in/out, saving goal; per sector: balance. Paisa compared as strings.
- Exit code 1 and a printed table when `ok` is false.

- [ ] **Step 1: Failing test:** a target with one expense 1 paisa short makes `ok` false and names that ledger and `expenses`.
- [ ] **Step 2: Run, see it fail:** `node --test scripts/lib/supabase-verify.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run:** same, and the e2e from Task 1. Expected: PASS.
- [ ] **Step 5: Commit:** `chore: verify the Supabase copy figure by figure`

### Task 3: Drop the password column and write the runbook

**Files:**

- Modify: `apps/api/prisma/schema.prisma` (remove `passwordHash`; migration `drop_password_hash`)
- Create: `docs/runbooks/supabase-migration.md`
- Modify: `docs/runbooks/README.md` (index) if present

**Runbook contents (each a numbered step with the exact command):**

1. A week before: set this app's VAPID keys to the live app's; register the new Google OAuth redirect URI; if phone mode is used, configure the SMS provider; announce a short read-only window.
2. Rehearsal: restore a copy of the live Supabase database into a scratch project, run `--dry-run`, then a full run into staging; walk the app with a real account (Plan, Expenses, Savings, Income for both ledgers).
3. Cutover: put the live app in read-only (Supabase: revoke insert/update/delete from `authenticated`), take a Supabase backup, run the script against production, check the verification report is all green.
4. Switch the domain to this app; keep Supabase read-only for 30 days, then delete the project after a final backup.
5. Rollback: until the domain switch, re-grant writes on Supabase and stop; after it, there is no automatic way back (writes would diverge), so rollback means fixing forward.

- [ ] **Step 1:** Write the runbook.
- [ ] **Step 2:** Drop the column; run `pnpm db:migrate && pnpm test:e2e`. Expected: PASS.
- [ ] **Step 3: Commit:** `chore: drop password hash and add the Supabase cutover runbook`, then open the PR.
