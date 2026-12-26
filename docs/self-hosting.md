---
title: 'Self-hosting'
---

# Self-hosting

Run a released version of Barakah Budget on your own server with Docker. No source code or build tools needed. Self-hosting serves only the app and API on one domain; the landing site and hosted documentation are not included.

> No version has been released yet, so there is nothing to download so far. This guide works from the first release on.

## Requirements

- A Linux server with Docker Engine and the Compose v2 plugin (1 vCPU / 1 GB RAM is enough to start; amd64 or arm64)
- A domain name pointing at the server (for automatic HTTPS)
- Ports 80 and 443 open
- A mail server (SMTP) that may send from your address, e.g. a free [Resend](https://resend.com) account: people sign in with a link sent by mail

## Install

1. From the [latest release](https://github.com/vendocker/barakah-budget/releases), download `compose.selfhost.yml`, `Caddyfile`, `restore.sh` and `env.example` into one folder, e.g. `/opt/barakah`.
2. Create your settings:

   ```bash
   cd /opt/barakah
   cp env.example .env
   ```

   Edit `.env`: set `BARAKAH_VERSION` (the release, e.g. `v1.4.0`), `BARAKAH_DOMAIN`, a long random `POSTGRES_PASSWORD` (`openssl rand -hex 32`), and `SMTP_URL` and `MAIL_FROM` for the sign-in mails. Example for Resend: `SMTP_URL=smtps://resend:<API key>@smtp.resend.com:465`.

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

## Daily reminders

People get one short message a day, by email or as a notification on their phone, and choose the time under _Reminders_ in the menu. The app sends them itself: there is no cron job to set up. They need `REMINDERS_ENABLED=true` in `.env`, as in `env.example`.

Email works with the mail server you already have. For notifications (optional), make a pair of keys on any computer with Node.js:

```bash
npx web-push generate-vapid-keys
```

Put them into `.env` as `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`, set `VAPID_SUBJECT` to your address (`mailto:you@example.com`), and run `docker compose -f compose.selfhost.yml up -d`. Set all three or none. Do not change the keys later: everybody would have to turn notifications off and on again.

## Religious content

The Qur'an, Hadith and scholars' sources and the Sunnah template are hidden until a qualified scholar has reviewed them: [Religious content](environments.md#religious-content).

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
bash -o pipefail -c 'docker compose -f compose.selfhost.yml exec -T db pg_dump -U barakah barakah | gzip > new-backup.partial' \
  && mv new-backup.partial "barakah-$(date +%F-%H%M).sql.gz"
```

The file gets its name only when the backup is complete. Keep copies **off the server**, and try a restore now and then: a backup you never restored is a guess.

## Restore

`restore.sh` is one of the files of the release (step 1 of Install). Run it in the same folder, with the file to go back to:

```bash
ls -lt *.sql.gz
bash restore.sh <file>.sql.gz
```

It checks that the file is a complete backup of this app, loads it next to the running database, and only then switches over. If anything is wrong with the file, or the app does not start on it, you keep the data you had. The database from before the restore is kept in `before-restore-<time>.sql.gz`. The app is down for a moment during the switch, and what people entered after the backup was made is not in the restored database.

### When a restore stopped halfway

`restore.sh` puts everything back when something goes wrong. If even that failed (the server was switched off, say), a database called `barakah_old` is left behind: it is the one from before the restore. See which of the two has the entries you want:

```bash
for d in barakah barakah_old; do docker compose -f compose.selfhost.yml exec -T db psql -U barakah -d $d -c 'SELECT count(*), max(created_at) FROM plan_item'; done
```

**The one in use (`barakah`) is right.** Start the app, then remove the other:

```bash
docker compose -f compose.selfhost.yml up -d
docker compose -f compose.selfhost.yml exec -T db dropdb -U barakah --force barakah_old
```

**You want the one from before (`barakah_old`).** Put it back; the other is kept as `barakah_wrong`:

```bash
docker compose -f compose.selfhost.yml stop web api
docker compose -f compose.selfhost.yml exec -T db psql -U barakah -d postgres --single-transaction -c 'ALTER DATABASE barakah RENAME TO barakah_wrong' -c 'ALTER DATABASE barakah_old RENAME TO barakah'
docker compose -f compose.selfhost.yml up -d
```

## Troubleshooting

- `docker compose -f compose.selfhost.yml ps` — `migrate` should show _Exited (0)_.
- `docker compose -f compose.selfhost.yml logs migrate api` — startup errors list exactly which setting is missing.
- Certificate errors: check the domain's DNS points at this server and ports 80/443 are reachable.
