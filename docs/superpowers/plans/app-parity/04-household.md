# 04 · Households, invites and onboarding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dev-taki's household features: onboarding (start a household, join by invite, or skip), invite links for a partner or a viewer, accepting an invite, the members page (remove a member, leave, start your own), and author names for entries.

**Architecture:** dev-taki's security-definer RPCs (`0003_household_rpc.sql`) become methods of a `HouseholdsService`, each in one Prisma interactive transaction with the same checks, locks and error codes. The web gets `/onboarding`, `/invite/[token]` and `/settings/household`, and the home redirect learns about onboarding.

**Tech Stack:** NestJS, Prisma (`$transaction`, `SELECT … FOR UPDATE` via `$queryRaw`), Next.js 16 server actions.

**Spec:** `README.md` and dev-taki `supabase/migrations/0001_core.sql` (invites table), `0003_household_rpc.sql` (all functions), `supabase/tests/0003_household_rpc.test.sql` (cases to port), `src/features/household/*` (`Onboarding`, `AcceptInvite`, `HouseholdSettings` incl. `StartOwnHousehold`, `api.ts` `householdErrorKey`/`extractInviteToken`, `selection.ts`), `src/features/auth/AuthGate.tsx` (`HomeRedirect`), and their tests. Mockups: `Onboarding.html`, `Household.html`.

## Global Constraints

- Everything in `README.md` → Global Constraints.
- Branch `feat/household` from `origin/develop`. PR title `feat: households, invites and onboarding`.
- Error codes (`code` in the JSON body) and the dev-taki i18n key the web shows for each: `already_partner` → `errors.alreadyPartner` (409), `not_owner` → `errors.notOwner` (403), `name_required` → `errors.nameRequired` (400), `last_partner` → `errors.lastPartner` (400), `last_member` → `errors.lastMember` (409, not in dev-taki), `invalid_invite` → `errors.invalidInvite` (404), `already_member` → `errors.alreadyPartner` (409), `owner_cannot_remove_self` → `errors.generic` (400), `not_member` → `errors.generic` (404).
- **Left over from 02:** show `ledger.noHouseholdNote` (already in both dictionaries) on the personal ledger of someone without a household, as dev-taki's ledger layout does. 02 left it out because its text points to the menu item this plan adds.
- **Demo seed:** once `demo@example.com` leaves the demo household, `seedDemo` (`apps/api/prisma/seed/demo.ts`) makes a new one and fails on `one_partner_household` when it adds `partner@example.com`, which stops the staging deploy at the seed step. Make the seed survive that in this plan, with a case in `seed.e2e-spec.ts` (leave, then seed again).
- Invites: 24 random bytes, base64url, valid 7 days, single use (dev-taki `create_invite`). Unused ones are deleted when a member is removed or ownership passes on (not in dev-taki).

## Review Focus

1. **Two people accept the same invite at the same moment:** exactly one joins; the other gets `invalid_invite`. Test: Task 1 e2e with two concurrent requests.
2. **The owner leaves while another partner remains:** ownership passes to the earliest-joined partner; if only viewers remain, leaving is refused with `last_partner`. Test: Task 1 e2e.
3. **The last member leaves:** the household, its ledger and its invites are gone, but only when `deleteIfLast: true` was sent; otherwise `last_member` and nothing changes. The web sends it when the dialog said that everything is deleted. Test: Task 1 e2e.
4. **A pasted full invite URL in onboarding** (`https://app…/invite/abc?x=1`): the token is extracted. Test: Task 3 port of `extractInviteToken` cases.
5. **A removed member reloads the household ledger:** they land on their personal ledger, not an error page. Test: Task 3 e2e-style unit test of `homeTarget` with no household and `onboarded` set.

---

### Task 1: Households service and endpoints

**Files:**

- Modify: `apps/api/prisma/schema.prisma` (migration `household_invites`)
- Create: `apps/api/src/households/{households.service.ts,households.controller.ts,households.module.ts,household-errors.ts}`
- Modify: `packages/shared/src/` new `household.ts` (+ export)
- Test: `apps/api/test/households.e2e-spec.ts` (ports every case of dev-taki `0003_household_rpc.test.sql`)

**Interfaces:**

- `HouseholdInvite { id uuid, householdId → Household (cascade), role HouseholdRole, token String @unique, expiresAt DateTime, acceptedById String? → User }`.
- `HouseholdsService`:
  - `create(userId, name: string): Promise<{ householdId: string; ledgerId: string }>`
  - `createInvite(userId, householdId, role: 'partner' | 'viewer'): Promise<{ token: string; expiresAt: string }>`
  - `acceptInvite(userId, token): Promise<{ householdId: string }>` (locks the invite row `FOR UPDATE`)
  - `removeMember(userId, householdId, targetUserId): Promise<void>`
  - `leave(userId, householdId): Promise<void>` (locks the household row `FOR UPDATE`)
  - `members(userId, householdId): Promise<Member[]>` (members only, else `not_member`)
  - `authorNames(userId, householdId): Promise<AuthorName[]>` (dev-taki `household_author_names`; 06/07 add plan items, expenses and transfers to its union as their tables appear, so in this PR it returns members only)
- Shared schemas: `MemberSchema = { userId, displayName, role: 'partner'|'viewer', joinedAt: iso datetime }`, `AuthorNameSchema = { userId, displayName, isMember: boolean }`.
- Routes (all signed in): `POST /households {name}` → 201; `POST /households/:id/invites {role}` → 201; `POST /invites/:token/accept` → 200; `GET /households/:id/members`; `DELETE /households/:id/members/:userId` → 204; `POST /households/:id/leave {deleteIfLast?}` → 204; `GET /households/:id/author-names`.

- [ ] **Step 1: Failing e2e**, porting each case of `0003_household_rpc.test.sql`, plus:

```ts
it('lets only one of two concurrent accepts win', async () => {
  const { token } = await as(owner)
    .post(`/households/${h}/invites`)
    .send({ role: 'partner' })
    .then((r) => r.body);
  const [a, b] = await Promise.all([
    as(u1).post(`/invites/${token}/accept`),
    as(u2).post(`/invites/${token}/accept`),
  ]);
  expect([a.status, b.status].sort()).toEqual([200, 404]);
});
it('passes ownership to the earliest partner when the owner leaves', async () => {
  /* … */
});
it('refuses the last partner leaving while viewers remain', () =>
  as(owner)
    .post(`/households/${h}/leave`)
    .expect(400)
    .expect((r) => expect(r.body.code).toBe('last_partner')));
it('deletes the household with its ledger when the last member leaves', async () => {
  /* ledger row gone */
});
```

- [ ] **Step 2: Run, see it fail:** `pnpm test:e2e -- households`. Expected: FAIL.
- [ ] **Step 3: Implement** the model, migration, service (same checks and order as each SQL function) and controller. `household-errors.ts` maps service errors to the codes in Global Constraints.
- [ ] **Step 4: Run:** `pnpm test:e2e -- households`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(api): households, invites, membership changes`

### Task 2: Onboarding and accept-invite screens

**Files:**

- Create: `apps/web/src/app/(app)/onboarding/page.tsx`, `apps/web/src/components/household/{create-household-form,join-invite-form}.tsx`, `apps/web/src/app/(app)/invite/[token]/page.tsx`, `apps/web/src/lib/household.ts` + test
- Modify: `apps/web/src/app/page.tsx` and `lib/ledgers.ts` (`homeTarget`), dictionaries (`onboarding`, `invite`, `errors` sections)

**Interfaces:**

- `householdErrorKey(code: string | undefined, context: 'create' | 'accept' | 'leave' | 'other'): string` (port, keyed by the API `code`s above instead of SQLSTATE) and `extractInviteToken(input: string): string` (port) in `lib/household.ts`.
- `homeTarget(ledgers, selectedId, onboarded: boolean)`: household → `/ledger/household`; else `onboarded ? '/ledger/personal' : '/onboarding'`. The `barakah_onboarded=1` cookie (1 year) is set when the user skips, creates, joins, or is seen with a household (dev-taki `markOnboarded`).
- `/onboarding` follows `Onboarding.html`: create form (`onboarding.nameLabel`, placeholder, `onboarding.create`), join form (`onboarding.inviteLabel`, `onboarding.join`), skip link (`onboarding.skip`, with `Lock` icon) → sets the cookie, goes to `/ledger/personal`.
- `/invite/[token]`: accepts on load (server action), shows a skeleton meanwhile, then selects that household (cookie) and redirects to `/ledger/household`; on failure shows `invite.failedTitle`, the mapped error and `common.goHome`.

- [ ] **Step 1: Port tests:** dev-taki `errors.test.ts`, `Onboarding.test.tsx`, `AcceptInvite.test.tsx`; add `homeTarget` cases for onboarded/not.
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify:** tests pass; `pnpm dev`: a fresh account lands on onboarding; skip → personal ledger and `/` keeps going there; creating a household opens it.
- [ ] **Step 5: Commit:** `feat(web): onboarding and invite acceptance`

### Task 3: Household members page

**Files:**

- Create: `apps/web/src/app/(app)/settings/household/page.tsx`, `apps/web/src/components/household/{member-list,invite-panel,leave-button,start-own-household}.tsx`
- Modify: `AppMenu` (add `সংসারের সদস্য` link with `Users` icon), dictionaries (`household`)

**Interfaces:**

- Follows `Household.html` and dev-taki `HouseholdSettings`: members with role (`household.owner` marks the owner, `household.you` the viewer themself); owner sees invite panel (partner/viewer choice, link `${origin}/invite/<token>`, copy with `household.copied` feedback, Web Share API when available with `household.shareText`) and remove buttons with `ConfirmDialog` (`household.removeTitle`/`removeBody`); everyone sees leave with `ConfirmDialog` (`household.leaveTitle`/`leaveBody`). No household → `household.noneTitle`/`noneBody`, the join form and `StartOwnHousehold`.

- [ ] **Step 1: Port** dev-taki `HouseholdSettings.test.tsx`.
- [ ] **Step 2: Run, see it fail:** `pnpm --filter @barakah/web test -- household`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify** in `pnpm dev` with the demo seed: owner invites a viewer, viewer accepts in another browser profile, sees the ledger read-only (02's 403s), owner removes them, they land on their personal ledger.
- [ ] **Step 5: Commit:** `feat(web): household members, invites and leaving`, then open the PR.
