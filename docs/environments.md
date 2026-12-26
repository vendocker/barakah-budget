---
title: 'Environments'
---

# Environments

|             | Development                        | Staging                                                                     | Production                                             |
| ----------- | ---------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------ |
| Runs on     | your machine                       | staging VPS                                                                 | production VPS (separate server)                       |
| Deployed by | `pnpm dev`                         | automatically on every merge to `develop` (or manually for a hotfix branch) | pushing a `vX.Y.Z` tag on `main` + maintainer approval |
| Image tag   | —                                  | `sha-<commit>`                                                              | `vX.Y.Z` (same image, retagged)                        |
| Database    | Docker Postgres, freely reset      | own database, base + demo data, **never real user data**                    | own database, migrations + base data only              |
| Secrets     | `.env` files from `pnpm run setup` | GitHub Environment `staging`                                                | GitHub Environment `production` (required reviewer)    |
| `APP_ENV`   | `development`                      | `staging`                                                                   | `production`                                           |

## Configuration

Each app validates its environment at startup and refuses to start with a list of every missing or invalid value.

**API** (`apps/api/.env.example`)

| Variable                                                 | Meaning                                                                                   |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `APP_ENV`                                                | `development` · `staging` · `production` · `test`                                         |
| `APP_VERSION`                                            | Version shown by `/api/health` (servers: the release tag)                                 |
| `PORT`                                                   | API port (default 4000)                                                                   |
| `DATABASE_URL`                                           | Postgres connection string                                                                |
| `DATABASE_URL_TEST`                                      | Separate database for e2e tests (local/CI only)                                           |
| `CORS_ORIGIN`                                            | Comma-separated browser origins allowed to call the API                                   |
| `SESSION_TTL_DAYS`                                       | How long a sign-in lasts (default 30)                                                     |
| `AUTH_THROTTLE_LIMIT`                                    | Sign-in requests per minute per IP, for each kind of request (default 10)                 |
| `APP_URL`                                                | Where people open the app; sign-in links point here                                       |
| `API_PUBLIC_URL`                                         | How browsers reach the API (default `APP_URL` + `/api`); Google redirects back to it      |
| `SMTP_URL`                                               | Mail server for sign-in links, `smtp://` or `smtps://` (development: Mailpit)             |
| `MAIL_FROM`                                              | Sender of the mails                                                                       |
| `AUTH_MODE`                                              | `email` (a link by mail, default) or `phone` (a code by SMS)                              |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`               | Google sign-in, in both modes; set both or neither                                        |
| `SMS_PROVIDER`                                           | Phone mode: `console` (codes go to the log, refused in production) or `twilio`            |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | Needed with `SMS_PROVIDER=twilio`                                                         |
| `SMS_DAILY_LIMIT`                                        | The most codes this server sends in 24 hours (default 500), because every SMS costs money |
| `REMINDERS_ENABLED`                                      | `true` sends the daily reminders (default `false`), see [Reminders](#reminders)           |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Push notifications (optional); set all three or none                                      |

**Web** (`apps/web/.env.example`)

| Variable                    | Meaning                                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `APP_ENV`                   | as above                                                                                                                  |
| `PORT`                      | web port (default 3000)                                                                                                   |
| `API_INTERNAL_URL`          | How the Next.js server reaches the API (in Docker: `http://api:4000/api`)                                                 |
| `API_PUBLIC_URL`            | How browsers reach the API (servers: `https://<domain>/api`)                                                              |
| `AUTH_MODE`                 | Which form the sign-in page shows; the same value as on the API                                                           |
| `GOOGLE_CLIENT_ID`          | Shows "Continue with Google"; the same value as on the API                                                                |
| `RELIGIOUS_CONTENT_ENABLED` | `true` shows the religious sources and the Sunnah template (default `false`), see [Religious content](#religious-content) |

**Site** (`apps/site/.env.example`): `APP_ENV`, `PORT`, `API_INTERNAL_URL` (health indicator), `APP_URL`, `DOCS_URL`, `SITE_URL`, and optional `COOKIE_DOMAIN`.

**Docs** (`apps/docs/.env.example`): `APP_ENV`, `PORT`, `SITE_URL`, and `APP_URL`. It does not read or write the language cookie.

**Servers only** (`deploy/.env.example`): `BARAKAH_SITE_DOMAIN` and `BARAKAH_DOCS_DOMAIN` select the public hosts; `COOKIE_DOMAIN` (for example `.example.com`) shares only the language preference among hosts. Leave it empty for self-hosted installs. Session cookies stay host-only.

### Sign-in

There are no passwords. People sign in with an emailed link, or with a code by SMS when `AUTH_MODE=phone`, and with Google in both modes once it is set up. The first sign-in creates the account and its personal ledger.

- **Email link:** works out of the box in development; open the mail in Mailpit (http://localhost:8025).
- **Phone code:** set `AUTH_MODE=phone` in `apps/api/.env` and `apps/web/.env.local`. With `SMS_PROVIDER=console` the code appears in the API's log.
- **Google:** see [self-hosting.md](self-hosting.md#sign-in-with-google-optional). For development the redirect URI is `http://localhost:4000/api/auth/google/callback`.

### Reminders

The API itself sends the daily reminders: every five minutes it looks for people whose reminder time has passed and who were not reminded that day. There is no cron job to set up, and with several API containers each person still gets one.

- **`REMINDERS_ENABLED`** is `true` in production. Leave it `false` on a server with a copy of real accounts, such as staging during a migration rehearsal: it would remind real people.
- **Email** uses `SMTP_URL`. **Push** needs a pair of keys, made once with `npx web-push generate-vapid-keys`; `VAPID_SUBJECT` is where a push service can reach you (`mailto:you@example.com`). Without them the app does not offer push. Keep the keys: with new ones everybody has to turn push off and on again.
- **In development,** set all four in `apps/api/.env`, choose the next five minutes on `/settings/reminders`, and read the mail in Mailpit. Push works on `localhost` in Chrome.

### Religious content

`RELIGIOUS_CONTENT_ENABLED` is `false` unless set, because a qualified scholar has to review this content before a release ([islamic-principles.md](islamic-principles.md), section 4). Set it to `true` in `apps/web/.env.local` to work on it; on production only after the review is written down in this repository. While it is off, the web app hides:

- the sources of the questions, the tiers and the spending order;
- the classical names of the tiers (daruriyyat, hajiyyat, tahsiniyyat);
- the Sunnah template on the Savings tab.

It does not hide the four questions, the three tiers, the app's own afford-twice rule or the study behind the emergency fund. A split somebody already took from the template stays as it is. When you turn the flag off without a new version, a page a phone kept for offline use still shows the old content until it is opened online again.

### Build once, run anywhere

Images contain no environment-specific values. The web app reads `API_PUBLIC_URL` at **request time** and hands it to the browser through `window.__BARAKAH_CONFIG__` (`apps/web/src/config/`). Never use `NEXT_PUBLIC_*` for values that differ per environment — they are frozen into the build and would break promoting the staging image to production.

## Servers

Staging and production each run the [self-host stack](self-hosting.md) plus `deploy/compose.server.yml` (log rotation, backups) in `/opt/barakah`. The server `.env` is written by every deploy from the GitHub Environment secret `*_ENV_FILE` (readable only by the `deploy` user, `umask 077`). See [runbooks/provision-server.md](runbooks/provision-server.md) and [runbooks/github-settings.md](runbooks/github-settings.md).
