---
title: 'Self-hosting'
---

# Self-hosting

Run a released version of Barakah Budget on your own server with Docker. No source code or build tools needed. Self-hosting serves only the app and API on one domain; the landing site and hosted documentation are not included.

## Requirements

- A Linux server with Docker Engine and the Compose v2 plugin (1 vCPU / 1 GB RAM is enough to start)
- A domain name pointing at the server (for automatic HTTPS)
- Ports 80 and 443 open
- A mail server (SMTP) that may send from your address, e.g. a free [Resend](https://resend.com) account: people sign in with a link sent by mail

## Install

1. From the [latest release](https://github.com/OWNER/barakah-budget/releases/latest), download `compose.selfhost.yml`, `Caddyfile` and `env.example` into one folder, e.g. `/opt/barakah`.
2. Create your settings:

   ```bash
   cd /opt/barakah
   cp env.example .env
   ```

   Edit `.env`: set `BARAKAH_OWNER`, `BARAKAH_VERSION` (the release, e.g. `v1.4.0`), `BARAKAH_DOMAIN`, a long random `POSTGRES_PASSWORD` (`openssl rand -hex 32`), and `SMTP_URL` and `MAIL_FROM` for the sign-in mails. Example for Resend: `SMTP_URL=smtps://resend:<API key>@smtp.resend.com:465`.

3. Start:

   ```bash
   docker compose -f compose.selfhost.yml up -d
   ```

   The `migrate` service prepares the database and exits; then the API, web app and Caddy start. Caddy fetches a TLS certificate for your domain automatically.

4. Open `https://<your-domain>`. `https://<your-domain>/api/health` shows the running version.

## Sign in with Google (optional)

1. In the [Google Cloud Console](https://console.cloud.google.com/), create a project and set up its OAuth consent screen (user type _External_; the scopes are `openid`, `email` and `profile`). Publish it, or only the test users you list can sign in.
2. Under _Credentials_, create an _OAuth client ID_ of type _Web application_ with the authorized redirect URI `https://<your-domain>/api/auth/google/callback`.
3. Put its ID and secret into `.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and run `docker compose -f compose.selfhost.yml up -d`.

## Sign in with a phone number (optional)

Sign-in by email link and Google is free. To use a Bangladeshi mobile number and an SMS code instead of the email link, you need a [Twilio](https://www.twilio.com) account, and **every SMS costs money**. Set `AUTH_MODE=phone`, `SMS_PROVIDER=twilio`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM` (your Twilio number or approved sender) in `.env`. A number gets at most one code a minute and 5 in 10 minutes, and the server sends at most `SMS_DAILY_LIMIT` codes a day (500 unless you set it). Google keeps working, if it is set up.

## Upgrade

```bash
cd /opt/barakah
# set BARAKAH_VERSION=v1.5.0 in .env (read that release's notes first)
docker compose -f compose.selfhost.yml pull
docker compose -f compose.selfhost.yml up -d
```

Migrations run automatically before the new API starts. Take a backup first (below).

The release that replaces passwords with sign-in links needs `SMTP_URL` in `.env`; without it the stack does not start. It signs everyone out once. People keep their account: they sign in with the email address they registered.

## Backup

```bash
docker compose -f compose.selfhost.yml exec -T db pg_dump -U barakah barakah | gzip > barakah-$(date +%F).sql.gz
```

Keep copies **off the server**.

## Restore

```bash
docker compose -f compose.selfhost.yml stop web api
gunzip -c barakah-2026-12-18.sql.gz | docker compose -f compose.selfhost.yml exec -T db \
  sh -c 'dropdb -U barakah --force barakah && createdb -U barakah barakah && psql -q -U barakah barakah'
docker compose -f compose.selfhost.yml up -d
```

## Troubleshooting

- `docker compose -f compose.selfhost.yml ps` — `migrate` should show _Exited (0)_.
- `docker compose -f compose.selfhost.yml logs migrate api` — startup errors list exactly which setting is missing.
- Certificate errors: check the domain's DNS points at this server and ports 80/443 are reachable.
