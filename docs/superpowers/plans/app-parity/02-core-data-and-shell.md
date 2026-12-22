# 02 · Core data and mobile app shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace today's accounts/categories/transactions budget with dev-taki's ledger model (a personal ledger per user, a household ledger per household, partner and viewer roles) and give the web app its mobile shell: top bar with ledger switch, month navigation, four bottom tabs and the side menu.

**Architecture:** Prisma gets dev-taki's core tables (`0001_core.sql` minus invites and profile reminder columns). Row-level security becomes one `LedgerAccessService` used by a rewritten `LedgerAccessGuard` and a `@LedgerWrite()` decorator. The web app drops the old ledger pages and gets a `ledger/[kind]` route group whose four tabs are empty placeholders until 05–08 fill them.

**Tech Stack:** NestJS, Prisma 7, PostgreSQL, Next.js 16 app router, `@barakah/ui`, lucide-react, Vitest.

**Spec:** `README.md` (this folder) and dev-taki `supabase/migrations/0001_core.sql`, `src/features/ledger/LedgerLayout.tsx`, `src/features/ledger/month.ts`, `src/domain/month.ts`, `src/features/household/api.ts` (`pickMembership`), `src/features/household/selection.ts`, `src/features/auth/AuthGate.tsx` (`HomeRedirect`). Mockups: `Plan.html` (top bar, month bar, bottom nav), `Menu.html`.

## Global Constraints

- Everything in `README.md` → Global Constraints.
- Branch `feat/core-data-shell` from `origin/develop`. PR title `feat: parity data core and mobile app shell`.
- Password register/login stays as it is in this PR (03 replaces it). Only its "create a ledger" step changes.
- The signed-out `/` keeps showing today's landing page unchanged (the domain split moves it later). Only a signed-in visitor to `/` is redirected.
- Taka only: the `Currency` table and `currencyCode` go. All amounts are BDT.

## Review Focus

1. **A viewer opens the household ledger:** they see it, and every write route answers 403 `read_only`. Test: Task 2 `LedgerAccessGuard` unit cases and Task 3 e2e.
2. **Someone who is a partner in one household and a viewer in another:** the switch lists both, the cookie picks one, and a stale cookie (household they left) falls back to the first membership instead of erroring. Test: Task 5 `pickHousehold` cases.
3. **`?m=` is garbage or far in the future:** the month falls back to the current month on the profile's clock; the next month is the furthest allowed. Test: Task 4 `resolveMonth` cases.
4. **A user tries to join a second household as partner:** the database refuses (one partner household per user), whatever the API does later. Test: Task 1 e2e raw insert expecting a unique violation.
5. **The last minute of the month in Dhaka while the server runs in UTC:** `monthKey` uses the profile timezone, not the server's. Test: Task 4 `monthKey` case at `2026-01-31T18:30:00Z` → `2026-02-01` in `Asia/Dhaka`.

---

### Task 1: Prisma schema for the core tables

**Files:**

- Modify: `apps/api/prisma/schema.prisma`
- Create: `apps/api/prisma/migrations/<timestamp>_parity_core/migration.sql` (generated, then raw SQL appended)
- Modify: `apps/api/prisma/seed/base.ts`, `seed/data.ts`, `seed/demo.ts`, `seed/run.ts`
- Test: `apps/api/test/schema.e2e-spec.ts`

**Interfaces:**

- Produces (Prisma models, table names in `@@map` snake_case):
  - `User`: `name` renamed to `displayName`; adds `locale String @default("bn")`, `timezone String @default("Asia/Dhaka")`; keeps `email`, `passwordHash`, `sessions`. Relations: `ownedHouseholds`, `memberships HouseholdMember[]`, `personalLedger Ledger?`.
  - `Household { id uuid, name String, ownerId → User, createdAt }`.
  - `HouseholdMember { householdId, userId, role HouseholdRole, joinedAt DateTime @default(now()) }`, `@@id([householdId, userId])`, `@@index([userId])`.
  - `enum HouseholdRole { PARTNER VIEWER }`, `enum LedgerKind { PERSONAL HOUSEHOLD }`.
  - `Ledger { id uuid, kind LedgerKind, householdId String? @unique → Household (cascade), ownerId String? @unique → User (cascade), createdAt }`.
- Removes: `Currency`, `DefaultCategory`, `LedgerMember`, `Account`, `Category`, `Transaction`, enums `LedgerRole`, `AccountType`, `CategoryKind`.

- [ ] **Step 1: Write the failing e2e test** `apps/api/test/schema.e2e-spec.ts`:

```ts
it('allows one partner household per user', async () => {
  const u = await makeUser();
  const [h1, h2] = [await makeHousehold(u), await makeHousehold(await makeUser())];
  await prisma.householdMember.create({
    data: { householdId: h1.id, userId: u.id, role: 'PARTNER' },
  });
  await expect(
    prisma.householdMember.create({ data: { householdId: h2.id, userId: u.id, role: 'PARTNER' } }),
  ).rejects.toMatchObject({ code: 'P2002' });
  await expect(
    prisma.householdMember.create({ data: { householdId: h2.id, userId: u.id, role: 'VIEWER' } }),
  ).resolves.toBeTruthy();
});
it('rejects a ledger that is both personal and household', async () => {
  await expect(
    prisma.$executeRaw`insert into ledger (id, kind, household_id, owner_id) values (gen_random_uuid(), 'PERSONAL', ${h.id}::uuid, ${u.id}::uuid)`,
  ).rejects.toThrow(/ledger_kind_matches_owner/);
});
it('rejects a locale other than bn or en', async () => {
  await expect(prisma.user.update({ where: { id: u.id }, data: { locale: 'fr' } })).rejects.toThrow(
    /user_locale_check/,
  );
});
```

(`makeUser`/`makeHousehold` are small helpers in the spec file.)

- [ ] **Step 2: Run, see it fail:** `pnpm test:e2e -- schema`. Expected: FAIL (models missing).
- [ ] **Step 3: Change the schema and generate the migration** named `parity_core`. Append to its `migration.sql`:

```sql
-- From dev-taki 0001_core.sql: a user is a partner in at most one household.
create unique index one_partner_household on household_member (user_id) where role = 'PARTNER';
-- From dev-taki 0001_core.sql: a ledger is either a household's or a person's.
alter table ledger add constraint ledger_kind_matches_owner check (
  (kind = 'HOUSEHOLD') = (household_id is not null) and (kind = 'PERSONAL') = (owner_id is not null));
-- From dev-taki 0005_reminders.sql.
alter table "user" add constraint user_locale_check check (locale in ('bn', 'en'));
```

- [ ] **Step 4: Rewrite the seeds.** Base seed has no reference data left (keep the file and its guard, with an empty body and a comment). Demo seed creates: `demo@example.com` ("Demo", personal ledger), `partner@example.com` ("Partner", personal ledger), `viewer@example.com` ("Viewer", personal ledger), and a household "ডেমো সংসার" owned by demo with demo and partner as `PARTNER`, viewer as `VIEWER`, and its household ledger. Keep today's demo password handling.
- [ ] **Step 5: Run:** `pnpm db:migrate && pnpm db:seed && pnpm test:e2e -- schema seed`. Expected: PASS (update `seed.e2e-spec.ts` to the new demo data).
- [ ] **Step 6: Commit:** `feat(api): parity core schema with households and ledger kinds`

### Task 2: `LedgerAccessService`, guard and write decorator

**Files:**

- Create: `apps/api/src/ledgers/ledger-access.service.ts` + `ledger-access.service.test.ts`
- Create: `apps/api/src/ledgers/ledger-write.decorator.ts`
- Modify: `apps/api/src/ledgers/ledger-access.guard.ts` + its test, `ledger-request.ts`, `current-ledger.decorator.ts`
- Modify: `apps/api/src/auth/auth.service.ts`, `apps/api/src/ledgers/personal-ledger.ts` (register creates the personal ledger)
- Delete: `accounts.service.ts`, `categories.service.ts`, `transactions.service.ts`, `balances.ts` (+ test), `ledger-resources.controller.ts`

**Interfaces:**

- `type RequestLedger = { id: string; kind: 'personal' | 'household'; householdId: string | null; canWrite: boolean }` in `ledger-request.ts`; `LedgerRequest` carries `ledger: RequestLedger`.
- `LedgerAccessService.resolve(userId: string, ledgerId: string): Promise<RequestLedger | null>`: personal → owner only, `canWrite: true`; household → any member, `canWrite: role === 'PARTNER'`; otherwise `null`.
- `@LedgerWrite()`: `SetMetadata('ledgerWrite', true)`. The guard reads it with `Reflector`; a ledger with `canWrite: false` → `ForbiddenException({ message: 'You can only view this ledger', code: 'read_only' })`.
- `createPersonalLedger(tx, userId): Promise<{ id: string }>` in `personal-ledger.ts`, called by register inside its transaction.

- [ ] **Step 1: Failing unit tests** (`ledger-access.service.test.ts`, Prisma faked as in today's guard test):

```ts
it.each([
  ['personal owner', personalOf(me), me, { canWrite: true }],
  ['someone else on a personal ledger', personalOf(other), me, null],
  ['household partner', householdWith(me, 'PARTNER'), me, { canWrite: true }],
  ['household viewer', householdWith(me, 'VIEWER'), me, { canWrite: false }],
  ['not a member', householdWith(other, 'PARTNER'), me, null],
])('%s', async (_n, ledger, user, expected) => {
  const got = await service(ledger).resolve(user, ledger.id);
  expected === null ? expect(got).toBeNull() : expect(got).toMatchObject(expected);
});
```

Guard test: unknown or non-UUID id → `NotFoundException`; readable ledger on a `@LedgerWrite()` handler with `canWrite: false` → `ForbiddenException` with `code: 'read_only'`; readable ledger on a read handler → passes and sets `req.ledger`.

- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/api test -- ledger-access`. Expected: FAIL.
- [ ] **Step 3: Implement**, delete the old ledger resource files, and remove them from `ledgers.module.ts`.
- [ ] **Step 4: Run:** `pnpm --filter @barakah/api test && pnpm --filter @barakah/api typecheck`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(api): ledger access rules for personal and household ledgers`

### Task 3: Ledger and profile endpoints

**Files:**

- Modify: `packages/shared/src/ledger.ts` (replace contents) + `ledger.test.ts`, `packages/shared/src/auth.ts`
- Modify: `apps/api/src/ledgers/ledgers.controller.ts`, `apps/api/src/auth/auth.controller.ts`
- Create: `apps/api/src/profile/profile.controller.ts`, `profile.module.ts`
- Test: `apps/api/test/ledger.e2e-spec.ts` (rewrite), `apps/api/test/profile.e2e-spec.ts`

**Interfaces:**

- `LedgerSummarySchema = z.object({ id: z.uuid(), kind: z.enum(['personal','household']), household: z.object({ id: z.uuid(), name: z.string(), ownerId: z.uuid(), role: z.enum(['partner','viewer']) }).nullable(), canWrite: z.boolean() })`.
- `GET /ledgers` → `LedgerSummary[]`: the personal ledger first, then households by `joinedAt`.
- `GET /ledgers/:ledgerId` (guarded) → `LedgerSummary`.
- `AuthUserSchema` becomes `{ id, email: z.string().nullable(), displayName, locale: z.enum(['bn','en']), timezone }`. `GET /auth/me` returns it.
- `PATCH /me` body `z.object({ locale: z.enum(['bn','en']) })` → `AuthUser` (dev-taki `useSetLocale`).

- [ ] **Step 1: Failing e2e** (`ledger.e2e-spec.ts`), using the demo-style fixtures:

```ts
it('lists personal then households', async () => {
  const res = await as(partner).get('/ledgers').expect(200);
  expect(res.body.map((l) => l.kind)).toEqual(['personal', 'household']);
  expect(res.body[1]).toMatchObject({ canWrite: true, household: { role: 'partner' } });
});
it('hides ledgers from strangers', () =>
  as(stranger).get(`/ledgers/${householdLedger}`).expect(404));
it('shows a viewer the household read-only', async () => {
  const res = await as(viewer).get(`/ledgers/${householdLedger}`).expect(200);
  expect(res.body.canWrite).toBe(false);
});
it('new users get a personal ledger', async () => {
  const agent = await registerNew();
  expect((await agent.get('/ledgers').expect(200)).body).toHaveLength(1);
});
```

`profile.e2e-spec.ts`: `PATCH /me {locale:'en'}` → 200 and `GET /auth/me` shows `en`; `{locale:'fr'}` → 400.

- [ ] **Step 2: Run, see them fail:** `pnpm test:e2e -- ledger profile`. Expected: FAIL.
- [ ] **Step 3: Implement.** Register takes `name` in the body still (03 changes sign-up) and stores it as `displayName`.
- [ ] **Step 4: Run:** `pnpm test:e2e && pnpm --filter @barakah/shared test`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(api): ledger list and profile language endpoints`

### Task 4: Month helpers in `@barakah/shared`

**Files:**

- Create: `packages/shared/src/domain/month.ts` + `month.test.ts` (port of dev-taki `src/domain/month.ts` and `src/features/ledger/month.ts`)
- Modify: `packages/shared/src/index.ts`

**Interfaces:**

- `monthKey(at: Date, timeZone: string): string`, `localDate(at: Date, timeZone: string): string`, `shiftMonth(key: string, delta: number): string`, `resolveMonth(requested: string | null, bounds: { min: string; max: string }, fallback: string): string`: same behaviour as dev-taki.

- [ ] **Step 1: Port the tests** from dev-taki `src/domain/month.test.ts` and `src/features/ledger/month.test.ts`, plus `expect(monthKey(new Date('2026-01-31T18:30:00Z'), 'Asia/Dhaka')).toBe('2026-02-01')`.
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/shared test -- month`. Expected: FAIL.
- [ ] **Step 3: Port the functions.**
- [ ] **Step 4: Run:** same command. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(shared): month helpers from the live app`

### Task 5: Web shell: ledger routes, top bar, month bar, bottom nav

**Files:**

- Delete: `apps/web/src/app/(app)/{dashboard,accounts,categories,transactions}`, `apps/web/src/components/ledger/*`, `apps/web/src/lib/{filters,summary,ledger-data}.ts` (+ tests), the old dictionary keys they used
- Create:
  - `apps/web/src/app/(app)/ledger/[kind]/layout.tsx` (server)
  - `apps/web/src/app/(app)/ledger/[kind]/{plan,expenses,savings,income}/page.tsx` (placeholders) and `loading.tsx` (skeleton)
  - `apps/web/src/components/shell/{top-bar,ledger-switch,month-bar,bottom-nav}.tsx`
  - `apps/web/src/lib/ledgers.ts` + `ledgers.test.ts`
- Modify: `apps/web/src/app/page.tsx`, `apps/web/src/app/(app)/layout.tsx`, `apps/web/src/proxy.ts`, dictionaries (`common`, `ledger` sections from dev-taki JSON)

**Interfaces:**

- `pickHousehold(ledgers: LedgerSummary[], selectedId: string | null): LedgerSummary | null` in `lib/ledgers.ts`: the household ledger whose `household.id === selectedId`, else the first household ledger, else `null` (port of dev-taki `pickMembership`).
- `homeTarget(ledgers: LedgerSummary[], selectedId: string | null): '/ledger/household' | '/ledger/personal'` (04 adds onboarding).
- `[kind]` accepts only `personal` and `household`, else `notFound()`. Household with no membership → `redirect('/')`.
- Selected household lives in the `barakah_household` cookie (path `/`, 1 year, `SameSite=Lax`), set by `LedgerSwitch` through a server action `selectHousehold(householdId: string)`.
- `MonthBar` (client) reads `?m`, resolves it with `resolveMonth(m, { min: current, max: shiftMonth(current, 1) }, current)` where `current = monthKey(new Date(), me.timezone)`; 05 widens `min` to the earliest month. Prev/next replace `?m`. Label: `Intl.DateTimeFormat(locale === 'en' ? 'en-BD' : 'bn-BD', { month: 'long', year: 'numeric' })`.
- `BottomNav` (client): four links `plan`, `expenses`, `savings`, `income` under the current kind, keeping `?m`; `aria-current="page"` on the active one; icons lucide `ClipboardList`, `Receipt`, `Wallet`, `Banknote` as in `Plan.html`.
- Proxy matcher: `/ledger/:path*`, `/settings/:path*`, `/onboarding`, `/invite/:path*`.

- [ ] **Step 1: Failing unit tests** `lib/ledgers.test.ts`:

```ts
const personal = { id: 'p', kind: 'personal', household: null, canWrite: true };
const a = hh('a', 'partner'),
  b = hh('b', 'viewer');
it('picks the selected household', () => expect(pickHousehold([personal, a, b], 'b')).toBe(b));
it('falls back to the first household when the cookie is stale', () =>
  expect(pickHousehold([personal, a, b], 'gone')).toBe(a));
it('has no household ledger without a membership', () =>
  expect(pickHousehold([personal], 'a')).toBeNull());
it('sends members home to the household', () =>
  expect(homeTarget([personal, a], null)).toBe('/ledger/household'));
it('sends everyone else to the personal ledger', () =>
  expect(homeTarget([personal], null)).toBe('/ledger/personal'));
```

- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test -- ledgers`. Expected: FAIL.
- [ ] **Step 3: Implement** the files above. Placeholder pages show the tab name as `<h1>` and nothing else. The top bar follows `Plan.html`: menu button (opens Task 6's menu), ledger switch (`সংসার` / `আমার হিসাব` with `House` and `Lock` icons; the household half is hidden when there is no household).
- [ ] **Step 4: Run:** `pnpm --filter @barakah/web test && pnpm typecheck`, then `pnpm dev`, sign in as demo, and check at 390×844: switch, month prev/next, tabs keep `?m`, viewer sees the household.
- [ ] **Step 5: Commit:** `feat(web): mobile shell with ledger switch, month bar and bottom tabs`

### Task 6: Side menu with language and theme

**Files:**

- Create: `apps/web/src/components/shell/app-menu.tsx`, `apps/web/src/lib/theme.ts` + `theme.test.ts`
- Modify: `apps/web/src/app/layout.tsx` (theme class), `@barakah/ui` language switcher (persist to profile when signed in)

**Interfaces:**

- `parseTheme(value: string | undefined): 'dark' | 'light'` (anything but `light` is `dark`). Cookie `barakah_theme`, 1 year. Root layout: `<html className={theme === 'light' ? 'light' : undefined}>`.
- `AppMenu` (client) is a left drawer (`role="dialog"`, `aria-modal`, focus trapped, Esc and backdrop close) following `Menu.html`: name and email; ledger list (personal + each household, selecting one calls `selectHousehold` and navigates); language segmented control (`EN | বাংলা`, calls `PATCH /me` then sets the cookie, dev-taki `useSetLocale`); theme segmented control (`Moon` / `Sun`); sign out. 03 adds the privacy link, 04 household settings, 10 reminders, 11 install.
- On sign-in the saved profile locale wins over the cookie (dev-taki `LedgerLayout` effect): the `(app)` layout sets the locale cookie from `me.locale` when they differ.

- [ ] **Step 1: Failing tests:** `parseTheme('light') === 'light'`, `parseTheme('dark') === 'dark'`, `parseTheme(undefined) === 'dark'`, `parseTheme('LIGHT') === 'dark'`.
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test -- theme`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify:** tests pass; in `pnpm dev` the menu opens and closes by keyboard, the theme switch flips every screen to the parchment palette and survives a reload, the language survives signing out and in.
- [ ] **Step 5: Commit:** `feat(web): side menu with ledger list, language and theme`
- [ ] **Step 6:** Update `docs/architecture.md` (data model section) and open the PR.
