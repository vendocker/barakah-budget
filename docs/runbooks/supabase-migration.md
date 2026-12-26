---
title: 'Move from the Supabase app'
---

# Move from the Supabase app

Once: copies every person and every figure from the live app (dev-taki, on Supabase) into this app, and switches the domain. `pnpm db:migrate-from-supabase` does the copying. It only reads from Supabase, keeps every id, checks every row before it writes the first one, and compares the figures of every ledger at the end.

> This data is an amanah. Copies of it belong on the two servers and nowhere else, and are deleted when they have served.

## What the script does

| Option      | Effect                                                                 |
| ----------- | ---------------------------------------------------------------------- |
| (none)      | copies into a database without people, and compares                    |
| `--dry-run` | checks everything and says how many rows it would copy; writes nothing |
| `--resume`  | goes on with a copy that was stopped, or whose comparison failed       |

- **It stops before writing** when this app would refuse a row, when two people have the same email or phone, or when an account that was never confirmed has entries. It lists all of them, by id. Put them right in the Supabase SQL editor and run it again. In a rehearsal on a copy, put them right **in the live project too**: the copy is thrown away, and the same rows would stop you on the day itself. For a verdict it gives the ledger and `updated_at`; a wrong `itemKey` means that `item_key` is not the name in small letters with single spaces.
- **It leaves out** accounts nobody ever confirmed (listed), sessions, invites that are used or expired, and the reminder log older than two days. An email or phone that was never confirmed is left out too (listed): whoever has it could otherwise open that account.
- **After a green comparison it never runs again** on that database, also not with `--resume`: old figures would replace new ones. The mark is the table `supabase_copy.finished`.
- **`--resume` adds and corrects, but never deletes,** except invites and the reminder log, which depend on the time. If anything else was deleted in the old app between two runs, it goes on failing: empty the database and start anew.
- Exit code 0 means that every figure agrees. With any other code, do not switch.

## 1. A week before

1. **Release the version you will run**, and use the same commit for the script: `git checkout <version> && pnpm install`.
2. **Check "Confirm email"** in Supabase (Authentication, the email provider), and "Confirm phone" if people sign in by phone. If one was ever off, Supabase confirmed addresses or numbers by itself, and nobody knows whether they belong to the person: stop and decide that first.
3. **Notification keys:** set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` here to the ones the live app has. With other keys, every notification people turned on stops working.
4. **Google:** add the redirect URI `https://<app domain>/api/auth/google/callback` to the OAuth client ([self-hosting.md](../self-hosting.md#sign-in-with-google-optional)).
5. **Phone sign-in,** if the live app uses it: `AUTH_MODE=phone` and the SMS provider ([self-hosting.md](../self-hosting.md#sign-in-with-a-phone-number-optional)). The app offers email or phone, not both: `--dry-run` says how many people have only the one or the other. Those who have only the other could not sign in: settle that first.
6. **Tell people, in the live app:** when it will be read-only and for how long, and that everyone signs in once more, **with the same email, the same phone number or the same Google account**. Whoever uses another one gets a new, empty budget; their old one is still there under the first.

## 2. Rehearsal on staging

### Prepare staging

Staging will hold real addresses. **Before the copy**, set in its environment and deploy:

- `SMTP_URL` to a mail catcher, so that no mail leaves the server. For example Mailpit in the network of the app, with `SMTP_URL=smtp://mailpit:1025`; read the mails through an SSH tunnel to port 8025:

  ```bash
  docker run -d --name mailpit --network barakah_default -p 127.0.0.1:8025:8025 axllent/mailpit
  ```

- `REMINDERS_ENABLED=false`, and `SMS_PROVIDER` empty.

Then stop the API and empty the database: a staging deploy loads demo people, and the script refuses a database with people. **This deletes everything in the staging database.** On the staging server:

```bash
cd /opt/barakah
compose="docker compose -f compose.selfhost.yml -f compose.server.yml"
$compose stop api
$compose exec db dropdb -U barakah --force barakah
$compose exec db createdb -U barakah barakah
$compose run --rm migrate
```

With Coolify, stop the `api` container, run `dropdb` and `createdb` in the Terminal of `db`, and deploy again; then stop `api` once more.

### Get a copy of the live database

In Supabase: **Database → Backups → Restore to a new project**. The jobs of the live app come with it and start at once, so run this in the SQL editor **of the copy** first:

```sql
select cron.unschedule('send-reminders');
```

If your plan has no such restore, give the script the address of the live project: it only reads, in one read-only transaction.

### Run it

The script runs on your computer (macOS, Linux or Git Bash). The database of the server is not reachable from outside, so open a tunnel to it, and leave it open:

```bash
# on the server: the address of the database container (with Coolify: the container's own name)
docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' barakah-db-1
# on your computer
ssh -N -L 127.0.0.1:15433:<that address>:5432 deploy@<server>
```

In another terminal, enter both addresses. It has to be Bash: on macOS, type `bash` first, because the usual shell there reads `-p` differently. `read -rs` keeps them out of the shell's history and off the screen; never put them on the command line of the script.

```bash
read -rsp 'Supabase: ' SUPABASE_DB_URL && export SUPABASE_DB_URL; echo
read -rsp 'This app: ' DATABASE_URL && export DATABASE_URL; echo
```

- **Supabase:** _Connect → Session pooler_ (or _Direct connection_, if your network has IPv6), with the user `postgres`: Supabase lets no role of your own read the accounts. Download the certificate under **Database → Settings → SSL** and add it, so that the connection is encrypted and goes to Supabase: `…/postgres?sslmode=verify-full&sslrootcert=/path/to/prod-supabase.cer`. On Windows write that path as `C:/Users/…`; `/c/Users/…` is not found. Do not leave out `sslmode=verify-full` to get past an error.
- **This app:** `postgresql://barakah:<POSTGRES_PASSWORD>@127.0.0.1:15433/barakah`.
- Write special characters in a password as `%XX`.

```bash
pnpm db:migrate-from-supabase --dry-run
pnpm db:migrate-from-supabase
unset SUPABASE_DB_URL DATABASE_URL
```

Write down how long it takes, for the announcement.

### Check, then delete

1. Start the API again (`$compose start api`) and sign in with your own account; the mail is in the mail catcher.
2. Compare **Plan, Expenses, Savings and Income** of your own ledger and your household's with the live app. Look only at your own.
3. Delete the data: empty the staging database as above, delete the backups the staging server made since the copy (`/opt/barakah/backups`, or the storage Coolify writes to), and delete the restored Supabase project.
4. Only then set `SMTP_URL` back.

## 3. Cutover

Production needs the released version, an empty database (nobody has signed up) and `REMINDERS_ENABLED=false`.

**The day before,** run the script with `--dry-run` against the live project, which only reads. Announce the time only when it finds no problems: people can still enter something this app refuses.

1. **Turn off new sign-ups** in the live project: Authentication → Sign In / Providers → _Allow new users to sign up_. A sign-up would create a profile and a ledger that are not copied.
2. **Make the live app read-only.** In its SQL editor:

   ```sql
   begin;
   revoke insert, update, delete on all tables in schema public from authenticated;
   revoke execute on function
     create_household(text), create_invite(uuid, text), accept_invite(text),
     remove_member(uuid, uuid), leave_household(uuid), ensure_month(uuid, date),
     set_sector_splits(uuid, jsonb), close_month(uuid, date, jsonb),
     save_push_subscription(text, text, text)
     from authenticated;
   commit;
   ```

   The functions write with their owner's rights, so taking the rights on the tables alone does not stop them.

3. **Stop its reminders,** or everyone gets two a day:

   ```sql
   select cron.unschedule('send-reminders');
   ```

4. **Check that nobody can write.** This must return no rows:

   ```sql
   select c.oid::regclass::text as still_writable
   from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and (has_any_column_privilege('authenticated', c.oid, 'INSERT, UPDATE')
       or has_table_privilege('authenticated', c.oid, 'DELETE'))
   union all
   select p.oid::regprocedure::text
   from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.provolatile = 'v'
     and p.prorettype <> 'trigger'::regtype
     and has_function_privilege('authenticated', p.oid, 'EXECUTE')
   union all
   select jobname from cron.job where jobname = 'send-reminders';
   ```

5. **Back up both databases:** Supabase under Database → Backups (without backups in your plan, `pg_dump` with `-W`, which asks for the password), and this app's as in [restore.md](restore.md) or [coolify.md](coolify.md#backups).
6. **Stop the API** of production, open the tunnel to its database, and run the script as in the rehearsal, first with `--dry-run`. The Supabase address is now the live project's.
7. **The last lines must say `Everything agrees`.** If the script was stopped, run it again with `--resume`. If the figures differ, do not switch: go to [Rollback](#rollback).
8. **Start the API,** sign in with your own account and compare once more.
9. Set `REMINDERS_ENABLED=true` and deploy.

## 4. Switch

1. Point the domain at this app ([provision-server.md](provision-server.md) or [coolify.md](coolify.md#1-domains)). Notifications go to the address they were turned on at: under another domain, people have to turn them on again.
2. Sign in from a phone, add an expense, and see it on another device. A phone that had the old app may show it once more and refuse to save: tell people to close the app and open it again.
3. **Keep Supabase read-only for 30 days.** Then take a last backup, store it encrypted, and delete the project.

## Rollback

**Until the domain is switched** nothing is lost: people still have the live app.

1. Set `REMINDERS_ENABLED=false` here and deploy.
2. Give the live app its rights back, exactly as they were:

   ```sql
   begin;
   grant update (display_name, locale, timezone, reminder_time, reminders_enabled, reminder_email, reminder_push)
     on profiles to authenticated;
   grant insert, update, delete on months, income_lines, verdicts, plan_items, expenses to authenticated;
   grant insert, delete on transfers, savings_sectors, sector_entries to authenticated;
   grant update (name, target_amount, sort) on savings_sectors to authenticated;
   grant update (amount, note) on sector_entries to authenticated;
   grant delete on push_subscriptions to authenticated;
   grant execute on function
     create_household(text), create_invite(uuid, text), accept_invite(text),
     remove_member(uuid, uuid), leave_household(uuid), ensure_month(uuid, date),
     set_sector_splits(uuid, jsonb), close_month(uuid, date, jsonb),
     save_push_subscription(text, text, text)
     to authenticated;
   commit;
   ```

3. Start its reminders again:

   ```sql
   select cron.schedule('send-reminders', '*/5 * * * *', $$
     select net.http_post(
       url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/send-reminders',
       headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key'))
     )
   $$);
   ```

4. Turn new sign-ups on again.
5. Before the next attempt, empty this app's database: entries people make in the live app from now on are not in it.

**After the switch there is no way back:** people write here, and Supabase does not know it. Fix what is wrong here, in a new release.
