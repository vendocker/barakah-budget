# 10 · Daily reminders by push and email Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dev-taki's daily reminder: each user picks on/off, a time (five-minute steps), their timezone, and email and/or push; every five minutes the server sends a short nudge to everyone whose local time has passed their reminder time and who was not reminded today.

**Architecture:** Profile gets the reminder columns; push subscriptions and the reminder log become Prisma models. dev-taki's Supabase Edge Function + `pg_cron` becomes a `RemindersJob` in the API on `@nestjs/schedule` (every five minutes) that claims each user in `reminder_log` before sending, so two API replicas never double-send. Email goes through 03's `Mailer`; push through `web-push` with VAPID keys from env. The web gets `/settings/reminders` and a service worker for push (11 extends it for offline).

**Tech Stack:** NestJS, `@nestjs/schedule`, `web-push`, Prisma, Next.js 16.

**Spec:** `README.md` and dev-taki `supabase/migrations/0005_reminders.sql`, `supabase/tests/0005_reminders.test.sql`, `supabase/functions/send-reminders/{index,logic}.ts` + `logic.test.ts`, `src/features/settings/{ReminderSettings.tsx,api.ts,push.ts}` + tests, `public/sw-push.js`, `src/features/setup/vapid.ts`. Mockup: `Reminders.html`.

## Global Constraints

- Everything in `README.md` → Global Constraints.
- Branch `feat/reminders` from `origin/develop` after 07 is merged (the job reads expenses and plan items). PR title `feat: daily reminders by push and email`.
- A reminder never carries amounts or ledger content: only the two messages in dev-taki `logic.ts` (`COPY`), in the user's locale.
- Defaults (dev-taki `profiles`): enabled, `21:00`, email on, push off, timezone `Asia/Dhaka`. Times are `HH:MM` in five-minute steps up to `23:50`; the timezone must be a real IANA zone.
- Push is optional: without `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`/`VAPID_SUBJECT` the push switch is hidden and the job skips push. Email needs `SMTP_URL` (already required since 03).
- Only one replica sends to a user per local day: the claim row is inserted before sending and released only if every attempted channel failed (dev-taki `shouldRelease`).
- The landing page marks what this plan builds as "Coming soon". Take that away in this pull request, in
  `apps/site/src/components/landing/landing-page.tsx`: reminders (the FAQ answer about the evening reminder).

## Review Focus

1. **Two API replicas tick at the same minute:** each user gets one reminder. Test: Task 2 e2e running `tick()` twice concurrently and counting mails.
2. **A user who logged an expense in the last 24 hours:** gets the "anything else?" message, others get "nothing added today". Test: Task 2 port of `logic.test.ts` and an e2e case.
3. **A push subscription answers 410:** it is deleted and never tried again. Test: Task 2 e2e with a fake push sender returning 410.
4. **Every channel fails (SMTP down):** the claim is released so the next tick retries. Test: Task 2 e2e with a failing fake mailer.
5. **Reminder time typed as `21:07` or timezone `Mars/Base`:** the time snaps to `21:05` in the UI; the API refuses the zone with 400. Test: Task 1 e2e and Task 3 port of `snapReminderTime` tests.

## What can go wrong

Written on 2026-12-25 from this plan, dev-taki's code and the code on `develop`. Read it before Task 1. Each risk names the test that shows it is handled; tick it when that test passes.

**Privacy and safety**

- [x] **The server sends requests wherever a subscription says.** `endpoint` comes from the client, so it could be an address inside our own network. Accept `https` addresses of the known push services only (`fcm.googleapis.com`, `*.push.services.mozilla.com`, `*.notify.windows.com`, `*.push.apple.com`), follow no redirects, and send nobody the answer. Test: Task 1 e2e, 400 for `https://localhost/x` and `https://db:5432/`.
- [x] **A shared phone keeps getting the reminders of someone who signed out.** Signing out deletes this browser's subscription first. Test: Task 3 unit test.
- [x] **A test server reminds real people.** The rehearsal of 12 copies real accounts to staging. Sending needs `REMINDERS_ENABLED=true` in the environment: off by default, on in production, and in development while testing. Test: Task 2 unit test, off by default.

**Too many, or none**

- [x] **Everyone gets a mail they did not ask for.** Email is on by default, as in dev-taki. Each mail links to `/settings/reminders`, says how to turn it off, and has a `List-Unsubscribe` header; otherwise people mark it as spam, and sign-in links then land there too. Test: Task 2 unit test of the mail.
- [x] **The first tick after a late deploy** reminds everybody whose time has passed today, all at once. Send in small groups, and stay under the limit of the mail service. Test: Task 2 e2e with more people than one group.
- [x] **One slow push service holds up the rest.** Every send has a time limit, and a failure of one person never ends the tick. Test: Task 2 e2e with a sender that never answers.
- [x] **The API stops between the claim and the send.** That person gets no reminder that day. This is accepted: better none than two.
- [x] **The timezone is changed after today's reminder.** The local date may change with it and allow a second one. Accepted, at most one more.
- [x] **Someone who signs in by phone has no email address.** The email switch is not shown, and the job skips it. Test: Task 3 component test.

---

### Task 1: Reminder settings and push subscriptions API

**Files:**

- Modify: `apps/api/prisma/schema.prisma` (migration `reminders`), `apps/api/src/config/env.schema.ts` (VAPID vars, all or none; `REMINDERS_ENABLED`, default false), `deploy/compose.selfhost.yml` and the `.env.example` files (both pass the new variables on)
- Create: `apps/api/src/reminders/{reminders.module.ts,reminder-settings.controller.ts,push-subscriptions.controller.ts}`, `packages/shared/src/reminders.ts`
- Test: `apps/api/test/reminders.e2e-spec.ts`

**Interfaces:**

- `User` adds `reminderTime String @default("21:00")`, `remindersEnabled Boolean @default(true)`, `reminderEmail Boolean @default(true)`, `reminderPush Boolean @default(false)`; raw check on `reminderTime` (`^\d{2}:\d{2}$`, minute % 5 = 0, ≤ `23:50`); timezone validated in the API against `Intl.supportedValuesOf('timeZone')` plus `UTC`.
- `PushSubscription { id uuid, userId → User (cascade), endpoint String @unique, p256dh String, auth String }`; `ReminderLog { userId → User (cascade), localDate Date }`, `@@id([userId, localDate])`.
- `ReminderSettingsSchema = { remindersEnabled, reminderTime, timezone, reminderEmail, reminderPush }`.
- Routes: `GET /me/reminders`, `PATCH /me/reminders` (partial); `POST /me/push-subscriptions` `{ endpoint: url, keys: { p256dh, auth } }` → 204 (upsert by endpoint, moves it to the caller); `DELETE /me/push-subscriptions` `{ endpoint }` → 204; `GET /config/push` → `{ vapidPublicKey: string | null }` (public).

- [x] **Step 1: Failing e2e**, porting the settings cases of `0005_reminders.test.sql`, plus: `PATCH {reminderTime:'21:07'}` → 400; `{timezone:'Mars/Base'}` → 400; another user's endpoint re-subscribed moves to the caller.
- [x] **Step 2: Run, see it fail:** `pnpm test:e2e -- reminders`. Expected: FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run:** same. Expected: PASS.
- [x] **Step 5: Commit:** `feat(api): reminder settings and push subscriptions`

### Task 2: The reminder job

**Files:**

- Create: `apps/api/src/reminders/{reminders.job.ts,due-reminders.ts,reminder-logic.ts,push-sender.ts}` + `reminder-logic.test.ts`
- Test: `apps/api/test/reminders-job.e2e-spec.ts`

**Interfaces:**

- `reminder-logic.ts`: `reminderMessage`, `channelsFor`, `shouldRelease`, `shouldSend`, `isGoneStatus` ported verbatim (`isAuthorized` is not needed: the job is internal).
- `dueReminders(prisma, now: Date): Promise<DueRow[]>`: one `$queryRaw` equivalent to dev-taki `due_reminders` (enabled, local time ≥ reminder time, no log row for the local date; `loggedRecently` from expenses or plan items created by the user in the last 24 hours).
- `PushSender` token: `send(sub: { endpoint; p256dh; auth }, payload: { title; body; url: '/' }): Promise<{ ok: boolean; status?: number }>` (`web-push`; e2e fake).
- `RemindersJob.tick(now = clock.now()): Promise<void>`, `@Cron('*/5 * * * *')`, disabled when `APP_ENV=test` (e2e calls `tick` directly). Per due row: claim (`insert … on conflict do nothing`), send on each channel, delete gone subscriptions, release if `shouldRelease`.
- Email copy: subject = message title, text = message body, the link `APP_URL/settings/reminders` and how to turn it off there. `Mail` in `mailer.service.ts` gets optional `headers`, for `List-Unsubscribe`.

- [x] **Step 1: Failing tests:** port `logic.test.ts`; e2e for Review Focus 1–4 using fake `Mailer` and `PushSender` and a fixed clock.
- [x] **Step 2: Run, see them fail:** `pnpm --filter @barakah/api test -- reminder-logic && pnpm test:e2e -- reminders-job`. Expected: FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run:** same. Expected: PASS.
- [x] **Step 5: Commit:** `feat(api): five-minute reminder job for email and push`

### Task 3: Reminder settings screen and push in the browser

**Files:**

- Create: `apps/web/src/app/(app)/settings/reminders/page.tsx`, `apps/web/src/components/settings/reminder-settings.tsx`, `apps/web/src/lib/{reminders,push}.ts` + tests, `apps/web/public/sw.js` (push handlers ported from dev-taki `sw-push.js`)
- Create in `@barakah/ui`: `src/components/ui/switch.tsx` (`role="switch"`, `aria-checked`, 52×32) + test
- Modify: `AppMenu` (add `স্মরণ করিয়ে দেওয়া` with `Bell` icon), dictionaries (`reminders`)
- Tests: port dev-taki `ReminderSettings.test.tsx` and the `snapReminderTime`/`timezoneOptions` tests

**Interfaces:**

- `snapReminderTime(value: string): string`, `timezoneOptions(current?: string): string[]` (ports).
- `subscribePush(vapidPublicKey: string): Promise<PushSubscriptionJSON>` and `unsubscribePush(): Promise<void>` in `lib/push.ts` (port of dev-taki `push.ts`; registers `/sw.js`).
- Screen follows `Reminders.html` and dev-taki `ReminderSettings`: on/off, time, timezone picker, "this phone" push switch (asks permission, subscribes, then saves `reminderPush: true`; denied permission shows dev-taki's message), email switch with the address. The iPhone home-screen hint shows on iOS Safari when not installed (dev-taki copy).

- [x] **Step 1: Port the tests**, plus the `Switch` test.
- [x] **Step 2: Run, see them fail:** `pnpm --filter @barakah/web test -- reminders push && pnpm --filter @barakah/ui test`. Expected: FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Verify:** generate dev VAPID keys (`npx web-push generate-vapid-keys`), set them and `REMINDERS_ENABLED=true`, enable push in Chrome, set the time to the next five minutes, and receive both the push and the Mailpit email once.
- [x] **Step 5: Commit:** `feat(web): reminder settings with push and email`
- [x] **Step 6: Docs:** `docs/environments.md` and `docs/self-hosting.md`: VAPID vars (optional), how to generate them, `REMINDERS_ENABLED`, and that the API runs the job (no cron to set up). Open the PR.
