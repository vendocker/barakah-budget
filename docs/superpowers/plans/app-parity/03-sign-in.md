# 03 · Sign-in: email link, Google, phone code Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace password register/login with dev-taki's sign-in: an emailed sign-in link (default) or a phone code (`AUTH_MODE=phone`), plus Google in both modes. The first sign-in creates the account and its personal ledger.

**Architecture:** The API does what Supabase Auth did: it stores hashed one-time tokens and codes, sends mail over SMTP (Mailpit in dev) and SMS through a small `SmsSender` interface, and runs the Google OAuth code flow itself. Every flow ends in today's session cookie (`apps/api/src/auth/cookies.ts`, unchanged). The web `/signin` page mirrors dev-taki's `SignIn.tsx` / `EmailForm.tsx` / `PhoneForm.tsx`.

**Tech Stack:** NestJS, Prisma, `nodemailer`, `jose` (Google id_token check), `@nestjs/throttler` (already used), Next.js 16.

**Spec:** `README.md` and dev-taki `src/features/auth/{SignIn,EmailForm,PhoneForm}.tsx`, `api.ts` (`safeNext`), `phone.ts`, `authMode.ts`, `pendingInvite.ts`, their tests, `src/features/legal/PrivacyPage.tsx`, `supabase/migrations/0001_core.sql` (`handle_new_user`), and `docs/superpowers/specs/2026-12-01-configurable-phone-login-design.md`. Mockups: `Main.html`, `Otp.html`.

## Global Constraints

- Everything in `README.md` → Global Constraints.
- Branch `feat/sign-in` from `origin/develop`. PR title `feat(auth): email link, Google and phone code sign-in`.
- The mockup `Main.html` shows email and phone together; parity wins: one primary form chosen by `AUTH_MODE` (`email` default, `phone`), Google below it in both modes, exactly like dev-taki.
- No password anywhere. `passwordHash` becomes nullable and unused in this PR; dropping the column waits for 12 (expand/contract).
- A self-hoster who sets nothing new gets email-link sign-in and Mailpit/SMTP as today's setup provides; Google appears only when both Google variables are set; phone mode needs `AUTH_MODE=phone` and an SMS provider.
- No account enumeration: sending a link or code answers the same whether or not the account exists.
- Post-sign-in destinations go through `safeNext` (no open redirect).

## Review Focus

1. **A sign-in link opened twice, or after an hour:** the second use and the expired link both fail with `link_invalid` and a clear way back to `/signin`. Test: Task 2 e2e.
2. **Someone guesses phone codes:** after 5 wrong codes that code is dead even if the 6th guess is right; a new code must be sent. Test: Task 3 e2e.
3. **An invite link opened while signed out:** after any of the three sign-ins the user lands back on `/invite/<token>`. Test: Task 5 `safeNext` plus Task 2 e2e checking `next` survives the email round trip, and Task 4 e2e for the OAuth state.
4. **A Google account whose email already signed in by link:** it reaches the same user, not a second account. Test: Task 4 e2e.
5. **Bangla digits typed in the phone field (০১৭…):** accepted and normalised to `+8801…`. Test: Task 3 port of `phone.test.ts`.

---

### Task 1: Accounts without passwords

**Files:**

- Modify: `apps/api/prisma/schema.prisma` (migration `passwordless_auth`)
- Create: `apps/api/src/auth/users.service.ts` + `users.service.test.ts`
- Modify: `apps/api/src/config/env.schema.ts` + test, `.env.example` files, `scripts/setup.mjs` if it writes env

**Interfaces:**

- `User.email String? @unique`, `User.phone String? @unique` (E.164), `User.passwordHash String?`.
- `LoginToken { id String @id @db.Char(64) /* sha256 hex */, email String, nextPath String, expiresAt DateTime, usedAt DateTime? }`.
- `PhoneCode { id uuid, phone String, codeHash String @db.Char(64), expiresAt DateTime, attempts Int @default(0), consumedAt DateTime? }`, `@@index([phone])`.
- `OAuthAccount { provider String, subject String, userId → User (cascade) }`, `@@id([provider, subject])`.
- `displayNameFor(input: { name?: string | null; email?: string | null }): string`: trimmed name, else the email's part before `@`, else `'User'` (dev-taki `handle_new_user`).
- `UsersService.findOrCreateByEmail(email: string, name?: string): Promise<User>`, `findOrCreateByPhone(phone: string): Promise<User>`: a new user gets their personal ledger in the same transaction (`createPersonalLedger` from 02).
- Env (API): `APP_URL` (web origin, required), `SMTP_URL` (required, dev `smtp://localhost:1025`), `MAIL_FROM` (default `Barakah Budget <no-reply@localhost>`), `AUTH_MODE` (`email` | `phone`, default `email`), `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` (optional, both or neither), `SMS_PROVIDER` (`console` | `twilio`, default `console`), `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` (required when `twilio`).
- Web public config gains `authMode` and `googleEnabled`, read at request time like `apiUrl`.

- [ ] **Step 1: Failing tests:** `displayNameFor({ name: '  Nadia ' }) === 'Nadia'`, `displayNameFor({ email: 'karim@example.com' }) === 'karim'`, `displayNameFor({}) === 'User'`; env schema rejects only one of the two Google variables, rejects `AUTH_MODE=sms`, requires the Twilio variables when `SMS_PROVIDER=twilio`.
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/api test -- users env`. Expected: FAIL.
- [ ] **Step 3: Implement** the schema change and migration, `UsersService`, env and public config.
- [ ] **Step 4: Run:** same, plus `pnpm db:migrate`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(api): passwordless accounts and sign-in config`

### Task 2: Email sign-in link

**Files:**

- Create: `apps/api/src/mail/mailer.service.ts`, `mail.module.ts`, `apps/api/src/auth/email-link.service.ts` + test, `apps/api/src/auth/emails.ts`
- Modify: `apps/api/src/auth/auth.controller.ts`, `packages/shared/src/auth.ts`
- Test: `apps/api/test/auth.e2e-spec.ts` (rewrite)

**Interfaces:**

- `Mailer` token with `send(msg: { to: string; subject: string; text: string; html: string }): Promise<void>`; the real one uses `nodemailer.createTransport(SMTP_URL)`; e2e overrides it with an in-memory fake exposing `last()`.
- `POST /auth/email-link` body `{ email: EmailSchema, next: z.string().max(500).default('/'), locale: z.enum(['bn','en']).default('bn') }` → 204. Stores `LoginToken` (raw token: 32 random bytes base64url; id = its sha256), valid 1 hour; mails `${APP_URL}/auth/callback?token=<raw>`. Throttled like today's login; an address with 5 unused links gets 429 `too_many_links` (not in dev-taki).
- `POST /auth/email-link/verify` body `{ token: z.string().min(1).max(200) }` → 200 `{ user: AuthUser, next: string }` and the session cookie; marks `usedAt`. Unknown, used or expired → 400 `{ code: 'link_invalid' }`.
- Email copy, `emails.ts` `signInEmail(locale, link)`: bn subject `বারাকাহ বাজেটে সাইন ইন`, body `সাইন ইন করতে এই লিংকে ট্যাপ করুন। লিংকটি ১ ঘণ্টা চলবে।`; en subject `Sign in to Barakah Budget`, body `Tap this link to sign in. It works for 1 hour.` Both with the link and a line that the mail can be ignored if they did not ask for it.
- Remove `POST /auth/register`, `POST /auth/login`, `password.ts` (+ test) and `RegisterRequestSchema`/`LoginRequestSchema`.

- [ ] **Step 1: Failing e2e:**

```ts
it('signs a new person in by link and creates their ledger', async () => {
  await api
    .post('/auth/email-link')
    .send({ email: 'New@Example.com', next: '/invite/abc' })
    .expect(204);
  const token = tokenFrom(mailer.last());
  const res = await agent.post('/auth/email-link/verify').send({ token }).expect(200);
  expect(res.body).toMatchObject({
    user: { email: 'new@example.com', displayName: 'new' },
    next: '/invite/abc',
  });
  expect((await agent.get('/ledgers').expect(200)).body).toHaveLength(1);
});
it('answers 204 for any address', () =>
  api.post('/auth/email-link').send({ email: 'nobody@example.com' }).expect(204));
it('refuses a used link', async () => {
  /* verify twice */ await agent
    .post('/auth/email-link/verify')
    .send({ token })
    .expect(400, { code: 'link_invalid', message: expect.any(String) });
});
it('refuses an expired link', async () => {
  /* set expiresAt in the past via prisma */
});
it('rewrites an unsafe next to /', async () => {
  /* next: '//evil.example' → verify returns next '/' */
});
```

- [ ] **Step 2: Run, see it fail:** `pnpm test:e2e -- auth`. Expected: FAIL.
- [ ] **Step 3: Implement.** `safeNext` lives in `packages/shared/src/auth.ts` (Task 5 ports its tests) and is applied when the token is stored.
- [ ] **Step 4: Run:** `pnpm test:e2e -- auth`. Expected: PASS. Manually: `pnpm dev`, request a link, open it from Mailpit (`http://localhost:8025`).
- [ ] **Step 5: Commit:** `feat(auth): email sign-in link`

### Task 3: Phone code

**Files:**

- Create: `apps/api/src/auth/phone.service.ts` + test, `apps/api/src/sms/{sms-sender.ts,console-sms.ts,twilio-sms.ts,sms.module.ts}`
- Create: `packages/shared/src/phone.ts` + `phone.test.ts` (port of dev-taki `phone.ts` and test; `toAsciiDigits` comes with it from dev-taki `src/domain/amount.ts`)
- Modify: `apps/api/src/auth/auth.controller.ts`; Test: `apps/api/test/auth-phone.e2e-spec.ts`

**Interfaces:**

- `toE164Bangladesh(input: string): string | null`: dev-taki behaviour (`01[3-9]` + 8 digits, Bangla digits, spaces and dashes allowed).
- `SmsSender` token: `send(to: string, text: string): Promise<void>`. `ConsoleSms` logs the text and keeps the last message per number (e2e reads it); `TwilioSms` posts to `https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json` with `fetch`.
- Routes exist only when `AUTH_MODE=phone` (else 404):
  - `POST /auth/phone/send` `{ phone: string }` → 204; invalid number → 400 `invalid_phone`. Stores a 6-digit code (sha256 of `phone:code`), valid 10 minutes, one live code per phone (older ones consumed). SMS text: `বারাকাহ বাজেট কোড: <code>` (bn) for every user.
  - `POST /auth/phone/verify` `{ phone: string, code: z.string().regex(/^\d{6}$/), next: z.string().max(500).default('/') }` → 200 `{ user, next: safeNext(next) }` + session cookie (the phone flow has no redirect, so the form sends `next` itself; this replaces dev-taki's `pendingInvite` localStorage). Wrong code → 400 `code_invalid` and `attempts + 1`; at 5 attempts or expired the code is dead (`code_invalid` even if right).

- [ ] **Step 1: Failing tests:** port `phone.test.ts`; e2e: verify with `next: '/invite/abc'` returns it; send + verify creates a user with `phone: '+8801712345678'` and `displayName: 'User'`; invalid number → 400 `invalid_phone`; five wrong codes then the right one → 400; a second send makes the first code invalid; with `AUTH_MODE=email` both routes → 404.
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/shared test -- phone && pnpm test:e2e -- auth-phone`. Expected: FAIL.
- [ ] **Step 3: Implement.** Compare code hashes with `crypto.timingSafeEqual`.
- [ ] **Step 4: Run:** same commands. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(auth): phone number sign-in with a code`

### Task 4: Google

**Files:**

- Create: `apps/api/src/auth/google.service.ts` + test, `apps/api/src/auth/google.controller.ts`
- Test: `apps/api/test/auth-google.e2e-spec.ts` (Google token and JWKS endpoints faked with a local HTTP stub; their URLs come from env `GOOGLE_TOKEN_URL`/`GOOGLE_JWKS_URL` defaulting to Google's)

**Interfaces:**

- `GET /auth/google/start?next=` → 302 to `https://accounts.google.com/o/oauth2/v2/auth` with `scope=openid email profile`, `state`, `redirect_uri=${API public URL}/auth/google/callback`; sets httpOnly cookie `barakah_oauth` (`{state, next}` signed, 10 minutes). 404 when Google is not configured.
- `GET /auth/google/callback?code&state` → checks the cookie state, exchanges the code, verifies the id_token with `jose` (`iss` Google, `aud` client id, `email_verified` true). Finds the user by `OAuthAccount(google, sub)`, else by email (then links), else creates one (`displayNameFor({ name, email })`). Sets the session and 302s to `${APP_URL}${safeNext(next)}`. Any failure → 302 `${APP_URL}/signin?error=google`.

- [ ] **Step 1: Failing e2e:** a new Google user is created and linked; an existing email user gets linked (same user id); a wrong `state` → redirect with `error=google`; an id_token with `email_verified: false` → `error=google`; `next=/invite/abc` survives.
- [ ] **Step 2: Run, see it fail:** `pnpm test:e2e -- auth-google`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run:** same. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(auth): sign in with Google`

### Task 5: Web sign-in, callback and privacy pages

**Files:**

- Delete: `apps/web/src/app/(auth)/register`, `apps/web/src/components/auth/auth-form.tsx`
- Create: `apps/web/src/app/(auth)/signin/page.tsx`, `apps/web/src/components/auth/{email-form,phone-form,google-button}.tsx`, `apps/web/src/app/auth/callback/page.tsx`, `apps/web/src/app/privacy/page.tsx`
- Modify: `(auth)/login/page.tsx` → permanent redirect to `/signin` keeping the query; `proxy.ts` redirects to `/signin?next=<path+query>`; dictionaries (`auth`, `privacy` sections from dev-taki JSON); `AppMenu` gains the privacy link and sign out uses the existing button
- Tests: port dev-taki `SignIn.test.tsx`, `PhoneForm.test.tsx`, `safeNext.test.ts` (to `packages/shared/src/auth.test.ts`)

**Interfaces:**

- `/signin?next=&error=` follows `Main.html`: logo, `auth.title`, `auth.subtitle`, then `EmailForm` or `PhoneForm` by `authMode`, `auth.or`, `GoogleButton` (a plain link to `${apiUrl}/auth/google/start?next=…`, shown only if `googleEnabled`), privacy link. `error=google` shows `auth.sendFailed`-style alert using a new key `auth.googleFailed` (bn `Google দিয়ে ঢোকা গেল না। আবার চেষ্টা করুন।`, en `Couldn't sign in with Google. Try again.`).
- `EmailForm`: after 204 shows `auth.checkEmail`; error → `auth.sendFailed`. Sends the current locale.
- `PhoneForm`: dev-taki's two steps (number → code; resend; change number), as in `Otp.html` with six boxes backed by one `inputMode="numeric"` `autoComplete="one-time-code"` input.
- `/auth/callback?token=`: client page; shows a skeleton while it posts verify; on success `router.replace(next)`; on `link_invalid` shows a new key `auth.linkInvalid` (bn `লিংকটি আর কাজ করছে না। আবার সাইন-ইন লিংক চেয়ে নিন।`, en `This link no longer works. Ask for a new sign-in link.`) with a link to `/signin`.
- Signed-in visitors to `/signin` go to `safeNext(next)`.

- [ ] **Step 1: Port the tests** (adapted from react-router to Next: mock `next/navigation`).
- [ ] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test && pnpm --filter @barakah/shared test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Verify:** tests pass; `pnpm dev`: email link via Mailpit lands in the app; `AUTH_MODE=phone` shows the phone form and the console prints the code; an invite URL opened signed out returns there after sign-in; `/login` redirects.
- [ ] **Step 5: Commit:** `feat(web): sign-in page with email link, phone code and Google`
- [ ] **Step 6: Docs:** `docs/environments.md` and `docs/self-hosting.md` list the new env (Google console steps; phone mode is optional and costs money per SMS, as dev-taki's spec says). Open the PR.
