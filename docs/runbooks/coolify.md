---
title: 'Deploy with Coolify'
---

# Deploy with Coolify

For a server that [Coolify](https://coolify.io) already manages and that runs other apps too. A server of its own is set up with [provision-server.md](provision-server.md) instead: **never run `deploy/server/bootstrap.sh` on a Coolify server**, it changes the firewall, and its Caddy needs the ports Coolify's proxy has.

Everything is in one file, `deploy/compose.coolify.yml`. Coolify's proxy gets the certificates and sends the three domains to the `gateway` service, which passes them on to the app, the landing page and the documentation.

> The file was tried behind Traefik (the proxy Coolify uses) on a development machine. The steps in Coolify itself come from its documentation: if a screen looks different, correct this page.

## Before you start

- **Memory:** `free -h` shows at least 2.5 GB under `available`. The app uses about 250 MB when idle and may use 2 GB of RAM at most (`mem_limit` in the file).
- **Disk:** at least 20 GB free.
- **Swap:** if `free -h` shows `Swap: 0B`, a full memory makes Linux stop a program, perhaps one of another app. This adds 2 GB, for the whole server:

  ```bash
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
  ```

- **Mail:** an SMTP account that may send from your address. People sign in with a link sent by mail.

## 1. Domains

Point three names at the server's IP with an `A` record. With Cloudflare choose **DNS only** (grey cloud): behind its proxy many visitors look like one, and share one sign-in limit. For example:

| Name                      | Shows           | Gateway port |
| ------------------------- | --------------- | ------------ |
| `budget.example.com`      | landing page    | 81           |
| `app.budget.example.com`  | the app and API | 80           |
| `docs.budget.example.com` | documentation   | 82           |

Keep them under a name of their own (`budget.`), so that the language cookie does not reach the other apps on `example.com`.

## 2. Create the service

1. In Coolify: **Projects → New project**, then **New resource → Docker Compose Empty**, and choose the server.
2. Paste `deploy/compose.coolify.yml` from the commit you deploy, and save.
3. Leave "Connect to predefined network" **off**: the services have common names (`db`, `api`) that could be mixed up with those of another app.

## 3. Settings

Under **Environment Variables**:

| Variable                                                                                    | Value                                                                                                                                |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `BARAKAH_VERSION`                                                                           | the images to run: `sha-<full commit>` of a green commit on `develop`, or a release such as `v1.4.0`                                 |
| `BARAKAH_DOMAIN`                                                                            | `app.budget.example.com` (no `https://`)                                                                                             |
| `BARAKAH_SITE_DOMAIN`                                                                       | `budget.example.com`                                                                                                                 |
| `BARAKAH_DOCS_DOMAIN`                                                                       | `docs.budget.example.com`                                                                                                            |
| `COOKIE_DOMAIN`                                                                             | `.budget.example.com`, with the dot: shares the language choice between the three                                                    |
| `APP_ENV`                                                                                   | `staging` (the default); `production` once real people use it                                                                        |
| `SMTP_URL`                                                                                  | `smtps://user:password@smtp.example.com:465`; write special characters in the password as `%XX`                                      |
| `MAIL_FROM`                                                                                 | `Barakah Budget <no-reply@budget.example.com>`, an address your mail server may send from                                            |
| `SERVICE_PASSWORD_64_POSTGRES`                                                              | the database password. Coolify makes it; **do not change it later**, the database keeps the first one                                |
| `AUTH_MODE`                                                                                 | `email` (the default) or `phone`                                                                                                     |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                                                  | optional, both or neither: [Sign in with Google](../self-hosting.md#sign-in-with-google-optional)                                    |
| `SMS_PROVIDER`, `SMS_DAILY_LIMIT`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | only for `phone`, with `SMS_PROVIDER=twilio`: [Sign in with a phone number](../self-hosting.md#sign-in-with-a-phone-number-optional) |
| `RELIGIOUS_CONTENT_ENABLED`                                                                 | leave it out until a scholar has reviewed the content: [Religious content](../environments.md#religious-content)                     |
| `REMINDERS_ENABLED`                                                                         | `true` sends the daily reminders; leave it out while the server has a copy of real accounts                                          |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`                                    | optional, all three or none: [Daily reminders](../self-hosting.md#daily-reminders)                                                   |

Coolify hands all of these to every container of the service, the mail password too. Do not add a service of someone else to this file.

## 4. Connect the domains and deploy

1. Give the **gateway** service all three domains, each with its port. The port only tells the proxy where to send the visitor; it is not part of the address people use.

   ```text
   https://app.budget.example.com:80
   https://budget.example.com:81
   https://docs.budget.example.com:82
   ```

   If there is one field for all, separate them with commas. Give the other services no domain.

2. **Deploy.** `migrate` prepares the database and stops: _Exited (0)_ is right.

## 5. Check

- `https://<app domain>/api/health` shows `"status":"ok"` and the version you set.
- All three domains open with a valid certificate.
- Sign in with your own address: the mail arrives, and its link opens the app.
- The other apps on the server still work, and `docker stats --no-stream` shows a limit (not the whole memory of the server) for each of our containers.

## Backups

The nightly backup and `restore.sh` of our own servers do not work here: Coolify makes the backups. These steps were done on staging with Coolify 4.7.13 and Cloudflare R2, a backup and a restore into an empty database.

### Storage outside this server

1. Make a private bucket for Barakah alone, for example `barakah-database-backup`, and an access key that may read and write objects in **that bucket only**. A key that leaks then opens nothing else.
2. In Coolify: **Storages → New Storage**, type S3. It must show **Connected**.

For Cloudflare R2:

| Field          | Value                                                                            |
| -------------- | -------------------------------------------------------------------------------- |
| Host           | `<account id>.r2.cloudflarestorage.com`, without the bucket name                 |
| Region         | `auto`; Coolify fills in `us-east-1`                                             |
| Path-style URL | on                                                                               |
| Keys           | the _Access Key ID_ and _Secret Access Key_; the "Token value" of R2 is not used |

### Schedule

1. In the service: **Backups → Add Backup**, for `db`. Leave "Databases to back up" empty: Coolify then takes the database of the container.
2. Open the schedule, choose the storage under **S3 storages** and press **Enable S3**. Choosing it alone is not enough.
3. Set the frequency and the retention, and save. The time zone is the one the Timezone field shows.

   |            | Frequency                                   | Keep on the server | Keep on S3                           |
   | ---------- | ------------------------------------------- | ------------------ | ------------------------------------ |
   | Staging    | `30 */4 * * *` (every 4 hours)              | 3 backups          | 1 day                                |
   | Production | the same, and one more schedule `0 3 * * *` | 3 backups          | 1 day, and 30 days for the daily one |

   With 1 day alone, a mistake found two days later cannot be undone, so production needs the daily one too. The production row is a plan: it has not been set up yet.

4. Press **Back Up Now**. The new row under **Executions** must say _Success_ and carry the **S3** mark.

Coolify removes old backups after each new one and always keeps the newest, so a schedule that stops does not empty the bucket. After a change of storage, delete the files in the old one yourself.

### Test a restore

**Do this before real people use it**, and again now and then. It does not touch the running app.

1. Under **Executions**, open the newest backup and copy its path (`/data/coolify/backups/…/pg-dump-….dmp`).
2. In the same environment: **New Resource → PostgreSQL**, the server, **PostgreSQL 17** (the version of `db`). Name it `restore-test-temp`, leave its access **Private**, and start it.
3. In **that** database: **Backups → Import Backup → Storage**, choose the storage, paste the path, and press **Check File**. The size appears.
4. Look at the name at the top of the page once more, then **Restore From Storage**. Coolify asks for a confirmation text and your password.
5. Coolify may close the window without a result, so look yourself. Run this in the **Terminal** of `restore-test-temp` and in that of `db`; it only reads:

   ```bash
   psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -c "select table_name, (xpath('//c/text()', query_to_xml(format('select count(*) c from %I.%I', table_schema, table_name), false, true, '')))[1] from information_schema.tables where table_type = 'BASE TABLE' and table_schema not in ('pg_catalog', 'information_schema') order by 1"
   ```

   The tables are the same, and so are the numbers of rows, except for what people changed after the backup.

6. Delete `restore-test-temp` under **Danger Zone**: it holds a copy of people's data. Turn **Run Docker Cleanup** off there: it removes unused images of the whole server, those of other apps too.

The test on staging was done while nobody had an account there yet. Repeat it once there is real data.

### Restore for real

Nobody has tried a restore over the database of a running service yet. Run a backup first if the database still answers, test the backup you want as above, and ask for help before you import it into `db`: that import cannot be undone.

## A new version

1. Run a backup by hand.
2. Set `BARAKAH_VERSION` to the new version. If `deploy/compose.coolify.yml` changed since the last one, paste it again.
3. Deploy, and do the checks of step 5. The app is away for a short moment.

Merging into `develop` does not deploy here by itself: the workflow in [deploy.md](deploy.md) is for our own servers.

To go back, set the earlier version and deploy. That is safe: the earlier version works with the newer database ([rollback.md](rollback.md)).

## If a deploy fails

Coolify replaces the containers right away, so unlike on our own servers the old app does **not** keep running: the app stays down until this is solved.

1. Read the log of `migrate`, then of `api`. A missing setting is named there.
2. Set the earlier `BARAKAH_VERSION` and deploy.
3. If `migrate` still fails, the database needs a repair first: leave everything as it is and ask for help.
4. Damaged data comes back from the Coolify backup, not with `restore.sh`: [Backups](#backups).
